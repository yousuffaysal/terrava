-- TERRAVA trips and group collaboration (TRD §8.2, RLS per §8.4).
-- Depends on 20261211000001 (profiles, destinations, private.set_updated_at).
create table public.trips (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  description text check (char_length(description) <= 2000),
  start_date date,
  end_date date,
  timezone text not null default 'Asia/Dhaka',
  status text not null default 'planning' check (status in ('planning', 'active', 'completed', 'cancelled')),
  visibility text not null default 'private' check (visibility in ('private', 'members')),
  cover_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  check (end_date is null or start_date is null or end_date >= start_date)
);
create index trips_owner_start_idx on public.trips (owner_id, start_date);
alter table public.trips enable row level security;
create trigger trips_updated_at before update on public.trips
  for each row execute function private.set_updated_at();

create table public.trip_members (
  trip_id uuid not null references public.trips(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'leader', 'member')),
  membership_status text not null default 'invited'
    check (membership_status in ('invited', 'accepted', 'declined', 'removed', 'left')),
  joined_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (trip_id, user_id)
);
create index trip_members_user_status_idx on public.trip_members (user_id, membership_status);
create index trip_members_trip_status_idx on public.trip_members (trip_id, membership_status);
alter table public.trip_members enable row level security;
create trigger trip_members_updated_at before update on public.trip_members
  for each row execute function private.set_updated_at();

-- Helpers (security definer so policies don't recurse through RLS)
create or replace function private.is_trip_member(t uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.trip_members
    where trip_id = t and user_id = (select auth.uid()) and membership_status = 'accepted'
  );
$$;
create or replace function private.is_trip_leader(t uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.trip_members
    where trip_id = t and user_id = (select auth.uid())
      and membership_status = 'accepted' and role in ('owner', 'leader')
  );
$$;
create or replace function private.is_trip_owner(t uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.trips where id = t and owner_id = (select auth.uid()));
$$;
grant execute on function private.is_trip_member(uuid), private.is_trip_leader(uuid), private.is_trip_owner(uuid) to authenticated;

-- Owner always gets an owner membership row
create or replace function private.add_trip_owner()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.trip_members (trip_id, user_id, role, membership_status, joined_at)
  values (new.id, new.owner_id, 'owner', 'accepted', now());
  return new;
end $$;
create trigger trips_add_owner after insert on public.trips
  for each row execute function private.add_trip_owner();

-- Members may only leave/decline themselves; only leaders change roles; owner row is protected
create or replace function private.guard_trip_member()
returns trigger language plpgsql security definer set search_path = '' as $$
declare leader boolean := private.is_trip_leader(coalesce(new.trip_id, old.trip_id));
begin
  if tg_op = 'DELETE' then
    if old.role = 'owner' and (select auth.uid()) is not null
       and exists (select 1 from public.trips where id = old.trip_id) then
      raise exception 'The trip owner membership cannot be deleted';
    end if;
    return old;
  end if;
  if tg_op = 'UPDATE' then
    if old.role = 'owner' and (new.role <> 'owner' or new.membership_status <> 'accepted') then
      raise exception 'The trip owner membership cannot be changed';
    end if;
    if new.role = 'owner' and old.role <> 'owner' then
      raise exception 'Ownership transfer is not supported here';
    end if;
    if not leader then
      if new.role <> old.role then raise exception 'Only trip leaders can change roles'; end if;
      -- Members may only answer an invite or leave. A removed/declined member cannot re-admit themselves.
      if new.membership_status <> old.membership_status and not (
           (old.membership_status = 'invited'  and new.membership_status in ('accepted', 'declined'))
        or (old.membership_status = 'accepted' and new.membership_status = 'left')
      ) then
        raise exception 'Not allowed';
      end if;
    end if;
    if new.membership_status = 'accepted' and old.membership_status <> 'accepted' then
      new.joined_at := now();
    end if;
  end if;
  return new;
end $$;
create trigger trip_members_guard before update or delete on public.trip_members
  for each row execute function private.guard_trip_member();

-- Ownership is fixed at creation; leaders can edit a trip but not take it over.
create or replace function private.guard_trip_owner()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.owner_id <> old.owner_id then
    raise exception 'Trip ownership cannot be changed';
  end if;
  return new;
end $$;
create trigger trips_owner_fixed before update on public.trips
  for each row execute function private.guard_trip_owner();

create policy "trips: members read" on public.trips
  for select to authenticated
  using (owner_id = (select auth.uid()) or (select private.is_trip_member(id)));
create policy "trips: create own" on public.trips
  for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "trips: leaders update" on public.trips
  for update to authenticated
  using ((select private.is_trip_leader(id))) with check ((select private.is_trip_leader(id)));
create policy "trips: owner delete" on public.trips
  for delete to authenticated using (owner_id = (select auth.uid()));

create policy "trip_members: members read" on public.trip_members
  for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_trip_member(trip_id)));
create policy "trip_members: leaders invite" on public.trip_members
  for insert to authenticated
  with check ((select private.is_trip_leader(trip_id)) and role <> 'owner' and membership_status = 'invited');
create policy "trip_members: leaders or self update" on public.trip_members
  for update to authenticated
  using ((select private.is_trip_leader(trip_id)) or user_id = (select auth.uid()))
  with check ((select private.is_trip_leader(trip_id)) or user_id = (select auth.uid()));
create policy "trip_members: leaders remove" on public.trip_members
  for delete to authenticated using ((select private.is_trip_leader(trip_id)));

-- Invites: no client policies. Create/accept through an Edge Function with the service role.
create table public.trip_invites (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  created_by uuid not null references public.profiles(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  max_uses int check (max_uses > 0),
  use_count int not null default 0,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
create index trip_invites_trip_idx on public.trip_invites (trip_id);
create index trip_invites_creator_idx on public.trip_invites (created_by);
alter table public.trip_invites enable row level security;

create table public.itinerary_items (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 160),
  description text check (char_length(description) <= 2000),
  item_date date,
  start_time time,
  end_time time,
  destination_id uuid references public.destinations(id) on delete set null,
  location extensions.geography(Point, 4326),
  sort_order int not null default 0,
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index itinerary_items_trip_idx on public.itinerary_items (trip_id, item_date, sort_order);
create index itinerary_items_dest_idx on public.itinerary_items (destination_id);
create index itinerary_items_created_by_idx on public.itinerary_items (created_by);
create index itinerary_items_updated_by_idx on public.itinerary_items (updated_by);
alter table public.itinerary_items enable row level security;
create trigger itinerary_items_updated_at before update on public.itinerary_items
  for each row execute function private.set_updated_at();
create policy "itinerary: members read" on public.itinerary_items
  for select to authenticated using ((select private.is_trip_member(trip_id)));
create policy "itinerary: leaders insert" on public.itinerary_items
  for insert to authenticated with check ((select private.is_trip_leader(trip_id)));
create policy "itinerary: leaders update" on public.itinerary_items
  for update to authenticated using ((select private.is_trip_leader(trip_id))) with check ((select private.is_trip_leader(trip_id)));
create policy "itinerary: leaders delete" on public.itinerary_items
  for delete to authenticated using ((select private.is_trip_leader(trip_id)));

create table public.trip_comments (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  parent_id uuid references public.trip_comments(id) on delete cascade,
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  deleted_at timestamptz
);
create index trip_comments_trip_idx on public.trip_comments (trip_id, created_at);
create index trip_comments_user_idx on public.trip_comments (user_id);
create index trip_comments_parent_idx on public.trip_comments (parent_id);
alter table public.trip_comments enable row level security;
create policy "comments: members read" on public.trip_comments
  for select to authenticated using ((select private.is_trip_member(trip_id)));
create policy "comments: members post own" on public.trip_comments
  for insert to authenticated
  with check (user_id = (select auth.uid()) and (select private.is_trip_member(trip_id)));
create policy "comments: author edit" on public.trip_comments
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "comments: author or leader delete" on public.trip_comments
  for delete to authenticated using (user_id = (select auth.uid()) or (select private.is_trip_leader(trip_id)));

create table public.trip_updates (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 160),
  body text check (char_length(body) <= 4000),
  created_at timestamptz not null default now()
);
create index trip_updates_trip_idx on public.trip_updates (trip_id, created_at desc);
create index trip_updates_author_idx on public.trip_updates (author_id);
alter table public.trip_updates enable row level security;
create policy "updates: members read" on public.trip_updates
  for select to authenticated using ((select private.is_trip_member(trip_id)));
create policy "updates: leaders post" on public.trip_updates
  for insert to authenticated
  with check (author_id = (select auth.uid()) and (select private.is_trip_leader(trip_id)));
create policy "updates: leaders delete" on public.trip_updates
  for delete to authenticated using ((select private.is_trip_leader(trip_id)));

create table public.trip_memories (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text check (char_length(title) <= 160),
  caption text check (char_length(caption) <= 2000),
  media_path text,
  visibility text not null default 'trip' check (visibility in ('private', 'trip')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index trip_memories_trip_idx on public.trip_memories (trip_id, created_at desc);
create index trip_memories_user_idx on public.trip_memories (user_id);
alter table public.trip_memories enable row level security;
create trigger trip_memories_updated_at before update on public.trip_memories
  for each row execute function private.set_updated_at();
create policy "memories: own or trip-visible" on public.trip_memories
  for select to authenticated
  using (user_id = (select auth.uid()) or (visibility = 'trip' and (select private.is_trip_member(trip_id))));
create policy "memories: members add own" on public.trip_memories
  for insert to authenticated
  with check (user_id = (select auth.uid()) and (select private.is_trip_member(trip_id)));
create policy "memories: owner update" on public.trip_memories
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "memories: owner delete" on public.trip_memories
  for delete to authenticated using (user_id = (select auth.uid()));
