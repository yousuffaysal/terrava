-- Upserting a profile photo (storage upload with upsert) also needs read access
-- to the row it may replace. The bucket is public, so reading avatars is fine.
create policy "avatars: anyone reads" on storage.objects
  for select using (bucket_id = 'avatars');
