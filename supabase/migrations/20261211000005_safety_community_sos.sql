-- Safety alerts (S04 §06, S09), public holidays (S04 §10), community reports (S04 §11, S12),
-- trusted contacts + SOS events (S10, S11), assistant chat history (S13).
-- RLS on every table (TRD §8.4). Depends on 20261211000001/2.

-- ─────────────────────────────────────────────────────────────
-- Safety alerts: written by staff (or a trusted import job); everyone reads live ones.
create table public.safety_alerts (
  id uuid primary key default gen_random_uuid(),
  destination_id uuid references public.destinations(id) on delete cascade,
  area_bn text,
  area_en text,
  severity text not null check (severity in ('info', 'warn', 'alert')),
  topic text not null default 'general'
    check (topic in ('weather', 'roads', 'conflict', 'flood', 'health', 'gov', 'general')),
  title_bn text not null check (char_length(title_bn) between 1 and 200),
  title_en text not null check (char_length(title_en) between 1 and 200),
  body_bn text check (char_length(body_bn) <= 1000),
  body_en text check (char_length(body_en) <= 1000),
  source text not null check (char_length(source) between 1 and 120),
  source_url text,
  status text not null default 'published' check (status in ('draft', 'published', 'archived')),
  starts_at timestamptz not null default now(),
  expires_at timestamptz,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index safety_alerts_live_idx on public.safety_alerts (status, starts_at desc);
create index safety_alerts_dest_idx on public.safety_alerts (destination_id);
create index safety_alerts_created_by_idx on public.safety_alerts (created_by);
alter table public.safety_alerts enable row level security;
create trigger safety_alerts_updated_at before update on public.safety_alerts
  for each row execute function private.set_updated_at();
create policy "safety_alerts: read live" on public.safety_alerts
  for select to anon, authenticated
  using ((status = 'published' and starts_at <= now() and (expires_at is null or expires_at > now()))
         or (select private.is_admin()));
create policy "safety_alerts: admin write" on public.safety_alerts
  for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- ─────────────────────────────────────────────────────────────
-- Public holidays (per country; Bangladesh first). Lunar holidays are marked tentative.
create table public.holidays (
  country_code char(2) not null default 'BD',
  day date not null,
  name_bn text not null,
  name_en text not null,
  tentative boolean not null default false,
  primary key (country_code, day)
);
alter table public.holidays enable row level security;
create policy "holidays: read" on public.holidays for select to anon, authenticated using (true);
create policy "holidays: admin write" on public.holidays
  for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- Fixed-date national holidays (Government of Bangladesh calendar).
insert into public.holidays (day, name_bn, name_en) values
  ('2026-12-16', 'বিজয় দিবস', 'Victory Day'),
  ('2026-12-25', 'বড়দিন', 'Christmas Day'),
  ('2027-02-21', 'শহীদ দিবস ও আন্তর্জাতিক মাতৃভাষা দিবস', 'Language Martyrs'' Day'),
  ('2027-03-26', 'স্বাধীনতা ও জাতীয় দিবস', 'Independence Day'),
  ('2027-04-14', 'পহেলা বৈশাখ', 'Bengali New Year'),
  ('2027-05-01', 'মে দিবস', 'May Day'),
  ('2027-12-16', 'বিজয় দিবস', 'Victory Day'),
  ('2027-12-25', 'বড়দিন', 'Christmas Day')
on conflict do nothing;

-- ─────────────────────────────────────────────────────────────
-- Community reports. Anyone signed in can post; status is set by the server only.
create table public.community_posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  destination_id uuid references public.destinations(id) on delete set null,
  body text not null check (char_length(body) between 1 and 1000),
  photo_path text,
  status text not null default 'pending' check (status in ('pending', 'verified', 'disputed', 'removed')),
  confirm_count int not null default 0,
  like_count int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index community_posts_feed_idx on public.community_posts (status, created_at desc);
create index community_posts_dest_idx on public.community_posts (destination_id, created_at desc);
create index community_posts_author_idx on public.community_posts (author_id);
alter table public.community_posts enable row level security;
create trigger community_posts_updated_at before update on public.community_posts
  for each row execute function private.set_updated_at();

-- Authors cannot set their own status or counters.
create or replace function private.guard_community_post()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.status := 'pending'; new.confirm_count := 0; new.like_count := 0;
  -- Counter sync runs as the table owner (security definer); app roles cannot touch these fields.
  elsif current_user in ('authenticated', 'anon') and not private.is_admin() then
    if new.status <> old.status or new.confirm_count <> old.confirm_count or new.like_count <> old.like_count
       or new.author_id <> old.author_id then
      raise exception 'Not allowed';
    end if;
  end if;
  return new;
end $$;
create trigger community_posts_guard before insert or update on public.community_posts
  for each row execute function private.guard_community_post();

create policy "community_posts: read visible" on public.community_posts
  for select to authenticated
  using (status <> 'removed' or author_id = (select auth.uid()) or (select private.is_admin()));
create policy "community_posts: create own" on public.community_posts
  for insert to authenticated with check (author_id = (select auth.uid()));
create policy "community_posts: edit own" on public.community_posts
  for update to authenticated
  using (author_id = (select auth.uid()) or (select private.is_admin()))
  with check (author_id = (select auth.uid()) or (select private.is_admin()));
create policy "community_posts: delete own" on public.community_posts
  for delete to authenticated using (author_id = (select auth.uid()) or (select private.is_admin()));

-- Confirmations ("I was there, this is true") and likes: one per user per post.
create table public.community_reactions (
  post_id uuid not null references public.community_posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('confirm', 'like')),
  created_at timestamptz not null default now(),
  primary key (post_id, user_id, kind)
);
create index community_reactions_user_idx on public.community_reactions (user_id);
alter table public.community_reactions enable row level security;
create policy "community_reactions: read own" on public.community_reactions
  for select to authenticated using (user_id = (select auth.uid()));
create policy "community_reactions: add own" on public.community_reactions
  for insert to authenticated with check (
    user_id = (select auth.uid())
    -- you cannot confirm your own report
    and not (kind = 'confirm' and exists (
      select 1 from public.community_posts p where p.id = post_id and p.author_id = (select auth.uid())))
  );
create policy "community_reactions: remove own" on public.community_reactions
  for delete to authenticated using (user_id = (select auth.uid()));

-- Keep counters in step; three independent confirmations verify a pending report.
create or replace function private.sync_community_counts()
returns trigger language plpgsql security definer set search_path = '' as $$
declare pid uuid := coalesce(new.post_id, old.post_id);
begin
  update public.community_posts p set
    confirm_count = (select count(*) from public.community_reactions r where r.post_id = pid and r.kind = 'confirm'),
    like_count    = (select count(*) from public.community_reactions r where r.post_id = pid and r.kind = 'like')
  where p.id = pid;
  update public.community_posts p set status = 'verified'
  where p.id = pid and p.status = 'pending' and p.confirm_count >= 3;
  return null;
end $$;
create trigger community_reactions_sync after insert or delete on public.community_reactions
  for each row execute function private.sync_community_counts();

-- Feed with author names (names only, never contact details). Readable signed-out too.
create or replace function public.community_feed(p_limit int default 20, p_destination uuid default null)
returns table (
  id uuid, body text, photo_path text, status text, confirm_count int, like_count int, created_at timestamptz,
  author_name text, author_avatar text, destination_slug text, destination_name_bn text, destination_name_en text
)
language sql stable security definer set search_path = '' as $$
  select p.id, p.body, p.photo_path, p.status, p.confirm_count, p.like_count, p.created_at,
         pr.display_name, pr.avatar_path, d.slug, d.name_bn, d.name_en
  from public.community_posts p
  join public.profiles pr on pr.id = p.author_id
  left join public.destinations d on d.id = p.destination_id
  where p.status in ('pending', 'verified', 'disputed')
    and (p_destination is null or p.destination_id = p_destination)
  order by p.created_at desc
  limit least(greatest(p_limit, 1), 50);
$$;
revoke execute on function public.community_feed(int, uuid) from public;
grant execute on function public.community_feed(int, uuid) to anon, authenticated;

-- Photos: community/<user id>/<file>. Public read, owner write.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('community', 'community', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
create policy "community photos: owner upload" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'community' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "community photos: owner delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'community' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ─────────────────────────────────────────────────────────────
-- Trusted contacts (S10): private to their owner, at most 5.
create table public.emergency_contacts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  phone text not null check (phone ~ '^\+?[0-9 -]{6,20}$'),
  relation text check (char_length(relation) <= 40),
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index emergency_contacts_user_idx on public.emergency_contacts (user_id, sort_order);
alter table public.emergency_contacts enable row level security;
create or replace function private.limit_emergency_contacts()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.emergency_contacts where user_id = new.user_id) >= 5 then
    raise exception 'At most 5 trusted contacts';
  end if;
  return new;
end $$;
create trigger emergency_contacts_limit before insert on public.emergency_contacts
  for each row execute function private.limit_emergency_contacts();
create policy "emergency_contacts: own" on public.emergency_contacts
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- SOS events (S10, S18). Visible to the sender and to accepted members of the linked trip.
create table public.sos_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  trip_id uuid references public.trips(id) on delete set null,
  lat double precision check (lat between -90 and 90),
  lng double precision check (lng between -180 and 180),
  accuracy_m real,
  status text not null default 'active' check (status in ('active', 'cancelled', 'resolved')),
  created_at timestamptz not null default now(),
  ended_at timestamptz
);
create index sos_events_user_idx on public.sos_events (user_id, created_at desc);
create index sos_events_trip_idx on public.sos_events (trip_id, created_at desc);
alter table public.sos_events enable row level security;
create policy "sos_events: read own or trip" on public.sos_events
  for select to authenticated
  using (user_id = (select auth.uid()) or (trip_id is not null and (select private.is_trip_member(trip_id))));
create policy "sos_events: send own" on public.sos_events
  for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'active'
              and (trip_id is null or (select private.is_trip_member(trip_id))));
create policy "sos_events: end own" on public.sos_events
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ─────────────────────────────────────────────────────────────
-- Travel assistant history (S13). Written only by the ai-assistant Edge Function.
create table public.assistant_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null check (char_length(content) between 1 and 6000),
  checklist jsonb,
  created_at timestamptz not null default now()
);
create index assistant_messages_user_idx on public.assistant_messages (user_id, created_at desc);
alter table public.assistant_messages enable row level security;
create policy "assistant_messages: read own" on public.assistant_messages
  for select to authenticated using (user_id = (select auth.uid()));
create policy "assistant_messages: clear own" on public.assistant_messages
  for delete to authenticated using (user_id = (select auth.uid()));

-- Realtime for live safety alerts and SOS.
alter publication supabase_realtime add table public.safety_alerts, public.sos_events;
