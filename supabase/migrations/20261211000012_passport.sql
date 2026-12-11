-- Travel passport (S14): the 64 districts, each place's district, and the
-- traveller's own check-ins. Districts come from Wikidata (CC0).

create table public.districts (
  slug        text primary key check (slug ~ '^[a-z0-9-]+$'),
  wikidata    text unique,
  name_bn     text not null,
  name_en     text not null,
  division_bn text not null,
  division_en text not null,
  location    extensions.geography(point, 4326) not null
);
alter table public.districts enable row level security;
create policy "districts: public read" on public.districts for select to anon, authenticated using (true);

insert into public.districts (slug, wikidata, name_bn, name_en, division_bn, division_en, location) values
  ('bagerhat', 'Q2344861', 'বাগেরহাট', 'Bagerhat', 'খুলনা', 'Khulna', st_setsrid(st_makepoint(89.8, 22.666666666), 4326)::geography),
  ('bandarban', 'Q806273', 'বান্দরবান', 'Bandarban', 'চট্টগ্রাম', 'Chattogram', st_setsrid(st_makepoint(92.4, 21.8), 4326)::geography),
  ('barguna', 'Q808172', 'বরগুনা', 'Barguna', 'বরিশাল', 'Barisal', st_setsrid(st_makepoint(90.1264, 22.1508), 4326)::geography),
  ('barishal', 'Q1763301', 'বরিশাল', 'Barishal', 'বরিশাল', 'Barisal', st_setsrid(st_makepoint(90.37, 22.8), 4326)::geography),
  ('bhola', 'Q855042', 'ভোলা', 'Bhola', 'বরিশাল', 'Barisal', st_setsrid(st_makepoint(90.710102777, 22.178530555), 4326)::geography),
  ('bogura', 'Q2039066', 'বগুড়া', 'Bogura', 'রাজশাহী', 'Rajshahi', st_setsrid(st_makepoint(89.35, 24.78), 4326)::geography),
  ('brahmanbaria', 'Q897330', 'ব্রাহ্মণবাড়িয়া', 'Brahmanbaria', 'চট্টগ্রাম', 'Chattogram', st_setsrid(st_makepoint(91.1167, 23.9528), 4326)::geography),
  ('chandpur', 'Q1429697', 'চাঁদপুর', 'Chandpur', 'চট্টগ্রাম', 'Chattogram', st_setsrid(st_makepoint(90.6361, 23.2139), 4326)::geography),
  ('chapai-nawabganj', 'Q46043', 'চাঁপাইনবাবগঞ্জ', 'Chapai Nawabganj', 'রাজশাহী', 'Rajshahi', st_setsrid(st_makepoint(88.2, 24.73), 4326)::geography),
  ('chattogram', 'Q1074991', 'চট্টগ্রাম', 'Chattogram', 'চট্টগ্রাম', 'Chattogram', st_setsrid(st_makepoint(91.8389, 22.3375), 4326)::geography),
  ('chuadanga', 'Q2094570', 'চুয়াডাঙ্গা', 'Chuadanga', 'খুলনা', 'Khulna', st_setsrid(st_makepoint(88.7, 23.6), 4326)::geography),
  ('coxs-bazar', 'Q1122278', 'কক্সবাজার', 'Cox''s Bazar', 'চট্টগ্রাম', 'Chattogram', st_setsrid(st_makepoint(91.9833, 21.45), 4326)::geography),
  ('cumilla', 'Q1480778', 'কুমিল্লা', 'Cumilla', 'চট্টগ্রাম', 'Chattogram', st_setsrid(st_makepoint(91.1833, 23.4583), 4326)::geography),
  ('dhaka', 'Q1850485', 'ঢাকা', 'Dhaka', 'ঢাকা', 'Dhaka', st_setsrid(st_makepoint(90.3921, 23.7487), 4326)::geography),
  ('dinajpur', 'Q1985120', 'দিনাজপুর', 'Dinajpur', 'রংপুর', 'Rangpur', st_setsrid(st_makepoint(88.65, 25.63), 4326)::geography),
  ('faridpur', 'Q2093552', 'ফরিদপুর', 'Faridpur', 'ঢাকা', 'Dhaka', st_setsrid(st_makepoint(89.83, 23.5), 4326)::geography),
  ('feni', 'Q1404741', 'ফেনী', 'Feni', 'চট্টগ্রাম', 'Chattogram', st_setsrid(st_makepoint(91.3917, 23.0167), 4326)::geography),
  ('gaibandha', 'Q2344595', 'গাইবান্ধা', 'Gaibandha', 'রংপুর', 'Rangpur', st_setsrid(st_makepoint(89.5, 25.25), 4326)::geography),
  ('gazipur', 'Q2094101', 'গাজীপুর', 'Gazipur', 'ঢাকা', 'Dhaka', st_setsrid(st_makepoint(90.43, 24.0), 4326)::geography),
  ('gopalganj', 'Q1537813', 'গোপালগঞ্জ', 'Gopalganj', 'ঢাকা', 'Dhaka', st_setsrid(st_makepoint(89.8, 23.2), 4326)::geography),
  ('habiganj', 'Q1438974', 'হবিগঞ্জ', 'Habiganj', 'সিলেট', 'Sylhet', st_setsrid(st_makepoint(91.4167, 24.375), 4326)::geography),
  ('jamalpur', 'Q2039306', 'জামালপুর', 'Jamalpur', 'ময়মনসিংহ', 'Mymensingh', st_setsrid(st_makepoint(89.96, 24.92), 4326)::geography),
  ('jashore', 'Q1862981', 'যশোর', 'Jashore', 'খুলনা', 'Khulna', st_setsrid(st_makepoint(89.2, 23.17), 4326)::geography),
  ('jhalokati', 'Q2093327', 'ঝালকাঠি', 'Jhalokati', 'বরিশাল', 'Barisal', st_setsrid(st_makepoint(90.2, 22.6431), 4326)::geography),
  ('jhenaidah', 'Q2188750', 'ঝিনাইদহ', 'Jhenaidah', 'খুলনা', 'Khulna', st_setsrid(st_makepoint(89.0, 23.54), 4326)::geography),
  ('joypurhat', 'Q2348146', 'জয়পুরহাট', 'Joypurhat', 'রাজশাহী', 'Rajshahi', st_setsrid(st_makepoint(89.1, 25.1), 4326)::geography),
  ('khagrachari', 'Q1429685', 'খাগড়াছড়ি', 'Khagrachari', 'চট্টগ্রাম', 'Chattogram', st_setsrid(st_makepoint(91.9944, 23.0417), 4326)::geography),
  ('khulna', 'Q2093344', 'খুলনা', 'Khulna', 'খুলনা', 'Khulna', st_setsrid(st_makepoint(89.3, 22.35), 4326)::geography),
  ('kishoreganj', 'Q2344833', 'কিশোরগঞ্জ', 'Kishoreganj', 'ঢাকা', 'Dhaka', st_setsrid(st_makepoint(90.95, 24.41667), 4326)::geography),
  ('kurigram', 'Q2348751', 'কুড়িগ্রাম', 'Kurigram', 'রংপুর', 'Rangpur', st_setsrid(st_makepoint(89.66, 25.75), 4326)::geography),
  ('kushtia', 'Q956895', 'কুষ্টিয়া', 'Kushtia', 'খুলনা', 'Khulna', st_setsrid(st_makepoint(89.220030555, 23.919855555), 4326)::geography),
  ('lakshmipur', 'Q1550252', 'লক্ষ্মীপুর', 'Lakshmipur', 'চট্টগ্রাম', 'Chattogram', st_setsrid(st_makepoint(90.825, 22.95), 4326)::geography),
  ('lalmonirhat', 'Q2373734', 'লালমনিরহাট', 'Lalmonirhat', 'রংপুর', 'Rangpur', st_setsrid(st_makepoint(89.25, 26.0), 4326)::geography),
  ('madaripur', 'Q928836', 'মাদারীপুর', 'Madaripur', 'ঢাকা', 'Dhaka', st_setsrid(st_makepoint(90.1, 23.17), 4326)::geography),
  ('magura', 'Q2039085', 'মাগুরা', 'Magura', 'খুলনা', 'Khulna', st_setsrid(st_makepoint(89.4, 23.4), 4326)::geography),
  ('manikganj', 'Q2024719', 'মানিকগঞ্জ', 'Manikganj', 'ঢাকা', 'Dhaka', st_setsrid(st_makepoint(90.0, 23.86), 4326)::geography),
  ('meherpur', 'Q1474206', 'মেহেরপুর', 'Meherpur', 'খুলনা', 'Khulna', st_setsrid(st_makepoint(88.7, 23.75), 4326)::geography),
  ('moulvibazar', 'Q281435', 'মৌলভীবাজার', 'Moulvibazar', 'সিলেট', 'Sylhet', st_setsrid(st_makepoint(91.83333333, 24.5), 4326)::geography),
  ('munshiganj', 'Q1990519', 'মুন্সীগঞ্জ', 'Munshiganj', 'ঢাকা', 'Dhaka', st_setsrid(st_makepoint(90.54, 23.46), 4326)::geography),
  ('mymensingh', 'Q1429976', 'ময়মনসিংহ', 'Mymensingh', 'ময়মনসিংহ', 'Mymensingh', st_setsrid(st_makepoint(90.267777777, 24.634166666), 4326)::geography),
  ('naogaon', 'Q2094277', 'নওগাঁ', 'Naogaon', 'রাজশাহী', 'Rajshahi', st_setsrid(st_makepoint(88.75, 24.9), 4326)::geography),
  ('narail', 'Q1550260', 'নড়াইল', 'Narail', 'খুলনা', 'Khulna', st_setsrid(st_makepoint(89.5, 23.13), 4326)::geography),
  ('narayanganj', 'Q2208354', 'নারায়ণগঞ্জ', 'Narayanganj', 'ঢাকা', 'Dhaka', st_setsrid(st_makepoint(90.5, 23.6), 4326)::geography),
  ('narsingdi', 'Q2042638', 'নরসিংদী', 'Narsingdi', 'ঢাকা', 'Dhaka', st_setsrid(st_makepoint(90.73, 23.92), 4326)::geography),
  ('natore', 'Q2093361', 'নাটোর', 'Natore', 'রাজশাহী', 'Rajshahi', st_setsrid(st_makepoint(88.93, 24.41), 4326)::geography),
  ('netrokona', 'Q2344966', 'নেত্রকোণা', 'Netrokona', 'ময়মনসিংহ', 'Mymensingh', st_setsrid(st_makepoint(90.73, 24.88), 4326)::geography),
  ('nilphamari', 'Q2188627', 'নীলফামারী', 'Nilphamari', 'রংপুর', 'Rangpur', st_setsrid(st_makepoint(88.95, 25.95), 4326)::geography),
  ('noakhali', 'Q68585', 'নোয়াখালী', 'Noakhali', 'চট্টগ্রাম', 'Chattogram', st_setsrid(st_makepoint(91.16667, 22.75), 4326)::geography),
  ('pabna', 'Q1083505', 'পাবনা', 'Pabna', 'রাজশাহী', 'Rajshahi', st_setsrid(st_makepoint(88.93000001, 24.41000001), 4326)::geography),
  ('panchagarh', 'Q2367822', 'পঞ্চগড়', 'Panchagarh', 'রংপুর', 'Rangpur', st_setsrid(st_makepoint(88.5, 26.25), 4326)::geography),
  ('patuakhali', 'Q1429761', 'পটুয়াখালী', 'Patuakhali', 'বরিশাল', 'Barisal', st_setsrid(st_makepoint(90.3181, 22.3542), 4326)::geography),
  ('pirojpur', 'Q609190', 'পিরোজপুর', 'Pirojpur', 'বরিশাল', 'Barisal', st_setsrid(st_makepoint(89.97, 22.58), 4326)::geography),
  ('rajbari', 'Q2348762', 'রাজবাড়ী', 'Rajbari', 'ঢাকা', 'Dhaka', st_setsrid(st_makepoint(89.5, 23.7), 4326)::geography),
  ('rajshahi', 'Q2344697', 'রাজশাহী', 'Rajshahi', 'রাজশাহী', 'Rajshahi', st_setsrid(st_makepoint(88.5, 24.4), 4326)::geography),
  ('rangamati', 'Q2121686', 'রাঙ্গামাটি', 'Rangamati', 'চট্টগ্রাম', 'Chattogram', st_setsrid(st_makepoint(92.2, 22.633333333), 4326)::geography),
  ('rangpur', 'Q2344570', 'রংপুর', 'Rangpur', 'রংপুর', 'Rangpur', st_setsrid(st_makepoint(89.25, 25.733333333), 4326)::geography),
  ('satkhira', 'Q1233680', 'সাতক্ষীরা', 'Satkhira', 'খুলনা', 'Khulna', st_setsrid(st_makepoint(89.08, 22.35), 4326)::geography),
  ('shariatpur', 'Q253007', 'শরীয়তপুর', 'Shariatpur', 'ঢাকা', 'Dhaka', st_setsrid(st_makepoint(90.36667, 23.25), 4326)::geography),
  ('sherpur', 'Q2039314', 'শেরপুর', 'Sherpur', 'ময়মনসিংহ', 'Mymensingh', st_setsrid(st_makepoint(90.0, 25.0), 4326)::geography),
  ('sirajganj', 'Q2429432', 'সিরাজগঞ্জ', 'Sirajganj', 'রাজশাহী', 'Rajshahi', st_setsrid(st_makepoint(89.62, 24.33), 4326)::geography),
  ('sunamganj', 'Q2093388', 'সুনামগঞ্জ', 'Sunamganj', 'সিলেট', 'Sylhet', st_setsrid(st_makepoint(91.41667, 24.86667), 4326)::geography),
  ('sylhet', 'Q2093352', 'সিলেট', 'Sylhet', 'সিলেট', 'Sylhet', st_setsrid(st_makepoint(91.866666666, 24.883333333), 4326)::geography),
  ('tangail', 'Q952184', 'টাঙ্গাইল', 'Tangail', 'ঢাকা', 'Dhaka', st_setsrid(st_makepoint(89.92, 24.3), 4326)::geography),
  ('thakurgaon', 'Q2367825', 'ঠাকুরগাঁও', 'Thakurgaon', 'রংপুর', 'Rangpur', st_setsrid(st_makepoint(88.458333333, 26.034444444), 4326)::geography);

alter table public.destinations add column district_slug text references public.districts (slug);
create index destinations_district_idx on public.destinations (district_slug);

-- Until a precise district is known (Wikidata P131), use the nearest district centre.
create or replace function private.fill_district() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.district_slug is null and new.location is not null then
    select slug into new.district_slug from public.districts order by location operator(extensions.<->) new.location limit 1;
  end if;
  return new;
end $$;
create trigger destinations_fill_district before insert or update of location on public.destinations
  for each row execute function private.fill_district();

update public.destinations set district_slug = v.d from (values
  ('baliati', 'manikganj'), ('damtua', 'bandarban'), ('kuakata', 'patuakhali'), ('lawachara', 'moulvibazar'),
  ('mainot-ghat', 'dhaka'), ('nilgiri', 'bandarban'), ('panam-nagar', 'narayanganj'), ('pantumai', 'sylhet'),
  ('rajkandi', 'moulvibazar'), ('saint-martin', 'coxs-bazar'), ('sajek-valley', 'rangamati'), ('sreemangal', 'moulvibazar'),
  ('sundarbans', 'khulna'), ('tanguar-haor', 'sunamganj')
) as v(s, d) where slug = v.s;
update public.destinations d set district_slug = (select x.slug from public.districts x order by x.location operator(extensions.<->) d.location limit 1)
  where district_slug is null;

-- Card view gains the district (appended, so existing columns keep their order).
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
  cover.source_url as cover_source_url,
  d.district_slug
from destinations d
left join lateral (
  select storage_path, source_name, licence, source_url from destination_media dm
  where dm.destination_id = d.id order by dm.sort_order limit 1
) cover on true;

create table public.place_visits (
  user_id        uuid not null references public.profiles (id) on delete cascade,
  destination_id uuid not null references public.destinations (id) on delete cascade,
  visited_on     date not null default ((now() at time zone 'Asia/Dhaka')::date),
  -- true when the check-in was made within 5 km of the place
  verified       boolean not null default false,
  created_at     timestamptz not null default now(),
  primary key (user_id, destination_id)
);
alter table public.place_visits enable row level security;
create policy "visits: owner reads" on public.place_visits for select to authenticated using ((select auth.uid()) = user_id);
create policy "visits: owner deletes" on public.place_visits for delete to authenticated using ((select auth.uid()) = user_id);
-- Inserts only through check_in(), which decides `verified`.

create or replace function public.check_in(p_destination uuid, p_lat double precision default null, p_lng double precision default null)
returns public.place_visits
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  place extensions.geography;
  near boolean := false;
  row public.place_visits;
begin
  if me is null then raise exception 'not signed in' using errcode = '28000'; end if;
  select location into place from public.destinations where id = p_destination and status = 'published';
  if place is null then raise exception 'no such place' using errcode = 'P0002'; end if;
  if p_lat is not null and p_lng is not null then
    near := extensions.st_dwithin(place, extensions.st_setsrid(extensions.st_makepoint(p_lng, p_lat), 4326)::extensions.geography, 5000);
  end if;
  insert into public.place_visits (user_id, destination_id, verified) values (me, p_destination, near)
  on conflict (user_id, destination_id) do update set verified = public.place_visits.verified or excluded.verified
  returning * into row;
  return row;
end $$;
revoke all on function public.check_in(uuid, double precision, double precision) from public, anon;
grant execute on function public.check_in(uuid, double precision, double precision) to authenticated;
