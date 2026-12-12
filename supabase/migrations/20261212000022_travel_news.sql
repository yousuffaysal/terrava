-- Travel-safety news (S-news): recent Bangladesh headlines that matter to a
-- traveller (clashes, closures, travel advisories, floods, landslides,
-- blockades), read by an AI and tied to districts and places. Filled only by
-- the travel-news Edge Function (service role); everyone may read.
-- Headlines and summaries are our own short rewrites; the article link and
-- outlet name are kept so the app always credits and links the source.

create table if not exists public.travel_news (
  id text primary key,                       -- hash of the article link
  url text not null,
  source text,
  title text not null,                       -- the outlet's headline, as published
  published_at timestamptz not null,
  relevant boolean not null default false,   -- false = read and judged not travel-related
  category text not null default 'other'
    check (category in ('violence', 'unrest', 'disaster', 'restriction', 'transport', 'crime', 'health', 'other')),
  severity text not null default 'info' check (severity in ('info', 'warn', 'alert')),
  district_slugs text[] not null default '{}',
  place_slugs text[] not null default '{}',
  headline_bn text,
  headline_en text,
  summary_bn text,
  summary_en text,
  advice_bn text,
  advice_en text,
  created_at timestamptz not null default now()
);

create index if not exists travel_news_recent_idx on public.travel_news (published_at desc) where relevant;

alter table public.travel_news enable row level security;
create policy "travel_news: anyone reads relevant" on public.travel_news
  for select to anon, authenticated using (relevant);

-- One row: when the feed was last refreshed, and a short lock so two callers
-- don't both refresh it.
create table if not exists public.travel_news_runs (
  id smallint primary key default 1 check (id = 1),
  ran_at timestamptz,
  running_since timestamptz,
  last_error text
);
insert into public.travel_news_runs (id) values (1) on conflict do nothing;
alter table public.travel_news_runs enable row level security;
