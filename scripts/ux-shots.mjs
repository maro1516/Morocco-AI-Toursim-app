// MSJ-306: before/after screenshots for a UI pull request, at the two sizes the UX definition of done asks for.
// Usage: npm run build && npx vite preview --port 4173 &
//        node scripts/ux-shots.mjs <label> /destinations /planner ...      (label: before | after)
// Env: SHOTS_BASE (default http://localhost:4173), SHOTS_LANG (en|fr|ar, default en), SHOTS_FULL=1 for full pages.
// Output: ux-shots/<label>-<phone|desktop>-<lang>-<page>.png and a page-height line per shot (phone screens count).
import { createRequire } from 'node:module';
import fs from 'node:fs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const [label = 'shot', ...paths] = process.argv.slice(2);
const BASE = (process.env.SHOTS_BASE ?? 'http://localhost:4173').replace(/\/$/, '');
const LANG = process.env.SHOTS_LANG ?? 'en';
const FULL = process.env.SHOTS_FULL === '1';
const SIZES = {
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  desktop: { viewport: { width: 1366, height: 850 } },
};
fs.mkdirSync('ux-shots', { recursive: true });

const browser = await chromium.launch();
for (const [device, opts] of Object.entries(SIZES)) {
  const ctx = await browser.newContext(opts);
  // Accept the consent bar and set the language before the first paint, so screenshots show the page itself.
  await ctx.addInitScript((lang) => {
    try { localStorage.setItem('mat_lang', lang); localStorage.setItem('mat_consent_v1', 'denied'); } catch { /* private mode */ }
  }, LANG);
  for (const path of paths.length ? paths : ['/']) {
    const page = await ctx.newPage();
    const res = await page.goto(BASE + path, { waitUntil: 'networkidle', timeout: 45000 }).catch((e) => { console.error(`${path}: ${e.message.split('\n')[0]}`); return null; });
    if (!res || !res.ok()) { process.exitCode = 1; await page.close(); continue; }
    await page.waitForTimeout(400);
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    const name = `ux-shots/${label}-${device}-${LANG}-${path.replace(/^\//, '').replace(/\//g, '_') || 'home'}.png`;
    await page.screenshot({ path: name, fullPage: FULL });
    console.log(`${name}  height ${height}px = ${(height / opts.viewport.height).toFixed(1)} screens`);
    await page.close();
  }
  await ctx.close();
}
await browser.close();
