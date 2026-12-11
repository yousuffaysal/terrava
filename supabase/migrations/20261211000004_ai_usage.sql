-- AI usage ledger and quota (TRD AI-007/AI rate limits).
-- The ai-trip-plan Edge Function calls claim_ai_quota() with the caller's own
-- JWT before every Groq request. Limits live here, not in the client, so a
-- user cannot raise them; the global cap protects the Groq free tier.

create table public.ai_usage (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('trip_plan', 'assistant')),
  created_at timestamptz not null default now()
);
create index ai_usage_user_idx on public.ai_usage (user_id, kind, created_at desc);
create index ai_usage_created_idx on public.ai_usage (created_at);
alter table public.ai_usage enable row level security;

revoke all on public.ai_usage from anon, authenticated;
grant select on public.ai_usage to authenticated;
create policy "ai_usage: own read" on public.ai_usage
  for select to authenticated using (user_id = (select auth.uid()));
-- No insert/update/delete policies: rows are only written by claim_ai_quota.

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
  per_user := case p_kind when 'trip_plan' then 10 when 'assistant' then 40 end;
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
