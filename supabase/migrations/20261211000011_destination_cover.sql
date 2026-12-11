-- Destination cover photo on the card view, plus a public bucket for place photos.
-- Photos come from Wikimedia Commons (supabase/import/places.mjs); author and
-- licence are stored in destination_media and shown with the photo.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('destinations', 'destinations', true, 3145728, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true;

create or replace view public.destination_cards with (security_invoker = true) as
select d.id, d.slug, d.country_code, d.name_bn, d.name_en, d.region_bn, d.region_en,
  d.short_description_bn, d.short_description_en,
  st_y(d.location::geometry) as lat, st_x(d.location::geometry) as lng,
  d.best_months, d.hidden_gem, d.road_info_bn, d.road_info_en, d.local_food_bn, d.local_food_en,
  d.permits_bn, d.permits_en, d.condition_level, d.condition_label_bn, d.condition_label_en,
  d.condition_source, d.condition_updated_at,
  coalesce((select array_agg(c.slug order by c.sort_order)
    from destination_category_map m join destination_categories c on c.id = m.category_id
    where m.destination_id = d.id), '{}'::text[]) as categories,
  cover.storage_path as cover_path,
  cover.source_name as cover_credit,
  cover.licence as cover_licence,
  cover.source_url as cover_source_url
from destinations d
left join lateral (
  select storage_path, source_name, licence, source_url from destination_media dm
  where dm.destination_id = d.id order by dm.sort_order limit 1
) cover on true;
