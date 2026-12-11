// MSJ-368: read-only check that a database's migration history matches supabase/migrations/.
// Matches by NAME (the part after the version), then checks that the recorded version is the file's version.
//   ok              name and version match
//   version drift   same name, other version (e.g. applied through the dashboard/MCP with a timestamp):
//                   `supabase db push` would try to replay it. Fix with the repair runbook.
//   unknown in db   history row with no file: `supabase db push` refuses to run.
//   not applied     file with no history row. Expected for migrations waiting for the owner (listed in
//                   PENDING below); anything else is reported as an error.
// Exit 1 on drift, unknown rows or unexpected missing migrations; exit 0 otherwise.
//
// Usage:
//   SUPABASE_ACCESS_TOKEN=... node scripts/check-migrations.mjs --project <ref> [--pending 033,034]
//   node scripts/check-migrations.mjs --from-json history.json   (rows [{version, name}], e.g. from list_migrations)
//   --allow-new   files newer than every history row count as "to push" instead of an error (Deploy production
//                 runs this right before `supabase db push`, ADR-016). Drift and unknown rows still fail.
// The token needs only the database_read permission: the query runs on the Management API read-only endpoint.
import { readdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const MIGRATIONS = join(ROOT, 'supabase', 'migrations');

const args = process.argv.slice(2);
const opt = (name) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const project = opt('project');
const fromJson = opt('from-json');
// File numbers (last digits of the version) that may be missing without failing the check.
const allowNew = args.includes('--allow-new');
const pending = new Set((opt('pending') ?? '').split(',').map((s) => s.trim()).filter(Boolean).map(Number));

if (!project && !fromJson) {
  console.error('usage: node scripts/check-migrations.mjs --project <ref> | --from-json <file> [--pending 33,34]');
  process.exit(2);
}

const files = readdirSync(MIGRATIONS)
  .filter((f) => /^\d{14}_.+\.sql$/.test(f))
  .sort()
  .map((f) => ({ version: f.slice(0, 14), name: f.slice(15, -4), file: f }));

async function loadHistory() {
  if (fromJson) {
    const raw = JSON.parse(readFileSync(fromJson, 'utf8'));
    return Array.isArray(raw) ? raw : raw.migrations;
  }
  const token = process.env.SUPABASE_ACCESS_TOKEN;
  if (!token) {
    console.error('SUPABASE_ACCESS_TOKEN is not set');
    process.exit(2);
  }
  const res = await fetch(`https://api.supabase.com/v1/projects/${project}/database/query/read-only`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: 'select version, name from supabase_migrations.schema_migrations order by version' }),
  });
  if (!res.ok) {
    console.error(`Management API ${res.status}: ${(await res.text()).slice(0, 300)}`);
    process.exit(2);
  }
  const body = await res.json();
  return Array.isArray(body) ? body : body.result ?? [];
}

const history = await loadHistory();
const byName = new Map(history.map((r) => [r.name, r]));
const fileNames = new Set(files.map((f) => f.name));

const drift = [];
const missing = [];
const waiting = [];
const toPush = [];
const newest = history.reduce((m, r) => (r.version > m ? r.version : m), '');
let ok = 0;
for (const f of files) {
  const row = byName.get(f.name);
  if (!row) {
    if (allowNew && f.version > newest) toPush.push(f);
    else (pending.has(Number(f.version.slice(-6))) ? waiting : missing).push(f);
  } else if (row.version !== f.version) {
    drift.push({ ...f, dbVersion: row.version });
  } else ok++;
}
const unknown = history.filter((r) => !fileNames.has(r.name));

const target = project ?? fromJson;
console.log(`Migration history of ${target}: ${files.length} files, ${history.length} history rows, ${ok} in step.`);
const section = (title, rows, fmt) => {
  if (!rows.length) return;
  console.log(`\n${title} (${rows.length})`);
  for (const r of rows) console.log(`  ${fmt(r)}`);
};
section('Version drift: same name, other version', drift, (r) => `${r.dbVersion} → ${r.version}  ${r.name}`);
section('In the database with no file', unknown, (r) => `${r.version}  ${r.name}`);
section('Not applied (unexpected)', missing, (r) => `${r.version}  ${r.name}`);
section('Not applied (waiting for the owner)', waiting, (r) => `${r.version}  ${r.name}`);
section('New, applied by supabase db push', toPush, (r) => `${r.version}  ${r.name}`);

if (process.env.GITHUB_STEP_SUMMARY) {
  const { appendFileSync } = await import('node:fs');
  appendFileSync(
    process.env.GITHUB_STEP_SUMMARY,
    `### Migrations: ${target}\n\n${ok}/${files.length} in step · drift ${drift.length} · unknown ${unknown.length} · ` +
      `missing ${missing.length} · waiting ${waiting.length} · to push ${toPush.length}\n\n`,
  );
}

const failed = drift.length + unknown.length + missing.length > 0;
if (failed) {
  console.log('\nDo NOT run `supabase db push` on this database. See docs/runbooks/migration-history.md.');
  process.exit(1);
}
