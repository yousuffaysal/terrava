-- Assistant answers can point at places (shown as map + cards in the chat).
alter table public.assistant_messages add column if not exists places text[];

drop function if exists public.save_assistant_turn(text, text, jsonb);
create or replace function public.save_assistant_turn(p_question text, p_reply text, p_checklist jsonb default null, p_places text[] default null)
returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid());
begin
  if uid is null then
    raise exception 'Sign-in required' using errcode = '42501';
  end if;
  insert into public.assistant_messages (user_id, role, content)
  values (uid, 'user', left(p_question, 2000));
  insert into public.assistant_messages (user_id, role, content, checklist, places, created_at)
  values (uid, 'assistant', left(p_reply, 6000),
          case when jsonb_typeof(p_checklist) = 'array' then p_checklist end,
          case when cardinality(p_places) > 0 then p_places[1:4] end,
          now() + interval '1 millisecond');
  delete from public.assistant_messages
  where user_id = uid and id in (
    select id from public.assistant_messages where user_id = uid
    order by created_at desc offset 200
  );
end $$;
revoke execute on function public.save_assistant_turn(text, text, jsonb, text[]) from public, anon;
grant execute on function public.save_assistant_turn(text, text, jsonb, text[]) to authenticated;
