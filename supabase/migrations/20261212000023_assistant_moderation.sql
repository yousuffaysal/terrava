-- TERRAVA: keep the travel assistant on topic and civil, start new chats, voice quota.
--
-- assistant_moderation holds one row per traveller: off-topic strikes in the
-- current chat, and a lock after abusive language. Only assistant_moderate()
-- writes it. Events:
--   check      → current state
--   off_topic  → one more strike; the 3rd ends the chat (history cleared)
--   abuse      → chat ends at once and the assistant locks for 10 minutes
--                (30 minutes for a repeat within a day)
--   new_chat   → history cleared, strikes reset (a lock stays)

create table if not exists public.assistant_moderation (
  user_id uuid primary key references auth.users (id) on delete cascade,
  off_topic int not null default 0,
  abuse_count int not null default 0,
  last_abuse_at timestamptz,
  blocked_until timestamptz,
  updated_at timestamptz not null default now()
);

alter table public.assistant_moderation enable row level security;

drop policy if exists "own moderation row" on public.assistant_moderation;
create policy "own moderation row" on public.assistant_moderation
  for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.assistant_moderate(p_event text)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  mod public.assistant_moderation;
  limit_strikes constant int := 3;
begin
  if uid is null then
    raise exception 'Sign in required' using errcode = '28000';
  end if;
  if p_event not in ('check', 'off_topic', 'abuse', 'new_chat') then
    raise exception 'Unknown event';
  end if;

  insert into public.assistant_moderation (user_id) values (uid) on conflict (user_id) do nothing;
  select * into mod from public.assistant_moderation where user_id = uid for update;

  if p_event = 'off_topic' then
    mod.off_topic := mod.off_topic + 1;
    if mod.off_topic >= limit_strikes then
      delete from public.assistant_messages where user_id = uid;
      update public.assistant_moderation set off_topic = 0, updated_at = now() where user_id = uid;
      return jsonb_build_object('ended', true, 'strikes', limit_strikes, 'limit', limit_strikes);
    end if;
    update public.assistant_moderation set off_topic = mod.off_topic, updated_at = now() where user_id = uid;
    return jsonb_build_object('ended', false, 'strikes', mod.off_topic, 'limit', limit_strikes);
  elsif p_event = 'abuse' then
    mod.abuse_count := case when mod.last_abuse_at > now() - interval '24 hours' then mod.abuse_count + 1 else 1 end;
    mod.blocked_until := now() + case when mod.abuse_count >= 2 then interval '30 minutes' else interval '10 minutes' end;
    delete from public.assistant_messages where user_id = uid;
    update public.assistant_moderation
      set off_topic = 0, abuse_count = mod.abuse_count, last_abuse_at = now(), blocked_until = mod.blocked_until, updated_at = now()
      where user_id = uid;
    return jsonb_build_object('ended', true, 'blocked_until', mod.blocked_until);
  elsif p_event = 'new_chat' then
    delete from public.assistant_messages where user_id = uid;
    update public.assistant_moderation set off_topic = 0, updated_at = now() where user_id = uid;
  end if;

  return jsonb_build_object(
    'strikes', mod.off_topic,
    'limit', limit_strikes,
    'blocked_until', case when mod.blocked_until > now() then mod.blocked_until end
  );
end $$;

revoke execute on function public.assistant_moderate(text) from public, anon;
grant execute on function public.assistant_moderate(text) to authenticated;

-- Voice questions: speech-to-text has its own daily allowance.
alter table public.ai_usage drop constraint ai_usage_kind_check;
alter table public.ai_usage add constraint ai_usage_kind_check check (kind in ('trip_plan', 'assistant', 'group_summary', 'voice'));

create or replace function public.claim_ai_quota(p_kind text)
returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  per_user int;
  global_cap constant int := 1000;
begin
  if uid is null then
    raise exception 'Sign in required' using errcode = '28000';
  end if;
  per_user := case p_kind when 'trip_plan' then 10 when 'assistant' then 40 when 'group_summary' then 20 when 'voice' then 60 end;
  if per_user is null then
    raise exception 'Unknown AI kind';
  end if;

  -- Serialise claims per user so parallel requests cannot overshoot the limit.
  perform pg_advisory_xact_lock(hashtext('ai_quota:' || uid::text));

  if (select count(*) from public.ai_usage u
      where u.user_id = uid and u.kind = p_kind and u.created_at > now() - interval '24 hours') >= per_user then
    return false;
  end if;
  if (select count(*) from public.ai_usage u where u.created_at > now() - interval '24 hours') >= global_cap then
    return false;
  end if;

  insert into public.ai_usage (user_id, kind) values (uid, p_kind);
  return true;
end $$;

revoke execute on function public.claim_ai_quota(text) from public, anon;
grant execute on function public.claim_ai_quota(text) to authenticated;
