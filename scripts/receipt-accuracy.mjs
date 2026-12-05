#!/usr/bin/env node
// MSJ-224: accuracy check before switching receipt reading on. Needs at least 20 receipts in a folder, each with an
// expected answer next to it: r01.jpg + r01.json ({"merchant","date","total","currency","tax"}).
// Usage: SUPABASE_URL=… SUPABASE_JWT=<a signed-in user's access token> node scripts/receipt-accuracy.mjs ./receipts
// Pass rule (docs/runbooks/receipt-ai.md): total and date right on ≥ 90 % of receipts, merchant on ≥ 80 %.
import fs from 'node:fs';
import path from 'node:path';

export const FIELDS = ['merchant', 'date', 'total', 'currency', 'tax'];
const norm = (v) => (typeof v === 'string' ? v.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9.]/g, '') : v);

/** Field is right when equal after light normalisation; amounts within 0.01; merchant when one name contains the other. */
export function fieldOk(field, got, want) {
  if (want == null) return got == null;
  if (got == null) return false;
  if (field === 'total' || field === 'tax') return Math.abs(Number(got) - Number(want)) <= 0.01;
  if (field === 'merchant') { const a = norm(got), b = norm(want); return a.includes(b) || b.includes(a); }
  return norm(String(got)) === norm(String(want));
}

export function score(results) {
  const n = results.length;
  const rate = Object.fromEntries(FIELDS.map((f) => [f, n ? results.filter((r) => fieldOk(f, r.got?.[f], r.want[f])).length / n : 0]));
  const pass = n >= 20 && rate.total >= 0.9 && rate.date >= 0.9 && rate.merchant >= 0.8;
  return { n, rate, pass };
}

async function main(dir) {
  const url = process.env.SUPABASE_URL, jwt = process.env.SUPABASE_JWT;
  if (!dir || !url || !jwt) { console.error('Usage: SUPABASE_URL=… SUPABASE_JWT=… node scripts/receipt-accuracy.mjs <folder>'); process.exit(2); }
  const files = fs.readdirSync(dir).filter((f) => /\.(jpe?g|png|webp|pdf)$/i.test(f));
  const results = [];
  for (const f of files) {
    const wantFile = path.join(dir, f.replace(/\.[^.]+$/, '.json'));
    if (!fs.existsSync(wantFile)) { console.warn(`skip ${f}: no expected .json`); continue; }
    const ext = path.extname(f).slice(1).toLowerCase();
    const mimeType = ext === 'pdf' ? 'application/pdf' : `image/${ext === 'jpg' ? 'jpeg' : ext}`;
    const res = await fetch(`${url}/functions/v1/ai`, {
      method: 'POST', headers: { Authorization: `Bearer ${jwt}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ task: 'parse-receipt', image: { mimeType, data: fs.readFileSync(path.join(dir, f)).toString('base64') } }),
    });
    const got = res.ok ? await res.json() : null;
    results.push({ file: f, got, want: JSON.parse(fs.readFileSync(wantFile, 'utf8')), status: res.status });
    console.log(`${f}: ${res.status} ${FIELDS.map((k) => `${k}=${fieldOk(k, got?.[k], results.at(-1).want[k]) ? 'ok' : 'x'}`).join(' ')}`);
  }
  const s = score(results);
  console.log(JSON.stringify(s, null, 2));
  process.exit(s.pass ? 0 : 1);
}

if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) main(process.argv[2]);
