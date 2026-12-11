-- community_feed also says whether each post is the caller's own (they cannot confirm their own report).
drop function if exists public.community_feed(int, uuid);
create function public.community_feed(p_limit int default 20, p_destination uuid default null)
returns table (
  id uuid, body text, photo_path text, status text, confirm_count int, like_count int, created_at timestamptz,
  author_name text, author_avatar text, destination_slug text, destination_name_bn text, destination_name_en text,
  is_mine boolean
)
language sql stable security definer set search_path = '' as $$
  select p.id, p.body, p.photo_path, p.status, p.confirm_count, p.like_count, p.created_at,
         pr.display_name, pr.avatar_path, d.slug, d.name_bn, d.name_en,
         p.author_id = (select auth.uid())
  from public.community_posts p
  join public.profiles pr on pr.id = p.author_id
  left join public.destinations d on d.id = p.destination_id
  where p.status in ('pending', 'verified', 'disputed')
    and (p_destination is null or p.destination_id = p_destination)
  order by p.created_at desc
  limit least(greatest(p_limit, 1), 50);
$$;
revoke execute on function public.community_feed(int, uuid) from public;
grant execute on function public.community_feed(int, uuid) to anon, authenticated;
