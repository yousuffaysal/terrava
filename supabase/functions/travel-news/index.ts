/**
 * travel-news: recent Bangladesh news that matters to a traveller.
 *
 * GET → the relevant items from the last 5 days, newest first, most severe
 * first. When the feed is older than REFRESH_MIN it refreshes (in the
 * background when there is already something to show):
 *
 *   Bing News RSS (Bangla + English searches for clashes, closures, travel
 *   advisories, floods, landslides, blockades and the big tourist districts)
 *   plus the Prothom Alo / BBC Bangla / Daily Star feeds (risk words only)
 *   → drop what we've already read → Groq reads the headlines and returns only
 *   the travel-relevant ones with category, severity, districts and a short
 *   neutral rewrite + advice in Bangla and English → place names matched
 *   against the catalogue → stored in public.travel_news.
 *
 * Public, keyless for callers: everything here is public news. Writes use the
 * service role. The Groq key only exists here.
 */
import { createClient } from 'npm:@supabase/supabase-js@2';

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';
const MODELS = ['openai/gpt-oss-120b', 'openai/gpt-oss-20b'];
const REFRESH_MIN = 40;
const KEEP_DAYS = 5;

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=120' } });

const BN_QUERIES = [
  'পর্যটক', 'পর্যটন কেন্দ্র বন্ধ', 'ভ্রমণে নিরুৎসাহিত', 'ভ্রমণ নিষেধাজ্ঞা', 'সংঘর্ষ', 'গোলাগুলি', 'অবরোধ', 'হরতাল',
  'পাহাড় ধস', 'বন্যা', 'ঘূর্ণিঝড় সতর্কসংকেত', 'নৌযান চলাচল বন্ধ', 'সড়ক যোগাযোগ বিচ্ছিন্ন', 'ফেরি চলাচল বন্ধ',
  'সাজেক', 'বান্দরবান', 'রাঙামাটি', 'খাগড়াছড়ি', 'কক্সবাজার', 'সেন্টমার্টিন', 'সুন্দরবন', 'কুয়াকাটা', 'সিলেট পর্যটন', 'টাঙ্গুয়ার হাওর',
];
const EN_QUERIES = ['Bangladesh tourists', 'Bangladesh clash', 'Chittagong Hill Tracts', 'Bangladesh flood', 'Bangladesh landslide', "Cox's Bazar", 'Bangladesh blockade', 'Saint Martin island'];

type Raw = { id: string; url: string; title: string; source: string | null; published: string };

const decode = (s: string) =>
  s
    .replace(/<!\[CDATA\[|\]\]>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
const tag = (xml: string, name: string) => {
  const m = xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`));
  return m ? decode(m[1]) : null;
};

async function hash(s: string) {
  const b = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('').slice(0, 24);
}

const UA = { 'User-Agent': 'Mozilla/5.0 (compatible; TERRAVA travel-news)' };

async function items(xml: string, sourceOf: (item: string) => string | null, linkOf: (raw: string) => string): Promise<Raw[]> {
  const out: Raw[] = [];
  for (const item of xml.split('<item').slice(1)) {
    const rawLink = tag(item, 'link');
    let title = tag(item, 'title');
    const published = tag(item, 'pubDate');
    if (!rawLink || !title || !published || Number.isNaN(Date.parse(published))) continue;
    const url = linkOf(rawLink);
    const source = sourceOf(item);
    if (source && title.endsWith(` - ${source}`)) title = title.slice(0, -(source.length + 3));
    out.push({ id: await hash(url), url, title, source, published: new Date(published).toISOString() });
  }
  return out;
}

/** Bing News search, newest first. (Google News refuses cloud IPs.) */
async function bing(q: string): Promise<Raw[]> {
  try {
    const r = await fetch(`https://www.bing.com/news/search?q=${encodeURIComponent(q)}&format=rss&qft=${encodeURIComponent('sortbydate="1"')}`, { headers: UA, signal: AbortSignal.timeout(10_000) });
    if (!r.ok) return [];
    return await items(
      await r.text(),
      (it) => tag(it, 'News:Source'),
      (raw) => {
        try {
          return new URL(raw).searchParams.get('url') ?? raw;
        } catch {
          return raw;
        }
      },
    );
  } catch {
    return [];
  }
}

/** Whole-site feeds, kept only when a headline mentions a risk word or a tourist district. */
const FEEDS: [string, string][] = [
  ['https://www.prothomalo.com/feed/', 'প্রথম আলো'],
  ['https://feeds.bbci.co.uk/bengali/rss.xml', 'BBC বাংলা'],
  ['https://www.thedailystar.net/frontpage/rss.xml', 'The Daily Star'],
];
const RISK = /সংঘর্ষ|গোলাগুলি|হামলা|অবরোধ|হরতাল|কারফিউ|১৪৪|ধস|বন্যা|ঘূর্ণিঝড়|সতর্ক|নিষেধ|বন্ধ|পর্যটক|পর্যটন|অভিযান|সংকেত|clash|attack|blockade|hartal|curfew|landslide|flood|cyclone|tourist|closed|ban|suspend|operation/i;
async function feed(u: string, name: string): Promise<Raw[]> {
  try {
    const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(10_000) });
    if (!r.ok) return [];
    return (await items(await r.text(), () => name, (raw) => raw)).filter((x) => RISK.test(x.title));
  } catch {
    return [];
  }
}

const norm = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();

const schema = {
  type: 'object',
  additionalProperties: false,
  required: ['items'],
  properties: {
    items: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['i', 'quote', 'category', 'severity', 'districts', 'headline_bn', 'headline_en', 'summary_bn', 'summary_en', 'advice_bn', 'advice_en'],
        properties: {
          i: { type: 'integer' },
          quote: { type: 'string' },
          category: { type: 'string', enum: ['violence', 'unrest', 'disaster', 'restriction', 'transport', 'crime', 'health', 'other'] },
          severity: { type: 'string', enum: ['info', 'warn', 'alert'] },
          districts: { type: 'array', items: { type: 'string' } },
          headline_bn: { type: 'string' },
          headline_en: { type: 'string' },
          summary_bn: { type: 'string' },
          summary_en: { type: 'string' },
          advice_bn: { type: 'string' },
          advice_en: { type: 'string' },
        },
      },
    },
  },
};

type Judged = {
  i: number;
  quote: string;
  category: string;
  severity: 'info' | 'warn' | 'alert';
  districts: string[];
  headline_bn: string;
  headline_en: string;
  summary_bn: string;
  summary_en: string;
  advice_bn: string;
  advice_en: string;
};

async function judge(groqKey: string, batch: Raw[], districtList: string): Promise<Judged[]> {
  const system = `You screen Bangladeshi news headlines for TERRAVA, a travel app for Bangladesh. Return ONLY headlines that change whether, where or how someone should travel inside Bangladesh in the next days: armed clashes, violence, shootings, army/police operations in an area, ethnic or political clashes, curfews, Section 144, administration discouraging or banning visits, tourist spots closed or reopened, blockades, hartals, road/ferry/boat/train suspensions, floods, landslides, cyclone signals, rough sea warnings, crimes against tourists, disease outbreaks. Ignore everything else (politics talk, sports, business, foreign news, opinion, crime with no travel impact, charity events, ordinary road accidents unless a road is closed, opinion/analysis/history pieces about causes rather than a current event).
severity: "alert" = real danger or an official ban/discouragement right now (active clash or operation, curfew, travel discouraged, tourist spots closed, cyclone danger signal ≥4, deadly landslide); "warn" = disruption or elevated risk (blockade, hartal, protest on highways, flood, boat suspension, rough sea, signal 3); "info" = useful but not risky (reopening, new rules, permits, normal service resumed).
districts: slugs from this list only, for the place(s) the news is about; empty if nationwide or if you are not sure which district a place is in: ${districtList}
headline_*: your own short neutral headline (max 12 words), never copied word for word. summary_*: 1–2 factual sentences using only what the headline says; never invent numbers, names or details. advice_*: one short practical sentence for a traveller (e.g. postpone, check with local administration, avoid the route). Bangla must be natural standard Bangla. "i" is the headline's index and "quote" its first four words copied exactly, so we can check which headline you mean.`;
  const user = batch.map((r, i) => `${i}. ${r.title}${r.source ? ` (${r.source})` : ''}`).join('\n');
  for (const model of MODELS) {
    try {
      const call = () =>
        fetch(GROQ_URL, {
          method: 'POST',
          signal: AbortSignal.timeout(45_000),
          headers: { Authorization: `Bearer ${groqKey}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model,
            messages: [
              { role: 'system', content: system },
              { role: 'user', content: user },
            ],
            response_format: { type: 'json_schema', json_schema: { name: 'travel_news', strict: true, schema } },
            reasoning_effort: 'low',
            temperature: 0.2,
            max_completion_tokens: 6000,
          }),
        });
      let res = await call();
      if (res.status === 429) {
        const wait = Math.min(20, Number(res.headers.get('retry-after')) || 8);
        await new Promise((r) => setTimeout(r, wait * 1000));
        res = await call();
      }
      if (!res.ok) continue;
      const j = await res.json();
      const parsed = JSON.parse(j.choices?.[0]?.message?.content ?? '{}');
      return (parsed.items ?? []) as Judged[];
    } catch {
      // next model
    }
  }
  throw new Error('groq unavailable');
}

function adminClient() {
  const url = Deno.env.get('SUPABASE_URL')!;
  let key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  if (!key) {
    try {
      const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}');
      key = keys.default ?? Object.values(keys)[0] ?? '';
    } catch {
      // none
    }
  }
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

async function refresh() {
  const db = adminClient();
  const groqKey = Deno.env.get('GROQ_API_KEY');
  if (!groqKey) throw new Error('GROQ_API_KEY missing');

  // Lock: one refresh at a time (a stale lock expires after 4 minutes).
  const { data: locked } = await db
    .from('travel_news_runs')
    .update({ running_since: new Date().toISOString() })
    .eq('id', 1)
    .or(`running_since.is.null,running_since.lt.${new Date(Date.now() - 4 * 60_000).toISOString()}`)
    .select('id');
  if (!locked?.length) return;

  try {
    const lists = await Promise.all([...[...BN_QUERIES, ...EN_QUERIES].map(bing), ...FEEDS.map(([u, n]) => feed(u, n))]);
    const since = Date.now() - 4 * 86_400_000;
    const seenTitle = new Set<string>();
    const fresh: Raw[] = [];
    for (const r of lists.flat().sort((a, b) => b.published.localeCompare(a.published))) {
      const k = norm(r.title).slice(0, 60);
      if (seenTitle.has(k) || Date.parse(r.published) < since) continue;
      seenTitle.add(k);
      fresh.push(r);
    }
    const ids = fresh.map((r) => r.id);
    const known = new Set<string>();
    for (let i = 0; i < ids.length; i += 200) {
      const { data } = await db.from('travel_news').select('id').in('id', ids.slice(i, i + 200));
      for (const x of data ?? []) known.add(x.id);
    }
    const todo = fresh.filter((r) => !known.has(r.id)).slice(0, 90);
    let backlog = false;

    const { data: districts } = await db.from('districts').select('slug, name_en, name_bn');
    const dSlugs = new Set((districts ?? []).map((d) => d.slug));
    const districtList = (districts ?? []).map((d) => `${d.slug} (${d.name_bn})`).join(', ');
    const { data: places } = await db.from('destinations').select('slug, name_bn, name_en, district_slug');
    // Distinctive names and their distinctive first word ("চিম্বুক" for "চিম্বুক পাহাড়"); common words never match.
    const STOP = new Set(['জাতীয়', 'বাংলাদেশ', 'হযরত', 'শাহ', 'পাহাড়', 'মসজিদ', 'মন্দির', 'সমুদ্র', 'নদী', 'জমিদার', 'বাড়ি', 'national', 'bangladesh', 'shah', 'hazrat', 'lake', 'river', 'mosque', 'temple', 'north', 'south', 'east', 'west', 'great', 'old', 'new', 'central', 'saint', 'পার্বত্য', 'রাজধানী', 'dhaka', 'ঢাকা']);
    for (const d of districts ?? []) for (const x of [d.name_bn, d.name_en, d.slug]) if (x) STOP.add(norm(x));
    const placeNames = (places ?? []).flatMap((p) => {
      const out: { slug: string; n: string; district: string | null }[] = [];
      for (const raw of [p.name_bn, p.name_en] as (string | null)[]) {
        if (!raw) continue;
        const n = norm(raw);
        const first = n.split(' ')[0];
        for (const k of new Set([n, first])) {
          if (k.length >= 4 && !STOP.has(k) && !dSlugs.has(k)) out.push({ slug: p.slug, n: k, district: p.district_slug });
        }
      }
      return out;
    });

    // Free-tier Groq: a few paced batches per run; whatever is left waits for the next run.
    for (let i = 0; i < todo.length; i += 30) {
      const batch = todo.slice(i, i + 30);
      if (i) await new Promise((r) => setTimeout(r, 9000));
      let judged: Judged[];
      try {
        judged = await judge(groqKey, batch, districtList);
      } catch {
        backlog = true;
        break;
      }
      // Trust the quote over the index: models miscount long lists.
      const byIdx = new Map<number, Judged>();
      for (const j of judged) {
        const q = norm(j.quote).slice(0, 18);
        if (!q) continue;
        const at = batch[j.i] && norm(batch[j.i].title).startsWith(q) ? j.i : batch.findIndex((r) => norm(r.title).startsWith(q));
        if (at >= 0 && !byIdx.has(at)) byIdx.set(at, j);
      }
      const rows = batch.map((r, k) => {
        const j = byIdx.get(k);
        if (!j)
          return {
            ...{ id: r.id, url: r.url, source: r.source, title: r.title, published_at: r.published, relevant: false, category: 'other', severity: 'info' },
            ...{ district_slugs: [], place_slugs: [], headline_bn: null, headline_en: null, summary_bn: null, summary_en: null, advice_bn: null, advice_en: null },
          };
        const words = new Set(norm(r.title).split(' '));
        const t = ` ${norm(r.title)} `;
        // A place counts when its name is in the headline and (if the AI named districts) it lies in one of them.
        const hits = placeNames.filter((p) => (p.n.includes(' ') ? t.includes(` ${p.n} `) : words.has(p.n) || [...words].some((w) => w.startsWith(p.n) && w.length - p.n.length <= 3)) && (!j.districts.length || (p.district && j.districts.includes(p.district))));
        const ds = [...new Set([...j.districts.filter((d) => dSlugs.has(d)), ...hits.map((h) => h.district).filter((d): d is string => !!d)])];
        return {
          id: r.id,
          url: r.url,
          source: r.source,
          title: r.title,
          published_at: r.published,
          relevant: true,
          category: j.category,
          severity: j.severity,
          district_slugs: ds,
          place_slugs: [...new Set(hits.map((h) => h.slug))],
          headline_bn: j.headline_bn.slice(0, 160),
          headline_en: j.headline_en.slice(0, 160),
          summary_bn: j.summary_bn.slice(0, 400),
          summary_en: j.summary_en.slice(0, 400),
          advice_bn: j.advice_bn.slice(0, 200),
          advice_en: j.advice_en.slice(0, 200),
        };
      });
      const { error } = await db.from('travel_news').upsert(rows, { onConflict: 'id', ignoreDuplicates: true });
      if (error) throw new Error(error.message);
    }
    await db.from('travel_news').delete().lt('published_at', new Date(Date.now() - 14 * 86_400_000).toISOString());
    // With a backlog, count this run as older so the next caller continues in a few minutes.
    const ranAt = backlog ? Date.now() - (REFRESH_MIN - 4) * 60_000 : Date.now();
    await db.from('travel_news_runs').update({ ran_at: new Date(ranAt).toISOString(), running_since: null, last_error: backlog ? 'backlog' : null }).eq('id', 1);
  } catch (e) {
    await db.from('travel_news_runs').update({ running_since: null, last_error: String((e as Error).message).slice(0, 300) }).eq('id', 1);
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const db = adminClient();
  const { data: run } = await db.from('travel_news_runs').select('ran_at').eq('id', 1).maybeSingle();
  const stale = !run?.ran_at || Date.now() - Date.parse(run.ran_at) > REFRESH_MIN * 60_000;

  const read = () =>
    db
      .from('travel_news')
      .select('id, url, source, published_at, category, severity, district_slugs, place_slugs, headline_bn, headline_en, summary_bn, summary_en, advice_bn, advice_en')
      .eq('relevant', true)
      .gte('published_at', new Date(Date.now() - KEEP_DAYS * 86_400_000).toISOString())
      .order('published_at', { ascending: false })
      .limit(80);

  let { data: items } = await read();
  if (stale) {
    if (!items?.length || new URL(req.url).searchParams.has('wait')) {
      await refresh();
      ({ data: items } = await read());
    } else {
      // @ts-ignore EdgeRuntime exists on Supabase
      EdgeRuntime.waitUntil(refresh());
    }
  }
  return json(200, { items: items ?? [], refreshedAt: run?.ran_at ?? null });
});
