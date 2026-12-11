-- TERRAVA core schema: profiles, preferences, destination catalogue, saved places.
-- TRD §8.1 conventions, §8.2 tables, §8.4 RLS matrix. ADR-002: country-agnostic (country_code).

create extension if not exists postgis with schema extensions;

-- Helper functions live in a non-exposed schema so they can't be called through the Data API.
create schema if not exists private;
grant usage on schema private to anon, authenticated;

-- ─────────────────────────────────────────────────────────────
-- Helpers
-- ─────────────────────────────────────────────────────────────
create or replace function private.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- Platform staff. A global role never grants trip access (TRD §2.5).
create table public.staff_roles (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  role       text not null check (role in ('admin', 'moderator')),
  created_at timestamptz not null default now()
);
alter table public.staff_roles enable row level security;
-- No policies: readable/writable only by the service role and SQL editor.

create or replace function private.is_admin()
returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.staff_roles
    where user_id = (select auth.uid()) and role = 'admin'
  );
$$;
grant execute on function private.is_admin() to anon, authenticated;

-- ─────────────────────────────────────────────────────────────
-- Profiles & preferences
-- ─────────────────────────────────────────────────────────────
create table public.profiles (
  id                 uuid primary key references auth.users (id) on delete cascade,
  display_name       text not null check (char_length(display_name) between 1 and 80),
  username           text unique check (username ~ '^[a-z0-9_]{3,30}$'),
  avatar_path        text,
  bio                text check (char_length(bio) <= 300),
  home_country_code  char(2) default 'BD',
  home_area          text,
  preferred_language text not null default 'bn' check (preferred_language in ('bn', 'en')),
  timezone           text not null default 'Asia/Dhaka',
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create trigger profiles_updated_at before update on public.profiles
  for each row execute function private.set_updated_at();
alter table public.profiles enable row level security;

create policy "profiles: signed-in users read"
  on public.profiles for select to authenticated using (true);
create policy "profiles: owner updates"
  on public.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create table public.user_preferences (
  user_id                 uuid primary key references public.profiles (id) on delete cascade,
  interests               text[] not null default '{}'
    check (interests <@ array['hills','sea','nature','history','tea','food','islands']::text[]),
  companions              text check (companions in ('solo', 'friends', 'family')),
  budget_band             text check (budget_band in ('low', 'mid', 'high')),
  preferred_trip_duration text check (preferred_trip_duration in ('day', 'weekend', 'long')),
  travel_pace             text check (travel_pace in ('slow', 'moderate', 'packed')),
  notification_settings   jsonb not null default '{}'::jsonb
    check (jsonb_typeof(notification_settings) = 'object'),
  updated_at              timestamptz not null default now()
);
create trigger user_preferences_updated_at before update on public.user_preferences
  for each row execute function private.set_updated_at();
alter table public.user_preferences enable row level security;

create policy "preferences: owner reads"
  on public.user_preferences for select to authenticated using ((select auth.uid()) = user_id);
create policy "preferences: owner inserts"
  on public.user_preferences for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "preferences: owner updates"
  on public.user_preferences for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Create profile + empty preferences when someone signs up.
create or replace function private.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  name text := coalesce(
    nullif(new.raw_user_meta_data ->> 'full_name', ''),
    nullif(new.raw_user_meta_data ->> 'name', ''),
    split_part(coalesce(new.email, 'traveller'), '@', 1)
  );
begin
  insert into public.profiles (id, display_name) values (new.id, left(name, 80));
  insert into public.user_preferences (user_id) values (new.id);
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- ─────────────────────────────────────────────────────────────
-- Destination catalogue
-- ─────────────────────────────────────────────────────────────
create table public.destination_categories (
  id      uuid primary key default gen_random_uuid(),
  slug    text not null unique,
  name_bn text not null,
  name_en text not null,
  sort_order smallint not null default 0
);
alter table public.destination_categories enable row level security;
create policy "categories: public read"
  on public.destination_categories for select to anon, authenticated using (true);
create policy "categories: admin writes"
  on public.destination_categories for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create table public.destinations (
  id                    uuid primary key default gen_random_uuid(),
  slug                  text not null unique check (slug ~ '^[a-z0-9-]+$'),
  country_code          char(2) not null default 'BD',
  name_bn               text not null,
  name_en               text not null,
  region_bn             text,
  region_en             text,
  short_description_bn  text not null,
  short_description_en  text not null,
  location              extensions.geography(point, 4326) not null,
  best_months           smallint[] not null default '{}'
    check (best_months <@ array[1,2,3,4,5,6,7,8,9,10,11,12]::smallint[]),
  hidden_gem            boolean not null default false,
  -- Practical info shown on the detail screen (S06).
  road_info_bn          text,
  road_info_en          text,
  local_food_bn         text,
  local_food_en         text,
  permits_bn            text,
  permits_en            text,
  -- Current condition (Handoff §6: always with source and time).
  condition_level       text not null default 'normal'
    check (condition_level in ('normal', 'caution', 'warning', 'closed')),
  condition_label_bn    text not null default 'পরিস্থিতি স্বাভাবিক',
  condition_label_en    text not null default 'Conditions normal',
  condition_source      text,
  condition_updated_at  timestamptz not null default now(),
  status                text not null default 'draft'
    check (status in ('draft', 'published', 'archived')),
  source_metadata       jsonb not null default '{}'::jsonb,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);
create trigger destinations_updated_at before update on public.destinations
  for each row execute function private.set_updated_at();
create index destinations_status_country_idx on public.destinations (status, country_code);
create index destinations_location_idx on public.destinations using gist (location);
alter table public.destinations enable row level security;

create policy "destinations: published are public"
  on public.destinations for select to anon, authenticated
  using (status = 'published' or (select private.is_admin()));
create policy "destinations: admin writes"
  on public.destinations for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create table public.destination_category_map (
  destination_id uuid not null references public.destinations (id) on delete cascade,
  category_id    uuid not null references public.destination_categories (id) on delete cascade,
  primary key (destination_id, category_id)
);
create index destination_category_map_category_idx on public.destination_category_map (category_id);
alter table public.destination_category_map enable row level security;
create policy "category map: public read"
  on public.destination_category_map for select to anon, authenticated using (true);
create policy "category map: admin writes"
  on public.destination_category_map for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create table public.destination_media (
  id             uuid primary key default gen_random_uuid(),
  destination_id uuid not null references public.destinations (id) on delete cascade,
  storage_path   text not null,
  alt_text_bn    text,
  alt_text_en    text,
  sort_order     smallint not null default 0,
  source_name    text,
  source_url     text,
  licence        text,
  created_at     timestamptz not null default now()
);
create index destination_media_destination_idx on public.destination_media (destination_id, sort_order);
alter table public.destination_media enable row level security;
create policy "media: public for published destinations"
  on public.destination_media for select to anon, authenticated
  using (exists (
    select 1 from public.destinations d
    where d.id = destination_id and (d.status = 'published' or (select private.is_admin()))
  ));
create policy "media: admin writes"
  on public.destination_media for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create table public.saved_destinations (
  user_id        uuid not null references public.profiles (id) on delete cascade,
  destination_id uuid not null references public.destinations (id) on delete cascade,
  created_at     timestamptz not null default now(),
  primary key (user_id, destination_id)
);
alter table public.saved_destinations enable row level security;
create policy "saved: owner reads"
  on public.saved_destinations for select to authenticated using ((select auth.uid()) = user_id);
create policy "saved: owner inserts"
  on public.saved_destinations for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "saved: owner deletes"
  on public.saved_destinations for delete to authenticated using ((select auth.uid()) = user_id);

-- App-facing read model: plain lat/lng + category slugs, RLS of the base tables applies.
create view public.destination_cards
with (security_invoker = true) as
select
  d.id, d.slug, d.country_code,
  d.name_bn, d.name_en, d.region_bn, d.region_en,
  d.short_description_bn, d.short_description_en,
  extensions.st_y(d.location::extensions.geometry) as lat,
  extensions.st_x(d.location::extensions.geometry) as lng,
  d.best_months, d.hidden_gem,
  d.road_info_bn, d.road_info_en, d.local_food_bn, d.local_food_en, d.permits_bn, d.permits_en,
  d.condition_level, d.condition_label_bn, d.condition_label_en,
  d.condition_source, d.condition_updated_at,
  coalesce(
    (select array_agg(c.slug order by c.sort_order)
       from public.destination_category_map m
       join public.destination_categories c on c.id = m.category_id
      where m.destination_id = d.id),
    '{}'
  ) as categories
from public.destinations d;

grant select on public.destination_cards to anon, authenticated;
