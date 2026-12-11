-- RLS test (TRD §8.4: test with two unrelated users and several trip roles).
-- Runs in one transaction and ROLLS BACK: leaves no data behind.
-- Run: node supabase/apply.mjs --test
-- Any failed expectation raises an exception naming the broken rule.

begin;

-- Two users: Rafi (A) and Tania (B). The signup trigger creates their profiles.
insert into auth.users (id, email, raw_user_meta_data, aud, role)
values
  ('00000000-0000-0000-0000-00000000000a', 'rafi@test.local',  '{"full_name":"Rafi"}',  'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000000b', 'tania@test.local', '{"full_name":"Tania"}', 'authenticated', 'authenticated');

do $$ begin
  if (select count(*) from public.profiles where id in ('00000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-00000000000b')) <> 2
  then raise exception 'FAIL signup trigger: profiles not created'; end if;
  if (select count(*) from public.user_preferences where user_id in ('00000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-00000000000b')) <> 2
  then raise exception 'FAIL signup trigger: preferences not created'; end if;
end $$;

-- ── As A: create a trip, save a destination, set preferences ──
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';

insert into public.trips (id, owner_id, title) values ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'Sajek');
insert into public.saved_destinations (user_id, destination_id) select '00000000-0000-0000-0000-00000000000a', id from public.destinations where slug = 'sajek-valley';
update public.user_preferences set interests = '{hills,tea}' where user_id = '00000000-0000-0000-0000-00000000000a';

do $$ begin
  if not exists (select 1 from public.trip_members where trip_id = '10000000-0000-0000-0000-000000000001' and role = 'owner')
  then raise exception 'FAIL owner membership not auto-created'; end if;
end $$;

-- ── As B (unrelated): sees none of A's private data, cannot write it ──
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';

do $$ declare n int; begin
  if exists (select 1 from public.trips) then raise exception 'FAIL B can read A''s trip'; end if;
  if exists (select 1 from public.trip_members) then raise exception 'FAIL B can read A''s trip members'; end if;
  if exists (select 1 from public.saved_destinations) then raise exception 'FAIL B can read A''s saved places'; end if;
  if exists (select 1 from public.user_preferences where user_id <> '00000000-0000-0000-0000-00000000000b')
  then raise exception 'FAIL B can read A''s preferences'; end if;

  update public.user_preferences set interests = '{sea}' where user_id = '00000000-0000-0000-0000-00000000000a';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL B updated A''s preferences'; end if;

  update public.profiles set display_name = 'hacked' where id = '00000000-0000-0000-0000-00000000000a';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL B updated A''s profile'; end if;

  begin
    insert into public.trip_members (trip_id, user_id, role, membership_status)
    values ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000b', 'member', 'accepted');
    raise exception 'FAIL B added themselves to A''s trip';
  exception when insufficient_privilege then null;
  end;

  begin
    insert into public.destinations (slug, name_bn, name_en, short_description_bn, short_description_en, location)
    values ('x', 'x', 'x', 'x', 'x', extensions.st_point(90, 23)::extensions.geography);
    raise exception 'FAIL non-admin inserted a destination';
  exception when insufficient_privilege then null;
  end;
end $$;

-- ── As A: invite B ──
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into public.trip_members (trip_id, user_id, role, membership_status)
values ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000b', 'member', 'invited');

-- ── As B (invited): cannot read the trip yet, can accept, then reads it; cannot promote self ──
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
do $$ begin
  if exists (select 1 from public.trips) then raise exception 'FAIL invited (not accepted) member can read trip'; end if;
end $$;
update public.trip_members set membership_status = 'accepted'
  where trip_id = '10000000-0000-0000-0000-000000000001' and user_id = '00000000-0000-0000-0000-00000000000b';
do $$ begin
  if not exists (select 1 from public.trips) then raise exception 'FAIL accepted member cannot read trip'; end if;
  begin
    update public.trip_members set role = 'leader'
      where trip_id = '10000000-0000-0000-0000-000000000001' and user_id = '00000000-0000-0000-0000-00000000000b';
    raise exception 'FAIL member promoted themselves to leader';
  exception when raise_exception then
    if sqlerrm like 'FAIL%' then raise; end if;
  end;
end $$;

-- ── As A: promote B to leader ──
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
update public.trip_members set role = 'leader'
  where trip_id = '10000000-0000-0000-0000-000000000001' and user_id = '00000000-0000-0000-0000-00000000000b';

-- ── As B (leader): can edit the trip, cannot take ownership ──
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
update public.trips set title = 'Sajek 3 days' where id = '10000000-0000-0000-0000-000000000001';
do $$ begin
  if (select title from public.trips where id = '10000000-0000-0000-0000-000000000001') <> 'Sajek 3 days'
  then raise exception 'FAIL leader could not edit trip'; end if;
  begin
    update public.trips set owner_id = '00000000-0000-0000-0000-00000000000b' where id = '10000000-0000-0000-0000-000000000001';
    raise exception 'FAIL leader took over trip ownership';
  exception when raise_exception then
    if sqlerrm like 'FAIL%' then raise; end if;
  end;
end $$;

-- ── As A: demote, then remove B ──
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
update public.trip_members set role = 'member', membership_status = 'removed'
  where trip_id = '10000000-0000-0000-0000-000000000001' and user_id = '00000000-0000-0000-0000-00000000000b';

-- ── As B (removed): cannot re-admit themselves, cannot read the trip ──
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
do $$ begin
  begin
    update public.trip_members set membership_status = 'accepted'
      where trip_id = '10000000-0000-0000-0000-000000000001' and user_id = '00000000-0000-0000-0000-00000000000b';
    raise exception 'FAIL removed member re-admitted themselves';
  exception when raise_exception then
    if sqlerrm like 'FAIL%' then raise; end if;
  end;
  if exists (select 1 from public.trips) then raise exception 'FAIL removed member can still read trip'; end if;
end $$;

-- ── Planner: A creates a planned trip atomically; B (unrelated) sees none of it ──
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
do $$ declare tid uuid; begin
  tid := public.create_planned_trip(
    '{"title":"Plan test","start_date":"2026-12-12","end_date":"2026-12-14","party_size":4,"companions":"friends","plan_source":"draft"}',
    '[{"title":"Arrive","item_date":"2026-12-12","start_time":"06:00","kind":"travel"},{"title":"Sunset","item_date":"2026-12-12","start_time":"17:15","kind":"sight"}]',
    '["Jacket","Power bank"]');
  if (select count(*) from public.itinerary_items where trip_id = tid) <> 2 then raise exception 'FAIL planner items not created'; end if;
  if (select count(*) from public.trip_packing_items where trip_id = tid) <> 2 then raise exception 'FAIL planner packing not created'; end if;
  perform set_config('test.plan_trip', tid::text, true);
end $$;

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
do $$ declare n int; begin
  if exists (select 1 from public.trip_packing_items) then raise exception 'FAIL B can read A''s packing list'; end if;
  if exists (select 1 from public.itinerary_items) then raise exception 'FAIL B can read A''s itinerary'; end if;
  update public.trip_packing_items set packed = true;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL B ticked A''s packing list'; end if;
end $$;

-- ── AI quota: only claim_ai_quota writes usage; per-user limit holds ──
do $$ declare i int; begin
  begin
    insert into public.ai_usage (user_id, kind) values ('00000000-0000-0000-0000-00000000000b', 'trip_plan');
    raise exception 'FAIL user inserted ai_usage directly';
  exception when insufficient_privilege then null;
  end;
  for i in 1..10 loop
    if not public.claim_ai_quota('trip_plan') then raise exception 'FAIL quota refused claim % of 10', i; end if;
  end loop;
  if public.claim_ai_quota('trip_plan') then raise exception 'FAIL 11th trip plan allowed in 24h'; end if;
  if not public.claim_ai_quota('assistant') then raise exception 'FAIL assistant quota blocked by trip_plan quota'; end if;
  begin
    delete from public.ai_usage;
    raise exception 'FAIL user could delete own ai_usage rows (quota reset)';
  exception when insufficient_privilege then null;
  end;
end $$;

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
do $$ begin
  if exists (select 1 from public.ai_usage) then raise exception 'FAIL A can read B''s ai_usage'; end if;
  if not public.claim_ai_quota('trip_plan') then raise exception 'FAIL A blocked by B''s quota'; end if;
end $$;

-- ── Community, trusted contacts, SOS, assistant (migration 5) ──
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into public.community_posts (id, author_id, body, status, confirm_count)
values ('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'Road dry to Ruilui', 'verified', 99);
insert into public.emergency_contacts (user_id, name, phone) values ('00000000-0000-0000-0000-00000000000a', 'Ma', '+8801700000000');
insert into public.sos_events (id, user_id, lat, lng) values ('30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 23.38, 92.29);
do $$ declare n int; begin
  if (select status from public.community_posts where id = '20000000-0000-0000-0000-000000000001') <> 'pending'
  then raise exception 'FAIL author set their own post status'; end if;
  if (select confirm_count from public.community_posts where id = '20000000-0000-0000-0000-000000000001') <> 0
  then raise exception 'FAIL author set their own confirm count'; end if;
  begin
    update public.community_posts set status = 'verified' where id = '20000000-0000-0000-0000-000000000001';
    raise exception 'FAIL author verified own post';
  exception when raise_exception then
    if sqlerrm like 'FAIL%' then raise; end if;
  end;
  begin
    insert into public.community_reactions (post_id, user_id, kind) values ('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'confirm');
    raise exception 'FAIL author confirmed own post';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.sos_events (user_id, lat, lng) values ('00000000-0000-0000-0000-00000000000b', 1, 1);
    raise exception 'FAIL A sent SOS as B';
  exception when insufficient_privilege then null;
  end;
end $$;

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
insert into public.community_reactions (post_id, user_id, kind) values
  ('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000b', 'confirm'),
  ('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000b', 'like');
do $$ declare n int; begin
  if (select confirm_count from public.community_posts where id = '20000000-0000-0000-0000-000000000001') <> 1
  then raise exception 'FAIL confirm count not synced'; end if;
  if (select like_count from public.community_posts where id = '20000000-0000-0000-0000-000000000001') <> 1
  then raise exception 'FAIL like count not synced'; end if;
  if (select count(*) from public.community_feed(10)) < 1 then raise exception 'FAIL B cannot read community feed'; end if;
  if exists (select 1 from public.emergency_contacts) then raise exception 'FAIL B can read A''s trusted contacts'; end if;
  if exists (select 1 from public.sos_events) then raise exception 'FAIL B can read A''s SOS (no shared trip)'; end if;
  update public.community_posts set body = 'hacked' where id = '20000000-0000-0000-0000-000000000001';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL B edited A''s post'; end if;
  update public.sos_events set status = 'cancelled';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL B cancelled A''s SOS'; end if;
  begin
    insert into public.assistant_messages (user_id, role, content) values ('00000000-0000-0000-0000-00000000000b', 'user', 'hi');
    raise exception 'FAIL user wrote assistant history directly';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.safety_alerts (severity, title_bn, title_en, source) values ('alert', 'x', 'x', 'x');
    raise exception 'FAIL non-admin published a safety alert';
  exception when insufficient_privilege then null;
  end;
end $$;

-- ── Group trips (migration 9) ──
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
do $$ declare r jsonb; tid uuid; pid uuid; o1 uuid; rc uuid; sc uuid; begin
  r := public.create_group_trip('CSE batch', 'sajek-valley', (now() at time zone 'Asia/Dhaka')::date, (now() at time zone 'Asia/Dhaka')::date + 2);
  tid := (r->>'id')::uuid;
  if (r->>'code') !~ '^[A-Z]{3}[0-9]{4}$' then raise exception 'FAIL bad invite code %', r->>'code'; end if;
  insert into public.trip_messages (trip_id, user_id, kind, meeting_place, meeting_at) values (tid, '00000000-0000-0000-0000-00000000000a', 'meeting', 'Helipad', now());
  insert into public.trip_polls (id, trip_id, question, created_by) values (gen_random_uuid(), tid, 'Day 2?', '00000000-0000-0000-0000-00000000000a') returning id into pid;
  insert into public.trip_poll_options (poll_id, label) values (pid, 'Konglak') returning id into o1;
  insert into public.trip_roll_calls (trip_id, kind, label, created_by) values (tid, 'roll', 'Bus', '00000000-0000-0000-0000-00000000000a') returning id into rc;
  insert into public.trip_roll_calls (trip_id, kind, label, created_by) values (tid, 'safety', 'Night', '00000000-0000-0000-0000-00000000000a') returning id into sc;
  insert into public.trip_member_locations (trip_id, user_id, lat, lng) values (tid, '00000000-0000-0000-0000-00000000000a', 23.38, 92.29);
  perform set_config('test.group', tid::text, true);
  perform set_config('test.code', r->>'code', true);
  perform set_config('test.poll', pid::text, true);
  perform set_config('test.opt', o1::text, true);
  perform set_config('test.roll', rc::text, true);
  perform set_config('test.safety', sc::text, true);
end $$;

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
do $$ declare tid uuid := current_setting('test.group')::uuid; n int; begin
  if exists (select 1 from public.trip_messages where trip_id = tid) then raise exception 'FAIL non-member reads group chat'; end if;
  if exists (select 1 from public.trip_member_locations where trip_id = tid) then raise exception 'FAIL non-member reads live locations'; end if;
  begin
    insert into public.trip_messages (trip_id, user_id, body) values (tid, '00000000-0000-0000-0000-00000000000b', 'hi');
    raise exception 'FAIL non-member posted in group chat';
  exception when insufficient_privilege then null;
  end;
  if public.join_group_by_code(lower(current_setting('test.code'))) <> tid then raise exception 'FAIL join by code'; end if;
  if not exists (select 1 from public.trip_messages where trip_id = tid) then raise exception 'FAIL member cannot read chat after joining'; end if;
  if not exists (select 1 from public.trip_member_locations where trip_id = tid) then raise exception 'FAIL member cannot see locations during trip'; end if;
  insert into public.trip_messages (trip_id, user_id, body) values (tid, '00000000-0000-0000-0000-00000000000b', 'hello');
  begin
    insert into public.trip_messages (trip_id, user_id, kind, meeting_place) values (tid, '00000000-0000-0000-0000-00000000000b', 'meeting', 'X');
    raise exception 'FAIL member announced a meeting point';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.trip_messages (trip_id, user_id, body) values (tid, '00000000-0000-0000-0000-00000000000a', 'spoof');
    raise exception 'FAIL member posted as someone else';
  exception when insufficient_privilege then null;
  end;
  insert into public.trip_poll_votes (poll_id, user_id, option_id) values (current_setting('test.poll')::uuid, '00000000-0000-0000-0000-00000000000b', current_setting('test.opt')::uuid);
  insert into public.trip_roll_marks (roll_call_id, user_id, marked_by) values (current_setting('test.safety')::uuid, '00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000b');
  begin
    insert into public.trip_roll_marks (roll_call_id, user_id, marked_by) values (current_setting('test.safety')::uuid, '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b');
    raise exception 'FAIL member marked someone else safe';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.trip_polls (trip_id, question, created_by) values (tid, 'x', '00000000-0000-0000-0000-00000000000b');
    raise exception 'FAIL member created a poll';
  exception when insufficient_privilege then null;
  end;
  update public.trip_messages set pinned = true where trip_id = tid;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL member pinned a message'; end if;
  insert into public.trip_expenses (trip_id, paid_by, label, amount_bdt, created_by) values (tid, '00000000-0000-0000-0000-00000000000b', 'Bus', 4000, '00000000-0000-0000-0000-00000000000b');
end $$;

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
do $$ declare tid uuid := current_setting('test.group')::uuid; begin
  -- leader marks B present at the bus roll call
  insert into public.trip_roll_marks (roll_call_id, user_id, marked_by) values (current_setting('test.roll')::uuid, '00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000a');
  begin
    update public.trip_messages set body = 'edited' where trip_id = tid and user_id = '00000000-0000-0000-0000-00000000000b';
    raise exception 'FAIL message edited';
  exception when raise_exception then
    if sqlerrm like 'FAIL%' then raise; end if;
  end;
  if (select count(*) from public.trip_poll_votes where poll_id = current_setting('test.poll')::uuid) <> 1 then raise exception 'FAIL leader cannot see votes'; end if;
  if (select count(*) from public.trip_expenses where trip_id = tid) <> 1 then raise exception 'FAIL leader cannot see expenses'; end if;
end $$;

-- ── Passport: check-ins are private, `verified` only from real proximity ──
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
do $$ declare v public.place_visits; sajek uuid; n int; begin
  select id into sajek from public.destinations where slug = 'sajek-valley';
  v := public.check_in(sajek, 23.8103, 90.4125); -- from Dhaka: far away
  if v.verified then raise exception 'FAIL check_in verified from far away'; end if;
  v := public.check_in(sajek, 23.3826, 92.2986); -- at Sajek
  if not v.verified then raise exception 'FAIL check_in not verified on site'; end if;
  v := public.check_in(sajek); -- a later check-in without GPS keeps it verified
  if not v.verified then raise exception 'FAIL check_in lost verification'; end if;
  begin
    insert into public.place_visits (user_id, destination_id, verified) select '00000000-0000-0000-0000-00000000000a', id, true from public.destinations where slug = 'kuakata';
    raise exception 'FAIL direct insert into place_visits allowed';
  exception when insufficient_privilege then null;
  end;
  if (select count(*) from public.districts) <> 64 then raise exception 'FAIL districts not readable'; end if;
end $$;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
do $$ declare n int; begin
  if exists (select 1 from public.place_visits) then raise exception 'FAIL B can read A''s visits'; end if;
  delete from public.place_visits where user_id = '00000000-0000-0000-0000-00000000000a';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL B deleted A''s visits'; end if;
end $$;

-- ── Anonymous: reads published destinations only ──
reset role;
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
do $$ begin
  if (select count(*) from public.destination_cards) = 0 then raise exception 'FAIL anon cannot read published destinations'; end if;
  if exists (select 1 from public.profiles) then raise exception 'FAIL anon can read profiles'; end if;
  if exists (select 1 from public.community_posts) then raise exception 'FAIL anon can read raw community posts'; end if;
  if (select count(*) from public.holidays) = 0 then raise exception 'FAIL anon cannot read holidays'; end if;
  begin
    perform public.create_planned_trip('{"title":"x"}', '[]', '[]');
    raise exception 'FAIL anon could call create_planned_trip';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.claim_ai_quota('trip_plan');
    raise exception 'FAIL anon could call claim_ai_quota';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.join_group_by_code('ABC1234');
    raise exception 'FAIL anon could join a group';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.check_in(gen_random_uuid());
    raise exception 'FAIL anon could check in';
  exception when insufficient_privilege then null;
  end;
end $$;

reset role;
select 'ALL RLS TESTS PASSED' as result;
rollback;
