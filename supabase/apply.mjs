#!/usr/bin/env node
/**
 * Apply pending SQL migrations (and optionally seed.sql) to the hosted
 * Supabase project through the Management API. Records applied versions in
 * supabase_migrations.schema_migrations, the same table the Supabase CLI uses.
 *
 *   node supabase/apply.mjs            # pending migrations
 *   node supabase/apply.mjs --seed     # pending migrations, then seed.sql
 *   node supabase/apply.mjs --status   # list applied / pending
 *   node supabase/apply.mjs --test     # run supabase/tests/*.sql (they roll back)
 *
 * Needs SUPABASE_ACCESS_TOKEN (from .env.supabase) and the project URL in
 * apps/mobile/.env. Never prints the token.
 */
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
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
if (!ref || ref === 'x') throw new Error('Project ref missing (EXPO_PUBLIC_SUPABASE_URL in apps/mobile/.env)');

async function sql(query) {
  const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query }),
  });
  const body = await res.text();
  if (!res.ok) throw new Error(`SQL failed (${res.status}): ${body.slice(0, 1500)}`);
  return body ? JSON.parse(body) : [];
}

const lit = (s) => `'${s.replaceAll("'", "''")}'`;

await sql(`
  create schema if not exists supabase_migrations;
  create table if not exists supabase_migrations.schema_migrations (
    version text primary key, statements text[], name text
  );`);

const applied = new Set((await sql('select version from supabase_migrations.schema_migrations')).map((r) => r.version));
const dir = join(root, 'supabase/migrations');
const files = readdirSync(dir).filter((f) => /^\d+_.+\.sql$/.test(f)).sort();
const args = new Set(process.argv.slice(2));

if (args.has('--test')) {
  const tdir = join(root, 'supabase/tests');
  for (const f of readdirSync(tdir).filter((f) => f.endsWith('.sql')).sort()) {
    process.stdout.write(`test ${f} … `);
    // The API returns the result of the last statement; tests end with SELECT then ROLLBACK,
    // so success is "no exception". Failures raise 'FAIL …'.
    await sql(readFileSync(join(tdir, f), 'utf8'));
    console.log('passed');
  }
  process.exit(0);
}

if (args.has('--status')) {
  for (const f of files) console.log(`${applied.has(f.split('_')[0]) ? 'applied ' : 'PENDING '} ${f}`);
  process.exit(0);
}

for (const f of files) {
  const version = f.split('_')[0];
  if (applied.has(version)) continue;
  const name = f.slice(version.length + 1, -4);
  const body = readFileSync(join(dir, f), 'utf8');
  process.stdout.write(`applying ${f} … `);
  // One request = one transaction: the migration and its bookkeeping row succeed or fail together.
  try {
    await sql(`begin;\n${body}\ninsert into supabase_migrations.schema_migrations (version, name) values (${lit(version)}, ${lit(name)});\ncommit;`);
  } catch (err) {
    // The API gateway can retry a slow request after the first attempt already committed.
    // If the bookkeeping row exists, the migration is in: treat it as applied.
    const rows = await sql(`select 1 from supabase_migrations.schema_migrations where version = ${lit(version)}`);
    if (rows.length === 0) throw err;
    console.log('ok (confirmed after a retried request)');
    continue;
  }
  console.log('ok');
}

if (args.has('--seed')) {
  process.stdout.write('seeding … ');
  await sql(`begin;\n${readFileSync(join(root, 'supabase/seed.sql'), 'utf8')}\ncommit;`);
  console.log('ok');
}
console.log('done');
