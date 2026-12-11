-- The app subscribes to these for live group screens, but they were never broadcast.
alter publication supabase_realtime add table public.trip_members, public.trip_polls, public.trip_roll_calls;
