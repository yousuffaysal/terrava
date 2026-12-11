#!/usr/bin/env node
/**
 * Edge Function secrets and deploys through the Supabase Management API
 * (no Supabase CLI login needed).
 *
 *   node supabase/functions.mjs secrets              # push server secrets from .env.supabase
 *   node supabase/functions.mjs deploy ai-trip-plan  # deploy supabase/functions/<name>/
 *   node supabase/functions.mjs list                 # deployed functions and secret names
 *
 * Secrets pushed: GROQ_API_KEY, ORS_API_KEY (from .env.supabase) and TERRAVA_PUBLISHABLE_KEY
 * (the app's publishable key, which functions use to act as the calling user).
 * Values are never printed.
 */
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

function loadEnv(file) {
  if (!existsSync(file)) return {};
  return Object.fromEntries(
    readFileSync(file, 'utf8')
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('#') && l.includes('='))
      .map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]),
  );
}

const env = { ...loadEnv(join(root, 'apps/mobile/.env')), ...loadEnv(join(root, '.env.supabase')), ...process.env };
const token = env.SUPABASE_ACCESS_TOKEN;
const ref = env.SUPABASE_PROJECT_REF ?? new URL(env.EXPO_PUBLIC_SUPABASE_URL ?? 'https://x').hostname.split('.')[0];
if (!token) throw new Error('SUPABASE_ACCESS_TOKEN missing (put it in .env.supabase)');
const api = `https://api.supabase.com/v1/projects/${ref}`;
const headers = { Authorization: `Bearer ${token}` };

async function call(path, init = {}) {
  const res = await fetch(api + path, { ...init, headers: { ...headers, ...(init.headers ?? {}) } });
  const text = await res.text();
  if (!res.ok) throw new Error(`${init.method ?? 'GET'} ${path} → ${res.status}: ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : null;
}

const [cmd, name] = process.argv.slice(2);

if (cmd === 'secrets') {
  const wanted = {
    GROQ_API_KEY: env.GROQ_API_KEY,
    ORS_API_KEY: env.ORS_API_KEY,
    TERRAVA_PUBLISHABLE_KEY: env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
  };
  const secrets = Object.entries(wanted)
    .filter(([, v]) => v)
    .map(([k, v]) => ({ name: k, value: v }));
  const missing = Object.keys(wanted).filter((k) => !wanted[k]);
  await call('/secrets', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(secrets) });
  console.log(`secrets set: ${secrets.map((s) => s.name).join(', ')}`);
  if (missing.length) console.log(`not set (missing locally): ${missing.join(', ')}`);
} else if (cmd === 'deploy') {
  if (!name || !/^[a-z0-9-]+$/.test(name)) throw new Error('usage: deploy <function-name>');
  const dir = join(root, 'supabase/functions', name);
  if (!existsSync(join(dir, 'index.ts'))) throw new Error(`${dir}/index.ts not found`);
  const files = [];
  const walk = (d) => {
    for (const f of readdirSync(d)) {
      const p = join(d, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.(ts|js|json)$/.test(f)) files.push(p);
    }
  };
  walk(dir);
  const form = new FormData();
  // verify_jwt is off because the project uses the new publishable keys; the
  // function verifies the caller's session itself.
  form.append('metadata', JSON.stringify({ name, entrypoint_path: 'index.ts', verify_jwt: false }));
  for (const p of files) form.append('file', new Blob([readFileSync(p)]), relative(dir, p));
  const out = await call(`/functions/deploy?slug=${name}`, { method: 'POST', body: form });
  console.log(`deployed ${out.slug} v${out.version} (${out.status})`);
} else if (cmd === 'list') {
  const fns = await call('/functions');
  for (const f of fns) console.log(`function ${f.slug} v${f.version} ${f.status}`);
  const secrets = await call('/secrets');
  console.log(`secret names: ${secrets.map((s) => s.name).join(', ')}`);
} else {
  console.log('usage: node supabase/functions.mjs secrets | deploy <name> | list');
}
