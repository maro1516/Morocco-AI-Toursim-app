// MSJ-210: static SEO crawl of the pre-rendered build (dist/).
// Usage: npm run build && node scripts/seo-audit.mjs [--json]
// Checks every HTML page: indexability, title/description length, canonical, H1 count,
// body word count (indexable pages must have >= 150), JSON-LD validity and types,
// images without alt, hreflang, internal links that point to pages not in the build, and the social cards
// (MSJ-203: Open Graph + Twitter on every page, and on each of the main page types).
// Exit code 1 when an error-level finding exists, so CI can enforce it.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { SOCIAL_KEYS, socialProblems, PAGE_TYPES } from './social-card.mjs';

const DIST = 'dist';
const ORIGIN = 'https://moroccoaitour.com';
const MIN_WORDS = 150;

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (name.endsWith('.html')) out.push(p);
  }
  return out;
}

const attr = (tag, name) => {
  const m = tag.match(new RegExp(`\\s${name}\\s*=\\s*"([^"]*)"`, 'i'));
  return m ? m[1] : null;
};
const decode = (s) =>
  s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");

function textWords(html) {
  const body = (html.match(/<body[^>]*>([\s\S]*)<\/body>/i) || [, html])[1];
  const main = (body.match(/<main[^>]*>([\s\S]*?)<\/main>/i) || [, body])[1];
  const text = decode(
    main
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<nav[\s\S]*?<\/nav>/gi, ' ')
      .replace(/<footer[\s\S]*?<\/footer>/gi, ' ')
      .replace(/<[^>]+>/g, ' '),
  );
  return text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
}

function pathOf(file) {
  let r = '/' + relative(DIST, file).replace(/\\/g, '/');
  r = r.replace(/index\.html$/, '').replace(/\.html$/, '').replace(/\/$/, '');
  return r === '' ? '/' : r;
}

if (!existsSync(DIST)) {
  console.error('dist/ not found: run npm run build first');
  process.exit(2);
}

const files = walk(DIST).filter((f) => !f.endsWith('404.html') && !f.includes('/assets/'));
// MSJ-484: dist/app-shell.html is the neutral noindex page for app-only addresses, not a page to audit.
files.splice(0, files.length, ...files.filter((f) => !f.endsWith('app-shell.html')));
const known = new Set(files.map(pathOf));
const pages = [];
for (const file of files) {
  const html = readFileSync(file, 'utf8');
  const head = (html.match(/<head[^>]*>([\s\S]*?)<\/head>/i) || [, ''])[1];
  const metas = head.match(/<meta[^>]+>/gi) || [];
  const links = head.match(/<link[^>]+>/gi) || [];
  const metaContent = (n) => {
    const t = metas.find((m) => (attr(m, 'name') || attr(m, 'property')) === n);
    return t ? decode(attr(t, 'content') || '') : null;
  };
  const robots = (metaContent('robots') || '').toLowerCase();
  const canonicalTag = links.find((l) => (attr(l, 'rel') || '').toLowerCase() === 'canonical');
  const hreflang = links.filter((l) => attr(l, 'hreflang')).map((l) => attr(l, 'hreflang'));
  const title = decode((head.match(/<title>([\s\S]*?)<\/title>/i) || [, ''])[1].trim());
  const h1 = (html.match(/<h1[\s>]/gi) || []).length;
  const imgs = html.match(/<img[^>]*>/gi) || [];
  const noAlt = imgs.filter((i) => attr(i, 'alt') === null).length;
  const ld = [...html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]);
  const ldTypes = [];
  let ldInvalid = 0;
  // MSJ-442: no price, offer, rating or review in structured data until a partner confirms it (services/pricing.ts).
  const ldUnverified = ld.some((b) => /"(price|lowPrice|highPrice|offers|aggregateRating|review|reviewRating)"\s*:/.test(b));
  for (const block of ld) {
    try {
      const j = JSON.parse(block);
      const items = Array.isArray(j) ? j : j['@graph'] || [j];
      for (const it of items) ldTypes.push([].concat(it['@type'] || '?').join('/'));
    } catch {
      ldInvalid += 1;
    }
  }
  // MSJ-203: social card tags (each must appear once: a second copy from the template would confuse crawlers).
  const social = {};
  const socialDup = [];
  for (const k of SOCIAL_KEYS) {
    const n = metas.filter((m) => (attr(m, 'name') || attr(m, 'property')) === k).length;
    if (n > 1) socialDup.push(k);
    social[k] = metaContent(k);
  }
  const hrefs = [...html.matchAll(/<a[^>]+href="(\/[^"#?]*)/gi)].map((m) => m[1].replace(/\/$/, '') || '/');
  // SEO-01: a /fr/... or /es/... link counts only when that page is pre-rendered; the app-only screens are served the
  // English home HTML, so a crawler sees a duplicate of the home page (MSJ-444 had mapped them to the English route).
  const isKnown = (h) => known.has(h);
  const broken = [...new Set(hrefs.filter((h) => !isKnown(h) && !/\.(png|jpg|svg|webmanifest|xml|txt|pdf)$/.test(h)))];
  pages.push({
    path: pathOf(file),
    indexable: !robots.includes('noindex'),
    title,
    titleLen: title.length,
    description: metaContent('description'),
    canonical: canonicalTag ? attr(canonicalTag, 'href') : null,
    h1,
    words: textWords(html),
    noAlt,
    ldTypes,
    ldInvalid,
    ldUnverified,
    hreflang,
    broken,
    social,
    socialDup,
  });
}

const findings = [];
const add = (level, path, msg) => findings.push({ level, path, msg });
const titles = new Map();
for (const p of pages) {
  if (p.indexable) {
    if (p.words < MIN_WORDS) add('error', p.path, `indexable page has ${p.words} words (< ${MIN_WORDS})`);
    if (!p.description) add('error', p.path, 'no meta description');
    else if (p.description.length < 70 || p.description.length > 165)
      add('warn', p.path, `description length ${p.description.length} (aim 70-160)`);
    if (p.titleLen < 20 || p.titleLen > 65) add('warn', p.path, `title length ${p.titleLen} (aim 20-65)`);
    if (!p.canonical) add('error', p.path, 'no canonical');
    else if (p.canonical !== ORIGIN + (p.path === '/' ? '/' : p.path) && p.canonical !== ORIGIN + p.path + '/') add('warn', p.path, `canonical ${p.canonical}`); // MSJ-444: /fr/ and /es/ keep their slash
    if (p.ldTypes.length === 0) add('warn', p.path, 'no structured data');
    if (p.ldUnverified) add('error', p.path, 'structured data carries a price, offer, rating or review that no partner confirmed [MSJ-442]');
    titles.set(p.title, [...(titles.get(p.title) || []), p.path]);
  }
  if (p.h1 !== 1) add(p.indexable ? 'error' : 'warn', p.path, `${p.h1} H1 elements`);
  if (p.ldInvalid) add('error', p.path, `${p.ldInvalid} invalid JSON-LD block(s)`);
  if (p.noAlt) add('error', p.path, `${p.noAlt} image(s) without alt`);
  for (const b of p.broken) add('error', p.path, `internal link to missing page ${b}`);
}
// MSJ-203: a valid social card on every page (Open Graph + Twitter large image); rules in scripts/social-card.mjs.
for (const p of pages) for (const m of socialProblems(p)) add('error', p.path, `social card: ${m} [MSJ-203]`);
// The page types people share most must each exist with a card (acceptance of MSJ-203).
for (const [name, match] of PAGE_TYPES) {
  const ofType = pages.filter((p) => match(p.path));
  if (!ofType.length) add('error', name, `no pre-rendered ${name} page to carry a social card [MSJ-203]`);
}
for (const [t, ps] of titles) if (ps.length > 1) add('error', ps.join(', '), `duplicate title "${t}"`);

// Content guards from the daily site audit (fail the build so they cannot come back):
// FB-19 brand name, FB-20 vague UNESCO answer, FB-21 AI presented as live while it is off.
const AI_ON = JSON.parse(readFileSync('data/site.json', 'utf8')).aiEnabled === true;
for (const file of files) {
  const html = readFileSync(file, 'utf8');
  const path = pathOf(file);
  if (/\bMorocco Tour\b/.test(html)) add('error', path, 'brand written "Morocco Tour" (must be "Morocco AI Tour") [MSJ-234]');
  // FB-22: a destination may promise "best time" only if it shows a best-time section.
  if (path.startsWith('/destinations/')) {
    const head = (html.match(/<head[^>]*>([\s\S]*?)<\/head>/i) || [, ''])[1];
    if (/best time/i.test(head) && !/<h2>Best time to visit<\/h2>/i.test(html)) add('error', path, 'title or description promises "best time" but the page has no best-time section [MSJ-274]');
    if (/Imperial City/.test(html) && !['/destinations/fes', '/destinations/marrakech', '/destinations/meknes', '/destinations/rabat'].includes(path)) add('error', path, '"Imperial City" on a place that is not one of the four imperial cities [MSJ-281]');
  }
  if (/Special:FilePath/.test(html)) add('error', path, 'image via Special:FilePath redirect; use the direct upload.wikimedia.org file [MSJ-283]');
  if (/Theme: [a-z]/.test(html)) add('error', path, 'internal theme key shown to visitors [MSJ-278]');
  // FB-23: every pre-rendered page must come from the current template (brand app title + full footer).
  if (!/<meta[^>]+name="apple-mobile-web-app-title"[^>]+content="Morocco AI Tour"/i.test(html)) add('error', path, 'apple-mobile-web-app-title is not "Morocco AI Tour" (stale template) [MSJ-275]');
  if (!/<footer[\s\S]*href="\/credits"[\s\S]*<\/footer>/i.test(html)) add('error', path, 'footer has no Photo credits link (stale template) [MSJ-275]');
  if (/listed by UNESCO or contains/i.test(html)) add('error', path, 'vague UNESCO answer; name the inscribed site and year [MSJ-235]');
  if (/Sahara Gold|Marrakech Red|Atlantic Breeze/.test(html)) add('error', path, 'hero caption reads like a theme name; caption the photo with its place [MSJ-439]');
  if (!AI_ON && /\bAI planner\b|AI suggestions may|AI travel assistant|plan a trip with AI/i.test(html.replace(/<script[\s\S]*?<\/script>/gi, '')))
    add('error', path, 'presents AI as live while data/site.json aiEnabled is false [MSJ-236]');
}

if (process.argv.includes('--json')) {
  console.log(JSON.stringify({ pages, findings }, null, 2));
} else {
  const idx = pages.filter((p) => p.indexable);
  console.log(`pages ${pages.length} · indexable ${idx.length} · noindex ${pages.length - idx.length}`);
  console.log(`indexable words: min ${Math.min(...idx.map((p) => p.words))}, median ${idx.map((p) => p.words).sort((a, b) => a - b)[Math.floor(idx.length / 2)]}`);
  const types = new Set(pages.flatMap((p) => p.ldTypes));
  console.log(`structured data types: ${[...types].sort().join(', ')}`);
  console.log(`hreflang on ${pages.filter((p) => p.hreflang.length).length} pages`);
  console.log(`social cards valid on ${pages.filter((p) => !socialProblems(p).length).length}/${pages.length} pages`);
  console.log(`social cards by page type: ${PAGE_TYPES.map(([name, match]) => { const ps = pages.filter((p) => match(p.path)); return `${name} ${ps.filter((p) => !socialProblems(p).length).length}/${ps.length}`; }).join(' · ')}`);
  for (const f of findings) console.log(`${f.level.toUpperCase().padEnd(5)} ${f.path} — ${f.msg}`);
  console.log(`${findings.filter((f) => f.level === 'error').length} errors, ${findings.filter((f) => f.level === 'warn').length} warnings`);
}
process.exit(findings.some((f) => f.level === 'error') ? 1 : 0);
