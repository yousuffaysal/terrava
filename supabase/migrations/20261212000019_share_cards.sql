-- Trip share cards (S21): the card a traveller builds after a trip, kept so it
-- can be reopened, edited and shared again. Owner-only rows; the public `cards`
-- bucket holds '<user id>/<card id>-photo.jpg' (their photo) and
-- '<user id>/<card id>.png' (the finished card image, safe to share by link).

create table if not exists public.share_cards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  destination_slug text,
  title text not null check (char_length(title) between 1 and 40),
  subtitle text not null default 'ADVENTURE' check (char_length(subtitle) <= 20),
  place_line text not null default '' check (char_length(place_line) <= 60),
  caption text not null default '' check (char_length(caption) <= 60),
  day_no smallint not null default 1 check (day_no between 1 and 30),
  photo_path text,
  from_name text not null default 'Dhaka' check (char_length(from_name) <= 40),
  from_lat double precision not null,
  from_lng double precision not null,
  to_name text not null check (char_length(to_name) <= 40),
  to_lat double precision not null,
  to_lng double precision not null,
  distance_km integer check (distance_km between 0 and 5000),
  start_date date not null,
  days smallint not null default 1 check (days between 1 and 60),
  places smallint not null default 1 check (places between 0 and 99),
  friends smallint not null default 0 check (friends between 0 and 99),
  theme text not null default 'green' check (theme in ('green', 'night', 'paper')),
  image_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists share_cards_user_idx on public.share_cards (user_id, created_at desc);

alter table public.share_cards enable row level security;

create policy "share_cards: owner reads" on public.share_cards
  for select to authenticated using (user_id = (select auth.uid()));
create policy "share_cards: owner inserts" on public.share_cards
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "share_cards: owner updates" on public.share_cards
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "share_cards: owner deletes" on public.share_cards
  for delete to authenticated using (user_id = (select auth.uid()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('cards', 'cards', true, 8388608, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy "cards: anyone reads" on storage.objects
  for select using (bucket_id = 'cards');
create policy "cards: owner upload" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'cards' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "cards: owner update" on storage.objects
  for update to authenticated
  using (bucket_id = 'cards' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "cards: owner delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'cards' and (storage.foldername(name))[1] = (select auth.uid())::text);
