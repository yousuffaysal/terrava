/**
 * TERRAVA place import: Wikidata → destinations, Wikipedia → descriptions,
 * Wikimedia Commons → photos (with author + licence). Idempotent: re-running
 * skips places already imported (source_metadata.wikidata) and photos already stored.
 *
 *   node supabase/import/places.mjs            (dry run: prints what would change)
 *   node supabase/import/places.mjs --apply
 *
 * Needs SUPABASE_ACCESS_TOKEN in .env.supabase and EXPO_PUBLIC_SUPABASE_URL in apps/mobile/.env.
 */
import { readFileSync } from 'node:fs';

const root = new URL('../../', import.meta.url).pathname;
const APPLY = process.argv.includes('--apply');
const UA = { 'User-Agent': 'TERRAVA-place-import/1.0 (Bangladesh travel app)' };
const load = (f) => Object.fromEntries(readFileSync(f, 'utf8').split('\n').filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const env = { ...load(`${root}apps/mobile/.env`), ...load(`${root}.env.supabase`) };
const url = env.EXPO_PUBLIC_SUPABASE_URL;
const ref = new URL(url).hostname.split('.')[0];
const keys = await (await fetch(`https://api.supabase.com/v1/projects/${ref}/api-keys?reveal=true`, { headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}` } })).json();
const secret = keys.find((k) => k.type === 'secret')?.api_key ?? keys.find((k) => k.name === 'service_role')?.api_key;
const svc = { apikey: secret, Authorization: `Bearer ${secret}` };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Management-API SQL is rate limited: few calls, paced, retried. Per-row writes go through REST.
let lastSql = 0;
async function sql(query) {
  for (let i = 0; i < 8; i++) {
    const wait = lastSql + 1200 - Date.now();
    if (wait > 0) await sleep(wait);
    lastSql = Date.now();
    try {
      return await sqlOnce(query);
    } catch (e) {
      if (!String(e.message).includes('Too Many')) throw e;
      await sleep(15000);
    }
  }
  throw new Error('sql: still throttled');
}
async function rest(path, method, body, prefer = 'return=representation') {
  const r = await fetch(`${url}/rest/v1/${path}`, { method, headers: { ...svc, 'Content-Type': 'application/json', Prefer: prefer }, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text();
  if (!r.ok) throw new Error(`${method} ${path.split('?')[0]} ${r.status}: ${t.slice(0, 300)}`);
  return t ? JSON.parse(t) : null;
}
async function sqlOnce(query) {
  const r = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, { method: 'POST', headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ query }) });
  const j = await r.json();
  if (!r.ok) throw new Error(JSON.stringify(j).slice(0, 400));
  return j;
}
const lit = (v) => (v == null ? 'null' : `'${String(v).replace(/'/g, "''")}'`);

// ── 1. Wikidata ───────────────────────────────────────────────
const CLASSES = {
  Q570116: 'attraction', Q40080: 'beach', Q34038: 'waterfall', Q23442: 'island', Q46169: 'park', Q473972: 'protected',
  Q839954: 'archaeology', Q16560: 'palace', Q57821: 'fort', Q1785071: 'fort', Q23397: 'lake', Q54050: 'hill', Q8502: 'mountain',
  Q33506: 'museum', Q32815: 'mosque', Q842402: 'temple', Q44613: 'monastery', Q170321: 'wetland', Q4421: 'forest',
  Q1107656: 'garden', Q22698: 'park', Q12280: 'bridge', Q4989906: 'monument', Q3947: 'house', Q35509: 'cave', Q185113: 'cape',
};
const sparql = `SELECT ?item ?cls ?enLabel ?bnLabel ?coord ?image ?article ?bnArticle ?adminEn ?adminBn ?links WHERE {
  VALUES ?cls { ${Object.keys(CLASSES).map((q) => `wd:${q}`).join(' ')} }
  ?item wdt:P31/wdt:P279? ?cls; wdt:P17 wd:Q902; wdt:P625 ?coord; wdt:P18 ?image; wikibase:sitelinks ?links.
  ?article schema:about ?item; schema:isPartOf <https://en.wikipedia.org/>.
  OPTIONAL { ?bnArticle schema:about ?item; schema:isPartOf <https://bn.wikipedia.org/>. }
  ?item rdfs:label ?enLabel FILTER(lang(?enLabel)='en')
  ?item rdfs:label ?bnLabel FILTER(lang(?bnLabel)='bn')
  OPTIONAL { ?item wdt:P131 ?admin. ?admin rdfs:label ?adminEn FILTER(lang(?adminEn)='en'). OPTIONAL { ?admin rdfs:label ?adminBn FILTER(lang(?adminBn)='bn') } }
}`;
const wd = await fetch('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(sparql), { headers: { ...UA, Accept: 'application/sparql-results+json' } });
if (!wd.ok) throw new Error(`wikidata ${wd.status}`);
const items = new Map();
for (const b of (await wd.json()).results.bindings) {
  const id = b.item.value.split('/').pop();
  const [lng, lat] = b.coord.value.replace(/Point\(|\)/g, '').split(' ').map(Number);
  const cur = items.get(id) ?? { id, kinds: new Set(), en: b.enLabel.value, bn: b.bnLabel.value, lat, lng, image: decodeURIComponent(b.image.value.split('/').pop()).replace(/_/g, ' '), article: b.article.value, bnArticle: b.bnArticle?.value, adminEn: b.adminEn?.value, adminBn: b.adminBn?.value, links: Number(b.links.value) };
  cur.kinds.add(CLASSES[b.cls.value.split('/').pop()]);
  items.set(id, cur);
}
const SKIP = /bhaban|ganabhaban|parliament|cantonment|secretariat|high court|supreme court|office|university|college|school|hospital|stadium|airport|station|jail|prison|graveyard|cemetery$|\bunion$|upazila|district/i;
const all = [...items.values()]
  .map((x) => ({ ...x, kinds: [...x.kinds] }))
  .filter((x) => x.lat > 20.3 && x.lat < 26.8 && x.lng > 88 && x.lng < 92.8)
  .filter((x) => !SKIP.test(x.en))
  .filter((x) => !(x.kinds.length === 1 && x.kinds[0] === 'mosque' && x.links < 6))
  .filter((x) => !(x.kinds.length === 1 && ['house', 'bridge', 'monument'].includes(x.kinds[0]) && x.links < 5));
console.log('wikidata candidates', items.size, '→ kept', all.length);

// ── 2. What is already in the database ────────────────────────
const existing = await sql(`select id, slug, name_en, name_bn, st_y(location::geometry) lat, st_x(location::geometry) lng, source_metadata->>'wikidata' wikidata,
  exists(select 1 from destination_media m where m.destination_id = d.id) has_media from destinations d`);
const haveWd = new Set(existing.map((e) => e.wikidata).filter(Boolean));
const slugs = new Set(existing.map((e) => e.slug));
const km = (a, b) => {
  const r = Math.PI / 180;
  const s = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(s));
};
const norm = (s) => s.toLowerCase().replace(/['’]s\b/g, '').replace(/['’.]/g, '').replace(/\bst\b/g, 'saint').replace(/\b(the|national|park|island|valley|forest|falls?|zamindar|palace|haor)\b/g, '').trim();
// A hand-made place matches an import if it is close and shares its first name word.
const matchOf = (x) => existing.find((e) => !e.wikidata && km(e, x) < 40 && norm(e.name_en).split(/\s+/)[0] && norm(x.en).includes(norm(e.name_en).split(/\s+/)[0]));

// ── 3. Wikipedia extracts ─────────────────────────────────────
const titleOf = (articleUrl) => decodeURIComponent(new URL(articleUrl).pathname.split('/wiki/')[1]).replace(/_/g, ' ');

async function getJson(u, tries = 5) {
  for (let i = 0; i < tries; i++) {
    const r = await fetch(u, { headers: UA });
    if (r.status === 429 || r.status >= 500) { await sleep(4000 * (i + 1)); continue; }
    if (!r.ok) return null;
    return r.json();
  }
  return null;
}

/** Intro extracts for many articles at once (Action API, 20 per request): article URL → text. */
async function extracts(urls) {
  const out = new Map();
  const byHost = new Map();
  for (const u of urls.filter(Boolean)) {
    const h = new URL(u).host;
    byHost.set(h, [...(byHost.get(h) ?? []), u]);
  }
  for (const [host, list] of byHost) {
    for (let i = 0; i < list.length; i += 20) {
      const batch = list.slice(i, i + 20);
      const q = new URLSearchParams({ action: 'query', format: 'json', prop: 'extracts', exintro: '1', explaintext: '1', exlimit: '20', redirects: '1', titles: batch.map(titleOf).join('|') });
      const j = await getJson(`https://${host}/w/api.php?${q}`);
      if (!j) continue;
      const alias = new Map();
      for (const n of [...(j.query?.normalized ?? []), ...(j.query?.redirects ?? [])]) alias.set(n.from, n.to);
      const resolve = (t) => { let x = t; for (let k = 0; k < 3 && alias.has(x); k++) x = alias.get(x); return x; };
      const pages = new Map(Object.values(j.query?.pages ?? {}).map((pg) => [pg.title, pg.extract]));
      for (const u of batch) {
        const text = pages.get(resolve(titleOf(u)));
        if (text) out.set(u, text);
      }
      await sleep(400);
    }
  }
  return out;
}
const clip = (text, max) => {
  if (!text) return null;
  const t = text.replace(/\s+/g, ' ').replace(/\s*\([^)]*\)/g, '').trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('। '));
  return end > max * 0.4 ? cut.slice(0, end + 1) : cut.replace(/\s+\S*$/, '') + '…';
};

// ── 4. Commons photo metadata (batched) ───────────────────────
async function photoInfo(files) {
  const out = new Map();
  for (let i = 0; i < files.length; i += 40) {
    const batch = files.slice(i, i + 40);
    const q = new URLSearchParams({ action: 'query', format: 'json', prop: 'imageinfo', iiprop: 'url|extmetadata|mime', iiurlwidth: '1100', titles: batch.map((f) => `File:${f}`).join('|') });
    const j = (await getJson(`https://commons.wikimedia.org/w/api.php?${q}`)) ?? {};
    const norm2 = new Map((j.query?.normalized ?? []).map((n) => [n.to, n.from]));
    for (const p of Object.values(j.query?.pages ?? {})) {
      const ii = p.imageinfo?.[0];
      if (!ii) continue;
      const m = ii.extmetadata ?? {};
      const strip = (v) => (v ? String(v).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim() : null);
      const key = (norm2.get(p.title) ?? p.title).replace(/^File:/, '');
      out.set(key, { thumb: ii.thumburl ?? ii.url, page: ii.descriptionurl, licence: strip(m.LicenseShortName?.value), author: strip(m.Artist?.value)?.slice(0, 120), mime: ii.mime });
    }
  }
  return out;
}

// ── 5. Plan ───────────────────────────────────────────────────
const CAT = { beach: 'sea', cape: 'sea', island: 'islands', waterfall: 'nature', lake: 'nature', wetland: 'nature', forest: 'nature', protected: 'nature', park: 'nature', garden: 'nature', cave: 'nature', hill: 'hills', mountain: 'hills', archaeology: 'history', palace: 'history', fort: 'history', mosque: 'history', temple: 'history', monastery: 'history', museum: 'history', monument: 'history', house: 'history', bridge: 'history', attraction: 'nature' };
const months = (k) =>
  k.includes('waterfall') ? [6, 7, 8, 9, 10] : k.includes('wetland') ? [7, 8, 9, 10, 11] : k.some((x) => ['beach', 'island', 'cape'].includes(x)) ? [11, 12, 1, 2, 3] : k.some((x) => ['hill', 'mountain'].includes(x)) ? [10, 11, 12, 1, 2] : [10, 11, 12, 1, 2, 3];
const slugify = (s) => s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);

const toImport = [];
const photoFor = []; // { destId|null, slug, file }
for (const x of all) {
  if (haveWd.has(x.id)) continue;
  const m = matchOf(x);
  if (m) {
    if (!m.has_media && !photoFor.some((p) => p.destId === m.id)) photoFor.push({ destId: m.id, slug: m.slug, file: x.image, wikidata: x.id });
    continue;
  }
  let slug = slugify(x.en);
  if (!slug) continue;
  while (slugs.has(slug)) slug = `${slug}-${x.id.toLowerCase()}`;
  slugs.add(slug);
  toImport.push({ ...x, slug });
  photoFor.push({ destId: null, slug, file: x.image, wikidata: x.id });
}
console.log('new places', toImport.length, '· photos to fetch', photoFor.length, '· existing places matched', photoFor.filter((p) => p.destId).length);
if (!APPLY) {
  console.log(toImport.slice(0, 25).map((x) => `${x.slug}  ${x.bn} / ${x.en}  [${x.kinds}]`).join('\n'));
  console.log('matched existing:', photoFor.filter((p) => p.destId).map((p) => p.slug).join(', '));
  process.exit(0);
}

// ── 6. Apply ──────────────────────────────────────────────────
await sql(`insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('destinations', 'destinations', true, 3145728, array['image/jpeg','image/png','image/webp'])
  on conflict (id) do update set public = true`);
const cats = Object.fromEntries((await sql('select id, slug from destination_categories')).map((c) => [c.slug, c.id]));

// Descriptions for new places and for earlier imports that got none.
const missing = await sql(`select id, source_metadata->>'wikidata' wd from destinations where source_metadata ? 'wikidata' and (short_description_bn = name_bn or short_description_en = name_en)`);
const byWd = new Map(all.map((x) => [x.id, x]));
const needText = [...toImport, ...missing.map((m) => byWd.get(m.wd)).filter(Boolean)];
const text = await extracts(needText.flatMap((x) => [x.article, x.bnArticle]));
console.log('extracts', text.size, 'for', needText.length, 'places');
const descOf = (x) => ({ en: clip(text.get(x.article), 320) ?? x.en, bn: clip(text.get(x.bnArticle), 320) ?? x.bn });

let fixed = 0;
for (const m of missing) {
  const x = byWd.get(m.wd);
  if (!x) continue;
  const d = descOf(x);
  await rest(`destinations?id=eq.${m.id}`, 'PATCH', { short_description_bn: d.bn, short_description_en: d.en, condition_label_bn: 'কোনো সতর্কতা জানানো হয়নি', condition_label_en: 'No alerts reported' }, 'return=minimal');
  fixed++;
}
console.log('descriptions backfilled', fixed);

let done = 0;
for (const x of toImport) {
  const d = descOf(x);
  const descEn = d.en;
  const descBn = d.bn;
  const kinds = x.kinds;
  const hidden = x.links <= 6 && kinds.some((k) => CAT[k] === 'nature' || CAT[k] === 'hills');
  const meta = { wikidata: x.id, wikipedia_en: x.article, wikipedia_bn: x.bnArticle ?? null, kinds, imported_at: new Date().toISOString(), source: 'Wikidata · Wikipedia (CC BY-SA)' };
  const [row] = await rest('destinations?on_conflict=slug', 'POST', {
    slug: x.slug, name_bn: x.bn, name_en: x.en, region_bn: x.adminBn ?? null, region_en: x.adminEn ?? null,
    short_description_bn: descBn, short_description_en: descEn, location: `SRID=4326;POINT(${x.lng} ${x.lat})`,
    best_months: months(kinds), hidden_gem: hidden, condition_level: 'normal',
    condition_label_bn: 'কোনো সতর্কতা জানানো হয়নি', condition_label_en: 'No alerts reported', condition_source: null,
    status: 'published', source_metadata: meta,
  }, 'return=representation,resolution=ignore-duplicates');
  if (row) {
    const catIds = [...new Set(kinds.map((k) => cats[CAT[k]]).filter(Boolean))];
    if (catIds.length) await rest('destination_category_map', 'POST', catIds.map((c) => ({ destination_id: row.id, category_id: c })), 'return=minimal,resolution=ignore-duplicates');
    const p = photoFor.find((q) => q.slug === x.slug);
    if (p) p.destId = row.id;
  }
  if (++done % 25 === 0) console.log('places', done, '/', toImport.length);
}

// Precise district from Wikidata (P131 chain), replacing the nearest-centre guess.
const placed = await rest(`destinations?select=id,district_slug,source_metadata->>wikidata&source_metadata->>wikidata=not.is.null`, 'GET');
const districtByWd = new Map((await rest('districts?select=slug,wikidata', 'GET')).map((d) => [d.wikidata, d.slug]));
let moved = 0;
for (let i = 0; i < placed.length; i += 80) {
  const batch = placed.slice(i, i + 80);
  const q = `SELECT ?item ?d WHERE { VALUES ?item { ${batch.map((b) => `wd:${b.wikidata}`).join(' ')} } ?item wdt:P131+ ?d. ?d wdt:P31 wd:Q152732. }`;
  const j = await getJson('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(q));
  for (const b of j?.results?.bindings ?? []) {
    const wdId = b.item.value.split('/').pop();
    const slug = districtByWd.get(b.d.value.split('/').pop());
    const row = batch.find((x) => x.wikidata === wdId);
    if (slug && row && row.district_slug !== slug) {
      await rest(`destinations?id=eq.${row.id}`, 'PATCH', { district_slug: slug }, 'return=minimal');
      row.district_slug = slug;
      moved++;
    }
  }
}
console.log('districts corrected', moved);

// An import that duplicates a hand-made place (same name) goes; the hand-made one keeps its photo slot.
const dupes = await sql(`select i.id, i.source_metadata->>'wikidata' wd, h.id hand_id from destinations i
  join destinations h on h.id <> i.id and not (h.source_metadata ? 'wikidata') and (lower(h.name_en) = lower(i.name_en) or h.name_bn = i.name_bn)
  where i.source_metadata ? 'wikidata'`);
for (const d of dupes) {
  const x = byWd.get(d.wd);
  if (x && !photoFor.some((p) => p.destId === d.hand_id)) photoFor.push({ destId: d.hand_id, slug: null, file: x.image });
  await rest(`destinations?id=eq.${d.id}`, 'DELETE', undefined, 'return=minimal');
}
console.log('duplicates removed', dupes.length);

// Every imported place still without a photo.
const bare = await sql(`select id, slug, name_bn, name_en, source_metadata->>'wikidata' wd from destinations d where not exists (select 1 from destination_media m where m.destination_id = d.id)`);
for (const b of bare) {
  const x = b.wd ? byWd.get(b.wd) : null;
  const p = photoFor.find((q) => q.destId === b.id || (q.slug && q.slug === b.slug));
  if (p) { p.destId = b.id; p.slug = b.slug; }
  else if (x) photoFor.push({ destId: b.id, slug: b.slug, file: x.image });
}
for (const p of photoFor) if (!p.slug) p.slug = bare.find((b) => b.id === p.destId)?.slug;
const todo = photoFor.filter((p) => p.destId && p.slug && bare.some((b) => b.id === p.destId));
console.log('photos to fetch', todo.length);

const info = await photoInfo([...new Set(todo.map((p) => p.file))]);
let ok = 0;
for (const p of todo) {
  const meta = info.get(p.file);
  if (!meta?.thumb) { console.log('no photo info', p.slug); continue; }
  let img;
  for (let i = 0; i < 5; i++) {
    img = await fetch(meta.thumb, { headers: UA });
    if (img.status !== 429 && img.status < 500) break;
    await sleep(5000 * (i + 1));
  }
  if (!img.ok) { console.log('photo failed', p.slug, img.status); continue; }
  const type = img.headers.get('content-type') ?? 'image/jpeg';
  const ext = type.includes('png') ? 'png' : type.includes('webp') ? 'webp' : 'jpg';
  const path = `${p.slug}/cover.${ext}`;
  const up = await fetch(`${url}/storage/v1/object/destinations/${path}`, { method: 'POST', headers: { ...svc, 'Content-Type': type, 'x-upsert': 'true' }, body: Buffer.from(await img.arrayBuffer()) });
  if (!up.ok) { console.log('upload failed', p.slug, up.status, (await up.text()).slice(0, 120)); continue; }
  const b = bare.find((q) => q.id === p.destId);
  await rest('destination_media', 'POST', {
    destination_id: p.destId, storage_path: path, alt_text_bn: b?.name_bn ?? null, alt_text_en: b?.name_en ?? null, sort_order: 0,
    source_name: meta.author ? `${meta.author} · Wikimedia Commons` : 'Wikimedia Commons', source_url: meta.page, licence: meta.licence,
  }, 'return=minimal');
  if (++ok % 25 === 0) console.log('photos', ok);
  await sleep(700);
}
console.log('imported places', done, '· photos stored', ok);
