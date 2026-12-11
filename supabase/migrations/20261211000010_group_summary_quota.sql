-- TERRAVA: daily quota for the group discussion summary (S20, ai-group-summary Edge Function).
alter table public.ai_usage drop constraint ai_usage_kind_check;
alter table public.ai_usage add constraint ai_usage_kind_check check (kind in ('trip_plan', 'assistant', 'group_summary'));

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
  per_user := case p_kind when 'trip_plan' then 10 when 'assistant' then 40 when 'group_summary' then 20 end;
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
