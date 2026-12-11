-- Profile photos and richer profiles.
-- avatar_path now holds either a bundled avatar id ('av-1'…'av-9') or a path in
-- the public `avatars` bucket: '<user id>/<file>.jpg'.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/heic'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy "avatars: owner upload" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatars: owner update" on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatars: owner delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Public profile extras (readable by signed-in users, like the rest of profiles).
alter table public.profiles
  add column if not exists travel_style text check (travel_style in ('backpacker', 'explorer', 'comfort', 'family', 'photographer', 'foodie')),
  add column if not exists dream_destination text check (char_length(dream_destination) <= 80),
  add column if not exists theme text not null default 'lime' check (theme in ('lime', 'teal', 'sunset', 'ocean', 'ink'));

-- Private details: only the owner can read or write them. Used by SOS.
create table if not exists public.profile_private (
  user_id        uuid primary key references auth.users (id) on delete cascade,
  phone          text check (char_length(phone) <= 20),
  blood_group    text check (blood_group in ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')),
  birth_date     date check (birth_date between '1900-01-01' and '2100-01-01'),
  medical_note   text check (char_length(medical_note) <= 300),
  updated_at     timestamptz not null default now()
);
create trigger profile_private_updated_at before update on public.profile_private
  for each row execute function private.set_updated_at();
alter table public.profile_private enable row level security;

create policy "profile_private: owner reads" on public.profile_private
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "profile_private: owner inserts" on public.profile_private
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "profile_private: owner updates" on public.profile_private
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "profile_private: owner deletes" on public.profile_private
  for delete to authenticated using ((select auth.uid()) = user_id);
