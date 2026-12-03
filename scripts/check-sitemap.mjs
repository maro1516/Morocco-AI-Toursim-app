// Checks a deployed sitemap: as many <loc> as indexable pages in dist/pages.json, no private
// routes, and every URL answers 200. Usage: node scripts/check-sitemap.mjs [base-url]
import fs from 'node:fs';

const base = (process.argv[2] ?? 'https://moroccoaitour.com').replace(/\/$/, '');
const pages = JSON.parse(fs.readFileSync('dist/pages.json', 'utf8')).filter((p) => !p.noindex);
const xml = await (await fetch(`${base}/sitemap.xml`)).text();
const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
const fails = [];
if (locs.length !== pages.length) fails.push(`sitemap has ${locs.length} URLs, build has ${pages.length} indexable pages`);
for (const loc of locs) {
  const p = new URL(loc).pathname;
  if (/^\/(dashboard|profile|admin|audit|auth|account)/.test(p)) fails.push(`private route listed: ${p}`);
  const res = await fetch(base + p, { redirect: 'manual' });
  if (res.status !== 200) fails.push(`${p} -> ${res.status}`);
}
console.log(`${locs.length} URLs checked against ${base}`);
if (fails.length) { console.error(fails.join('\n')); process.exit(1); }
console.log('all 200, count matches, no private routes');
