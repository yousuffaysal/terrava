-- Trip planner (S07) + day plan (S08): planner inputs on trips, itinerary item kind,
-- packing checklist, and an atomic create function.

alter table public.trips
  add column destination_id uuid references public.destinations (id) on delete set null,
  add column party_size     smallint not null default 1 check (party_size between 1 and 200),
  add column companions     text check (companions in ('solo', 'friends', 'family', 'group')),
  add column origin         text check (char_length(origin) <= 120),
  -- Handoff §6: budget is always optional.
  add column budget_bdt     integer check (budget_bdt > 0),
  add column wishes         text check (char_length(wishes) <= 500),
  -- Where the itinerary came from. 'draft' = rules-based starter, never shown as AI.
  add column plan_source    text not null default 'manual' check (plan_source in ('draft', 'ai', 'manual'));

create index trips_destination_idx on public.trips (destination_id);

alter table public.itinerary_items
  add column kind text not null default 'activity'
    check (kind in ('travel', 'stay', 'food', 'activity', 'sight', 'rest'));

create table public.trip_packing_items (
  id         uuid primary key default gen_random_uuid(),
  trip_id    uuid not null references public.trips (id) on delete cascade,
  label      text not null check (char_length(label) between 1 and 80),
  packed     boolean not null default false,
  sort_order int not null default 0,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index trip_packing_items_trip_idx on public.trip_packing_items (trip_id, sort_order);
create index trip_packing_items_created_by_idx on public.trip_packing_items (created_by);
create trigger trip_packing_items_updated_at before update on public.trip_packing_items
  for each row execute function private.set_updated_at();
alter table public.trip_packing_items enable row level security;

-- Any accepted member can see and tick the shared checklist.
create policy "packing: members read" on public.trip_packing_items
  for select to authenticated using ((select private.is_trip_member(trip_id)));
create policy "packing: members add" on public.trip_packing_items
  for insert to authenticated with check ((select private.is_trip_member(trip_id)));
create policy "packing: members update" on public.trip_packing_items
  for update to authenticated
  using ((select private.is_trip_member(trip_id))) with check ((select private.is_trip_member(trip_id)));
create policy "packing: members delete" on public.trip_packing_items
  for delete to authenticated using ((select private.is_trip_member(trip_id)));

-- Create a trip with its itinerary and packing list in one transaction.
-- SECURITY INVOKER: every insert is still checked by RLS as the calling user.
create or replace function public.create_planned_trip(trip jsonb, items jsonb, packing jsonb)
returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  new_id uuid;
begin
  if uid is null then
    raise exception 'Sign in required' using errcode = '28000';
  end if;
  if jsonb_typeof(items) <> 'array' or jsonb_array_length(items) > 200
     or jsonb_typeof(packing) <> 'array' or jsonb_array_length(packing) > 100 then
    raise exception 'Invalid plan payload';
  end if;

  insert into public.trips (owner_id, title, start_date, end_date, destination_id, party_size,
                            companions, origin, budget_bdt, wishes, plan_source)
  values (
    uid,
    trip ->> 'title',
    (trip ->> 'start_date')::date,
    (trip ->> 'end_date')::date,
    nullif(trip ->> 'destination_id', '')::uuid,
    coalesce((trip ->> 'party_size')::smallint, 1),
    trip ->> 'companions',
    trip ->> 'origin',
    nullif(trip ->> 'budget_bdt', '')::integer,
    nullif(trip ->> 'wishes', ''),
    coalesce(trip ->> 'plan_source', 'manual')
  )
  returning id into new_id;

  insert into public.itinerary_items (trip_id, title, description, item_date, start_time, kind, sort_order,
                                      destination_id, created_by, updated_by)
  select new_id, i ->> 'title', nullif(i ->> 'description', ''), (i ->> 'item_date')::date,
         nullif(i ->> 'start_time', '')::time, coalesce(i ->> 'kind', 'activity'), ord::int,
         nullif(trip ->> 'destination_id', '')::uuid, uid, uid
  from jsonb_array_elements(items) with ordinality as x(i, ord);

  insert into public.trip_packing_items (trip_id, label, sort_order, created_by)
  select new_id, p #>> '{}', ord::int, uid
  from jsonb_array_elements(packing) with ordinality as x(p, ord);

  return new_id;
end $$;

revoke execute on function public.create_planned_trip(jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.create_planned_trip(jsonb, jsonb, jsonb) to authenticated;
