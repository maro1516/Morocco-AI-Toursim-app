#!/usr/bin/env node
// MSJ-295: apply supabase/migrations/*.sql (in file order) and the Morocco seed to a Supabase project,
// using ONE secret: a Supabase personal access token (Management API). No database password, no pooler host.
//
//   SUPABASE_ACCESS_TOKEN=... node scripts/db-migrate.mjs --project <ref> [--seed] [--dry-run]
//
// Applied files are recorded in supabase_migrations.schema_migrations (version = the file's 14-digit prefix),
// the same table the Supabase CLI uses, so a file is never applied twice. Each file runs in one request,
// so a new enum value (own file) is committed before the next file uses it.
// Refuses the production project: production migrations stay an owner-approved step (ADR-013).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const PROD_REF = 'bdketbmewlhnjbdzlkhb';
const args = process.argv.slice(2);
const arg = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const ref = arg('--project');
const seed = args.includes('--seed');
const dry = args.includes('--dry-run');
const token = process.env.SUPABASE_ACCESS_TOKEN;
const root = new URL('..', import.meta.url).pathname;

function fail(msg) { console.error(`::error::${msg}`); process.exit(1); }
if (!ref || !/^[a-z]{20}$/.test(ref)) fail('--project <20-letter project ref> is required');
if (ref === PROD_REF) fail('refusing to migrate production from CI: production migrations are applied with owner approval');
if (!token && !dry) fail('SUPABASE_ACCESS_TOKEN is missing (GitHub > Settings > Secrets and variables > Actions)');

async function query(sql) {
  const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: sql }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${text.slice(0, 600)}`);
  return text ? JSON.parse(text) : [];
}

const dir = join(root, 'supabase', 'migrations');
const files = readdirSync(dir).filter((f) => /^\d{14}_[a-z0-9_]+\.sql$/.test(f)).sort();
const versions = files.map((f) => f.slice(0, 14));
const dupes = versions.filter((v, i) => versions.indexOf(v) !== i);
if (dupes.length) fail(`duplicate migration prefixes: ${[...new Set(dupes)].join(', ')}`);

if (dry) {
  console.log(`dry run: ${files.length} migration files, prefixes unique${seed ? ', seed included' : ''}`);
  process.exit(0);
}

await query(`create schema if not exists supabase_migrations;
create table if not exists supabase_migrations.schema_migrations (version text primary key, statements text[], name text);`);
const applied = new Set((await query('select version from supabase_migrations.schema_migrations')).map((r) => r.version));

let count = 0;
for (const f of files) {
  const version = f.slice(0, 14);
  if (applied.has(version)) continue;
  const name = f.slice(15, -4);
  const sql = readFileSync(join(dir, f), 'utf8');
  process.stdout.write(`apply ${f} ... `);
  try {
    await query(sql);
    await query(`insert into supabase_migrations.schema_migrations (version, name) values ('${version}', '${name}') on conflict do nothing`);
    count++;
    console.log('ok');
  } catch (e) {
    console.log('FAILED');
    fail(`${f}: ${e.message}`);
  }
}
console.log(`${count} migration(s) applied, ${files.length - count} already there`);

if (seed) {
  // The seed upserts cities and places and inserts stalls only when missing, so it is safe to rerun.
  await query(readFileSync(join(root, 'supabase', 'seed', 'morocco_seed.sql'), 'utf8'));
  const [row] = await query('select (select count(*) from public.cities) as cities, (select count(*) from public.places) as places');
  console.log(`seed ok: ${row.cities} cities, ${row.places} places`);
}
