-- The ai-assistant Edge Function saves each question + answer through this
-- function, running as the caller (their JWT), so rows can only ever be theirs.
create or replace function public.save_assistant_turn(p_question text, p_reply text, p_checklist jsonb default null)
returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid());
begin
  if uid is null then
    raise exception 'Sign-in required' using errcode = '42501';
  end if;
  insert into public.assistant_messages (user_id, role, content)
  values (uid, 'user', left(p_question, 2000));
  insert into public.assistant_messages (user_id, role, content, checklist, created_at)
  values (uid, 'assistant', left(p_reply, 6000),
          case when jsonb_typeof(p_checklist) = 'array' then p_checklist end,
          now() + interval '1 millisecond');
  -- keep the last 200 messages per traveller
  delete from public.assistant_messages
  where user_id = uid and id in (
    select id from public.assistant_messages where user_id = uid
    order by created_at desc offset 200
  );
end $$;
revoke execute on function public.save_assistant_turn(text, text, jsonb) from public, anon;
grant execute on function public.save_assistant_turn(text, text, jsonb) to authenticated;
