-- Group trips (S15–S20): invite codes, chat with meeting points and pins,
-- polls, live member locations, roll calls / safety check-ins, shared expenses,
-- shared album storage and the AI discussion summary. RLS: trip members only.
-- Depends on 20261211000002 (trips, trip_members, private.is_trip_* helpers).

alter table public.trips add column if not exists is_group boolean not null default false;
alter table public.trips add column if not exists invite_code text unique check (invite_code ~ '^[A-Z]{3}[0-9]{4}$');
-- A member may share a phone number with this group only (for "Call member").
alter table public.trip_members add column if not exists contact_phone text check (contact_phone ~ '^\+?[0-9 -]{6,20}$');

-- ── Create / join ──────────────────────────────────────────────
create or replace function public.create_group_trip(p_title text, p_destination_slug text, p_start date, p_end date)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  dest uuid;
  prefix text;
  code text;
  tid uuid;
  tries int := 0;
begin
  if uid is null then raise exception 'Sign-in required' using errcode = '42501'; end if;
  if p_end is not null and p_start is not null and p_end < p_start then raise exception 'End before start'; end if;
  select id, upper(left(regexp_replace(slug, '[^a-z]', '', 'g') || 'xxx', 3)) into dest, prefix
  from public.destinations where slug = p_destination_slug and status = 'published';
  prefix := coalesce(prefix, 'TRV');
  loop
    code := prefix || lpad((floor(random() * 10000))::int::text, 4, '0');
    exit when not exists (select 1 from public.trips where invite_code = code);
    tries := tries + 1;
    if tries > 20 then raise exception 'Could not allocate an invite code'; end if;
  end loop;
  insert into public.trips (owner_id, title, start_date, end_date, destination_id, is_group, invite_code, party_size)
  values (uid, left(trim(p_title), 120), p_start, p_end, dest, true, code, 1)
  returning id into tid;
  return jsonb_build_object('id', tid, 'code', code);
end $$;
revoke execute on function public.create_group_trip(text, text, date, date) from public, anon;
grant execute on function public.create_group_trip(text, text, date, date) to authenticated;

create or replace function public.join_group_by_code(p_code text)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  tid uuid;
  st text;
begin
  if uid is null then raise exception 'Sign-in required' using errcode = '42501'; end if;
  select id into tid from public.trips
  where invite_code = upper(trim(p_code)) and is_group and deleted_at is null
    and (end_date is null or end_date >= (now() at time zone 'Asia/Dhaka')::date);
  if tid is null then raise exception 'Invite code not found' using errcode = 'P0002'; end if;
  if (select count(*) from public.trip_members where trip_id = tid and membership_status = 'accepted') >= 200 then
    raise exception 'Group is full';
  end if;
  select membership_status into st from public.trip_members where trip_id = tid and user_id = uid;
  if st = 'removed' then raise exception 'You were removed from this group' using errcode = '42501'; end if;
  insert into public.trip_members (trip_id, user_id, role, membership_status, joined_at)
  values (tid, uid, 'member', 'accepted', now())
  on conflict (trip_id, user_id) do update set membership_status = 'accepted', joined_at = now()
  where public.trip_members.membership_status in ('invited', 'declined', 'left');
  update public.trips set party_size = greatest(party_size, (select count(*) from public.trip_members where trip_id = tid and membership_status = 'accepted'))
  where id = tid;
  return tid;
end $$;
revoke execute on function public.join_group_by_code(text) from public, anon;
grant execute on function public.join_group_by_code(text) to authenticated;

-- ── Chat ───────────────────────────────────────────────────────
create table public.trip_messages (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null default 'text' check (kind in ('text', 'photo', 'meeting', 'announcement')),
  body text check (char_length(body) <= 2000),
  photo_paths text[] not null default '{}' check (cardinality(photo_paths) <= 6),
  meeting_place text check (char_length(meeting_place) <= 120),
  meeting_at timestamptz,
  meeting_lat double precision check (meeting_lat between -90 and 90),
  meeting_lng double precision check (meeting_lng between -180 and 180),
  pinned boolean not null default false,
  created_at timestamptz not null default now(),
  check (kind <> 'text' or char_length(coalesce(body, '')) >= 1),
  check (kind <> 'meeting' or meeting_place is not null)
);
create index trip_messages_trip_idx on public.trip_messages (trip_id, created_at desc);
create index trip_messages_user_idx on public.trip_messages (user_id);
alter table public.trip_messages enable row level security;
create policy "messages: members read" on public.trip_messages
  for select to authenticated using ((select private.is_trip_member(trip_id)));
create policy "messages: members post" on public.trip_messages
  for insert to authenticated
  with check (
    user_id = (select auth.uid()) and (select private.is_trip_member(trip_id)) and not pinned
    -- meeting points and announcements come from leaders
    and (kind in ('text', 'photo') or (select private.is_trip_leader(trip_id)))
  );
create policy "messages: leaders pin" on public.trip_messages
  for update to authenticated
  using ((select private.is_trip_leader(trip_id))) with check ((select private.is_trip_leader(trip_id)));
create policy "messages: author or leader delete" on public.trip_messages
  for delete to authenticated using (user_id = (select auth.uid()) or (select private.is_trip_leader(trip_id)));

-- Only the pinned flag may change after posting.
create or replace function private.guard_trip_message()
returns trigger language plpgsql set search_path = '' as $$
begin
  if (new.body, new.kind, new.user_id, new.trip_id, new.photo_paths, new.meeting_place, new.meeting_at)
     is distinct from (old.body, old.kind, old.user_id, old.trip_id, old.photo_paths, old.meeting_place, old.meeting_at) then
    raise exception 'Messages cannot be edited';
  end if;
  return new;
end $$;
create trigger trip_messages_guard before update on public.trip_messages
  for each row execute function private.guard_trip_message();

-- "যাচ্ছি" on a meeting point.
create table public.trip_message_acks (
  message_id uuid not null references public.trip_messages(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (message_id, user_id)
);
create index trip_message_acks_user_idx on public.trip_message_acks (user_id);
alter table public.trip_message_acks enable row level security;
create policy "acks: members read" on public.trip_message_acks
  for select to authenticated
  using (exists (select 1 from public.trip_messages m where m.id = message_id and (select private.is_trip_member(m.trip_id))));
create policy "acks: members add own" on public.trip_message_acks
  for insert to authenticated
  with check (user_id = (select auth.uid())
              and exists (select 1 from public.trip_messages m where m.id = message_id and (select private.is_trip_member(m.trip_id))));
create policy "acks: remove own" on public.trip_message_acks
  for delete to authenticated using (user_id = (select auth.uid()));

-- ── Polls ──────────────────────────────────────────────────────
create table public.trip_polls (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  question text not null check (char_length(question) between 1 and 160),
  created_by uuid not null references public.profiles(id) on delete cascade,
  closed boolean not null default false,
  created_at timestamptz not null default now()
);
create index trip_polls_trip_idx on public.trip_polls (trip_id, created_at desc);
create index trip_polls_created_by_idx on public.trip_polls (created_by);
alter table public.trip_polls enable row level security;
create policy "polls: members read" on public.trip_polls
  for select to authenticated using ((select private.is_trip_member(trip_id)));
create policy "polls: leaders create" on public.trip_polls
  for insert to authenticated with check (created_by = (select auth.uid()) and (select private.is_trip_leader(trip_id)));
create policy "polls: leaders close" on public.trip_polls
  for update to authenticated using ((select private.is_trip_leader(trip_id))) with check ((select private.is_trip_leader(trip_id)));
create policy "polls: leaders delete" on public.trip_polls
  for delete to authenticated using ((select private.is_trip_leader(trip_id)));

create table public.trip_poll_options (
  id uuid primary key default gen_random_uuid(),
  poll_id uuid not null references public.trip_polls(id) on delete cascade,
  label text not null check (char_length(label) between 1 and 80),
  sort_order int not null default 0
);
create index trip_poll_options_poll_idx on public.trip_poll_options (poll_id, sort_order);
alter table public.trip_poll_options enable row level security;
create policy "poll options: members read" on public.trip_poll_options
  for select to authenticated
  using (exists (select 1 from public.trip_polls p where p.id = poll_id and (select private.is_trip_member(p.trip_id))));
create policy "poll options: leaders add" on public.trip_poll_options
  for insert to authenticated
  with check (exists (select 1 from public.trip_polls p where p.id = poll_id and (select private.is_trip_leader(p.trip_id))));

create table public.trip_poll_votes (
  poll_id uuid not null references public.trip_polls(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  option_id uuid not null references public.trip_poll_options(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (poll_id, user_id)
);
create index trip_poll_votes_option_idx on public.trip_poll_votes (option_id);
create index trip_poll_votes_user_idx on public.trip_poll_votes (user_id);
alter table public.trip_poll_votes enable row level security;
create policy "votes: members read" on public.trip_poll_votes
  for select to authenticated
  using (exists (select 1 from public.trip_polls p where p.id = poll_id and (select private.is_trip_member(p.trip_id))));
create policy "votes: vote own on open poll" on public.trip_poll_votes
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.trip_polls p join public.trip_poll_options o on o.poll_id = p.id
                where p.id = poll_id and o.id = option_id and not p.closed and (select private.is_trip_member(p.trip_id)))
  );
create policy "votes: change own" on public.trip_poll_votes
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.trip_polls p join public.trip_poll_options o on o.poll_id = p.id
                where p.id = poll_id and o.id = option_id and not p.closed)
  );
create policy "votes: withdraw own" on public.trip_poll_votes
  for delete to authenticated using (user_id = (select auth.uid()));

-- ── Live locations (only during the trip window, by the member's own choice) ──
create table public.trip_member_locations (
  trip_id uuid not null references public.trips(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  accuracy_m real,
  updated_at timestamptz not null default now(),
  primary key (trip_id, user_id)
);
create index trip_member_locations_user_idx on public.trip_member_locations (user_id);
alter table public.trip_member_locations enable row level security;

create or replace function private.trip_window_open(t uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.trips
    where id = t and deleted_at is null
      and (start_date is null or (now() at time zone 'Asia/Dhaka')::date >= start_date - 1)
      and (end_date is null or (now() at time zone 'Asia/Dhaka')::date <= end_date + 1)
  );
$$;
grant execute on function private.trip_window_open(uuid) to authenticated;

create policy "locations: members read during trip" on public.trip_member_locations
  for select to authenticated
  using ((select private.is_trip_member(trip_id)) and (select private.trip_window_open(trip_id)));
create policy "locations: share own" on public.trip_member_locations
  for insert to authenticated
  with check (user_id = (select auth.uid()) and (select private.is_trip_member(trip_id)) and (select private.trip_window_open(trip_id)));
create policy "locations: update own" on public.trip_member_locations
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and (select private.trip_window_open(trip_id)));
create policy "locations: stop sharing" on public.trip_member_locations
  for delete to authenticated using (user_id = (select auth.uid()));

-- ── Roll calls and safety check-ins ────────────────────────────
create table public.trip_roll_calls (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  kind text not null check (kind in ('roll', 'safety')),
  label text not null check (char_length(label) between 1 and 120),
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  closed_at timestamptz
);
create index trip_roll_calls_trip_idx on public.trip_roll_calls (trip_id, created_at desc);
create index trip_roll_calls_created_by_idx on public.trip_roll_calls (created_by);
alter table public.trip_roll_calls enable row level security;
create policy "roll calls: members read" on public.trip_roll_calls
  for select to authenticated using ((select private.is_trip_member(trip_id)));
create policy "roll calls: leaders start" on public.trip_roll_calls
  for insert to authenticated with check (created_by = (select auth.uid()) and (select private.is_trip_leader(trip_id)));
create policy "roll calls: leaders close" on public.trip_roll_calls
  for update to authenticated using ((select private.is_trip_leader(trip_id))) with check ((select private.is_trip_leader(trip_id)));

create table public.trip_roll_marks (
  roll_call_id uuid not null references public.trip_roll_calls(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  marked_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (roll_call_id, user_id)
);
create index trip_roll_marks_user_idx on public.trip_roll_marks (user_id);
create index trip_roll_marks_marked_by_idx on public.trip_roll_marks (marked_by);
alter table public.trip_roll_marks enable row level security;
create policy "roll marks: members read" on public.trip_roll_marks
  for select to authenticated
  using (exists (select 1 from public.trip_roll_calls r where r.id = roll_call_id and (select private.is_trip_member(r.trip_id))));
-- Members mark themselves; leaders may mark anyone present at a roll call (never "safe" for someone else).
create policy "roll marks: self or leader" on public.trip_roll_marks
  for insert to authenticated
  with check (
    marked_by = (select auth.uid())
    and exists (
      select 1 from public.trip_roll_calls r
      where r.id = roll_call_id and r.closed_at is null
        and exists (select 1 from public.trip_members m where m.trip_id = r.trip_id and m.user_id = trip_roll_marks.user_id and m.membership_status = 'accepted')
        and ((user_id = (select auth.uid()) and (select private.is_trip_member(r.trip_id)))
             or (r.kind = 'roll' and (select private.is_trip_leader(r.trip_id))))
    )
  );
create policy "roll marks: undo" on public.trip_roll_marks
  for delete to authenticated using (marked_by = (select auth.uid()));

-- ── Shared expenses (optional) ─────────────────────────────────
create table public.trip_expenses (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  paid_by uuid not null references public.profiles(id) on delete cascade,
  label text not null check (char_length(label) between 1 and 120),
  amount_bdt numeric(12, 2) not null check (amount_bdt > 0 and amount_bdt < 100000000),
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index trip_expenses_trip_idx on public.trip_expenses (trip_id, created_at desc);
create index trip_expenses_paid_by_idx on public.trip_expenses (paid_by);
create index trip_expenses_created_by_idx on public.trip_expenses (created_by);
alter table public.trip_expenses enable row level security;
create policy "expenses: members read" on public.trip_expenses
  for select to authenticated using ((select private.is_trip_member(trip_id)));
create policy "expenses: members add" on public.trip_expenses
  for insert to authenticated
  with check (
    created_by = (select auth.uid()) and (select private.is_trip_member(trip_id))
    and exists (select 1 from public.trip_members m where m.trip_id = trip_expenses.trip_id and m.user_id = paid_by and m.membership_status = 'accepted')
  );
create policy "expenses: creator or leader delete" on public.trip_expenses
  for delete to authenticated using (created_by = (select auth.uid()) or (select private.is_trip_leader(trip_id)));

create table public.trip_settlements (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  from_user uuid not null references public.profiles(id) on delete cascade,
  to_user uuid not null references public.profiles(id) on delete cascade,
  amount_bdt numeric(12, 2) not null check (amount_bdt > 0),
  created_at timestamptz not null default now(),
  check (from_user <> to_user)
);
create index trip_settlements_trip_idx on public.trip_settlements (trip_id);
create index trip_settlements_from_idx on public.trip_settlements (from_user);
create index trip_settlements_to_idx on public.trip_settlements (to_user);
alter table public.trip_settlements enable row level security;
create policy "settlements: members read" on public.trip_settlements
  for select to authenticated using ((select private.is_trip_member(trip_id)));
-- The receiver records that they were paid.
create policy "settlements: receiver records" on public.trip_settlements
  for insert to authenticated
  with check (to_user = (select auth.uid()) and (select private.is_trip_member(trip_id)));
create policy "settlements: receiver removes" on public.trip_settlements
  for delete to authenticated using (to_user = (select auth.uid()));

-- ── AI discussion summary (written by the ai-group-summary function, as the caller) ──
create table public.trip_ai_summaries (
  trip_id uuid primary key references public.trips(id) on delete cascade,
  bullets jsonb not null check (jsonb_typeof(bullets) = 'array'),
  lang text not null default 'bn' check (lang in ('bn', 'en')),
  updated_at timestamptz not null default now()
);
alter table public.trip_ai_summaries enable row level security;
create policy "ai summary: members read" on public.trip_ai_summaries
  for select to authenticated using ((select private.is_trip_member(trip_id)));

create or replace function public.save_group_summary(p_trip uuid, p_bullets jsonb, p_lang text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_trip_member(p_trip) then raise exception 'Not a member' using errcode = '42501'; end if;
  if jsonb_typeof(p_bullets) <> 'array' or jsonb_array_length(p_bullets) > 8 then raise exception 'Bad summary'; end if;
  insert into public.trip_ai_summaries (trip_id, bullets, lang, updated_at)
  values (p_trip, p_bullets, case when p_lang = 'en' then 'en' else 'bn' end, now())
  on conflict (trip_id) do update set bullets = excluded.bullets, lang = excluded.lang, updated_at = now();
end $$;
revoke execute on function public.save_group_summary(uuid, jsonb, text) from public, anon;
grant execute on function public.save_group_summary(uuid, jsonb, text) to authenticated;

-- ── Shared album: trips/<trip id>/<file>, members only ──
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('trips', 'trips', false, 8388608, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create or replace function private.trip_folder_member(name text)
returns boolean language plpgsql stable security definer set search_path = '' as $$
declare t uuid;
begin
  begin
    t := (storage.foldername(name))[1]::uuid;
  exception when others then
    return false;
  end;
  return private.is_trip_member(t);
end $$;
grant execute on function private.trip_folder_member(text) to authenticated;

create policy "trip photos: members read" on storage.objects
  for select to authenticated using (bucket_id = 'trips' and (select private.trip_folder_member(name)));
create policy "trip photos: members upload" on storage.objects
  for insert to authenticated with check (bucket_id = 'trips' and (select private.trip_folder_member(name)));
create policy "trip photos: uploader deletes" on storage.objects
  for delete to authenticated using (bucket_id = 'trips' and owner_id = (select auth.uid())::text);

-- Realtime for the live parts.
alter publication supabase_realtime add table
  public.trip_messages, public.trip_message_acks, public.trip_poll_votes,
  public.trip_member_locations, public.trip_roll_marks, public.trip_updates;
