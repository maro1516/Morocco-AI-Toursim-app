// MSJ-288: crawl every public page on a phone screen and fail on dead links, broken images and layout problems.
// MSJ-305: also fails when a page shows an invented price, rating, review or availability (scripts/invented-numbers.mjs).
// CRAWL_ONLY=invented-number limits the exit code to that check (used on PRs, where photos are external).
// Usage: CRAWL_BASE=https://moroccoaitour.com node scripts/site-crawl.mjs   (default base: http://localhost:4174)
// Needs Playwright with Chromium (`npx playwright install chromium`). Writes site-crawl-report.json.
// Read-only: never submits forms or signs in; external images get one HEAD request, external pages none.
// CRAWL_LOCAL_ONLY=1 skips checks on third-party image hosts (for sandboxes without internet).
import { createRequire } from 'node:module';
import fs from 'node:fs';
import { findInventedNumbers } from './invented-numbers.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const BASE = (process.env.CRAWL_BASE ?? 'http://localhost:4174').replace(/\/$/, '');
const LOCAL_ONLY = process.env.CRAWL_LOCAL_ONLY === '1';
const ORIGIN = new URL(BASE).origin;
const MIN_TARGET = 44; // px, for nav, footer and call-to-action controls
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true };

const problems = [];
const add = (page, kind, detail) => problems.push({ page, kind, detail });
const sameOrigin = (u) => { try { return new URL(u, BASE).origin === ORIGIN; } catch { return false; } };
const pathOf = (u) => new URL(u, BASE).pathname.replace(/\/$/, '') || '/';

const browser = await chromium.launch();
const ctx = await browser.newContext(PHONE);
const request = ctx.request;

// 1. Pages: sitemap + links found on the home page (nav and footer included).
const pages = new Set(['/']);
const sitemap = await request.get(`${BASE}/sitemap.xml`);
if (sitemap.ok()) {
  // Sitemap URLs carry the production origin; crawl the same paths on BASE.
  for (const m of (await sitemap.text()).matchAll(/<loc>([^<]+)<\/loc>/g)) pages.add(pathOf(new URL(m[1]).pathname));
} else add('/sitemap.xml', 'status', sitemap.status());

// 2. Icons and app files every visit depends on.
for (const asset of ['/favicon.ico', '/icon.svg', '/apple-touch-icon.png', '/manifest.webmanifest']) {
  const r = await request.get(BASE + asset);
  if (r.status() >= 400) add(asset, 'asset', `status ${r.status()}`);
  if (asset.endsWith('.webmanifest') && r.ok()) {
    const icons = (await r.json()).icons ?? [];
    for (const i of icons) { const ri = await request.get(new URL(i.src, BASE).href); if (ri.status() >= 400) add(asset, 'asset', `${i.src} status ${ri.status()}`); }
  }
}

const checkedLinks = new Map();
const checkedImages = new Map();
async function status(url, method = 'GET') {
  try { return (await request.fetch(url, { method, maxRedirects: 5, timeout: 20000 })).status(); } catch { return 0; }
}

const queue = [...pages];
const visited = new Set();
while (queue.length) {
  const path = queue.shift();
  if (visited.has(path)) continue;
  visited.add(path);
  const page = await ctx.newPage();
  const consoleErrors = [];
  const failed = [];
  // "Failed to load resource" console lines carry no URL; report the request itself instead.
  page.on('console', (m) => { if (m.type() === 'error' && !/^Failed to load resource/.test(m.text())) consoleErrors.push(m.text().slice(0, 200)); });
  page.on('pageerror', (e) => consoleErrors.push(e.message.slice(0, 200)));
  // net::ERR_ABORTED is a request the page cancelled itself (Leaflet drops tiles when the map zooms): not a failure.
  page.on('requestfailed', (r) => { const why = r.failure()?.errorText ?? 'failed'; if (!/ERR_ABORTED/.test(why)) failed.push(`${r.method()} ${r.url().slice(0, 140)} (${why})`); });
  page.on('response', (r) => { if (r.status() >= 400) failed.push(`${r.request().method()} ${r.url().slice(0, 140)} (status ${r.status()})`); });
  const res = await page.goto(BASE + path, { waitUntil: 'networkidle', timeout: 45000 }).catch((e) => { add(path, 'load', String(e.message).split('\n')[0]); return null; });
  if (!res) { await page.close(); continue; }
  if (res.status() >= 400) add(path, 'status', res.status());
  // Lazy images: scroll to the bottom and back so every <img> gets a chance to load.
  await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 600) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); } window.scrollTo(0, 0); });
  await page.waitForLoadState('networkidle').catch(() => {});

  const info = await page.evaluate((min) => {
    const box = (el) => el.getBoundingClientRect();
    const visible = (el) => { const b = box(el); const s = getComputedStyle(el); return b.width > 0 && b.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
    const imgs = [...document.images].filter(visible).map((i) => ({ src: i.currentSrc || i.src, alt: i.getAttribute('alt'), ok: i.complete && i.naturalWidth > 0 }));
    const links = [...document.querySelectorAll('a[href]')].map((a) => a.href);
    // Controls inside a sentence are exempt (WCAG 2.5.8 inline exception); standalone ones must be big enough.
    const small = [...document.querySelectorAll('nav a, nav button, footer a, footer button, .seo-btn, [data-cta]')]
      .filter(visible)
      .filter((el) => { const p = el.parentElement; return !(p && p.tagName === 'P' && (p.textContent ?? '').trim().length > (el.textContent ?? '').trim().length + 20); })
      .map((el) => ({ text: (el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 40), w: Math.round(box(el).width), h: Math.round(box(el).height) }))
      .filter((t) => t.w < min || t.h < min);
    // MSJ-305: visible text without values a partner confirmed (data-price-verified) or hidden nodes.
    const skip = '[data-price-verified], script, style, noscript, template, [hidden]';
    const parts = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement;
      if (!el || el.closest(skip) || !visible(el)) continue;
      const t = n.textContent.trim();
      if (t) parts.push(t);
    }
    const text = parts.join(' ');
    return { imgs, links, small, text, overflow: document.documentElement.scrollWidth - window.innerWidth };
  }, MIN_TARGET);

  for (const h of findInventedNumbers(info.text, path)) add(path, 'invented-number', `${h.id}: "${h.match}" in "${h.context}"`);
  if (info.overflow > 1) add(path, 'horizontal-scroll', `${info.overflow}px wider than the screen`);
  for (const t of info.small) add(path, 'tap-target', `"${t.text}" ${t.w}x${t.h}px (< ${MIN_TARGET})`);
  for (const e of consoleErrors) add(path, 'console', e);
  for (const f of new Set(failed)) {
    if (LOCAL_ONLY && !sameOrigin(f.split(' ')[1])) continue;
    add(path, 'request', f);
  }

  for (const img of info.imgs) {
    if (img.alt === null) add(path, 'img-alt', img.src.slice(0, 120));
    if (img.ok) continue;
    const external = !sameOrigin(img.src);
    if (external && LOCAL_ONLY) continue;
    if (!checkedImages.has(img.src)) checkedImages.set(img.src, await status(img.src, external ? 'HEAD' : 'GET'));
    const st = checkedImages.get(img.src);
    add(path, 'broken-image', `${img.src.slice(0, 140)} (status ${st || 'no response'})`);
  }

  for (const href of info.links) {
    if (!sameOrigin(href) || /^mailto:|^tel:/.test(href)) continue;
    const p = pathOf(href);
    if (!checkedLinks.has(p)) checkedLinks.set(p, await status(new URL(p, BASE).href));
    const st = checkedLinks.get(p);
    if (st >= 400 || st === 0) add(path, 'dead-link', `${p} (status ${st || 'no response'})`);
    else if (!/\.[a-z0-9]{2,5}$/i.test(p)) queue.push(p);
  }
  await page.close();
}
await browser.close();

fs.writeFileSync('site-crawl-report.json', JSON.stringify({ base: BASE, pages: [...visited].sort(), problems }, null, 2));
const byKind = problems.reduce((m, p) => ({ ...m, [p.kind]: (m[p.kind] ?? 0) + 1 }), {});
console.log(`crawled ${visited.size} pages at 390x844 on ${BASE}: ${problems.length} problem(s) ${JSON.stringify(byKind)}`);
for (const p of problems.slice(0, 60)) console.log(`  ${p.kind.padEnd(17)} ${p.page}  ${p.detail}`);
const ONLY = process.env.CRAWL_ONLY;
const failing = ONLY ? problems.filter((p) => p.kind === ONLY) : problems;
if (ONLY) console.log(`CRAWL_ONLY=${ONLY}: ${failing.length} blocking problem(s)`);
process.exit(failing.length ? 1 : 0);
