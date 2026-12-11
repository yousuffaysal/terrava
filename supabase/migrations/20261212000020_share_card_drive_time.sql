-- Driving time shown on the share card's boarding pass (minutes, from the route service).
alter table public.share_cards add column if not exists drive_min integer check (drive_min between 0 and 10000);
