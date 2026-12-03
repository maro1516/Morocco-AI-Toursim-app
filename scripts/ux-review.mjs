// MSJ-211: UX review sweep. Visits each journey screen on a phone (390x844) and a desktop
// (1440x900), in English, French and Arabic, takes a screenshot and measures:
//   overflow   page wider than the screen (sideways scrolling on a phone)
//   tiny       visible controls smaller than 24x24 px (WCAG 2.2 AA 2.5.8 target size)
//   small      visible controls smaller than 44x44 px (comfortable touch size; advisory)
//   latin      for Arabic: share of Latin-letter words in the main text (untranslated strings)
//   axe        serious/critical WCAG 2.1 AA violations
// Usage: npm run build && npx vite preview --port 4173 &  then  node scripts/ux-review.mjs
// Output: ux/<lang>-<device>-<screen>.png and ux/report.json (+ a table on stdout).
import { createRequire } from 'node:module';
import fs from 'node:fs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const BASE = process.env.UX_BASE ?? 'http://localhost:4173';
const LANGS = (process.env.UX_LANGS ?? 'en,fr,ar').split(',');
const DEVICES = { phone: { width: 390, height: 844, isMobile: true, hasTouch: true }, desktop: { width: 1440, height: 900 } };
fs.mkdirSync('ux', { recursive: true });

const openMenu = async (page, device) => {
  if (device === 'phone') await page.getByRole('button', { name: /Open menu|Ouvrir le menu|فتح القائمة/ }).click();
  else await page.getByRole('button', { name: /^(More|Plus|المزيد)/ }).first().click();
};
const demo = (role) => async (page) => {
  await page.evaluate((r) => sessionStorage.setItem('mat_demo_role_v1', r), role);
  await page.reload({ waitUntil: 'networkidle' });
};

/** name, path, optional steps after load. */
const SCREENS = [
  { name: 'home', path: '/' },
  { name: 'destinations', path: '/destinations' },
  { name: 'destination', path: '/destinations/marrakech' },
  { name: 'planner', path: '/planner' },
  { name: 'guide', path: '/guides/sahara-desert-trip' },
  { name: 'sahara', path: '/sahara' },
  { name: 'faq', path: '/faq' },
  { name: 'notfound', path: '/zzz-not-a-page' },
  {
    name: 'expenses-employee', path: '/', steps: async (page, device) => {
      await demo('employee')(page);
      await openMenu(page, device);
      await page.getByRole('button', { name: /^(Expenses|Notes de frais|المصاريف)$/ }).filter({ visible: true }).first().click();
    },
  },
  {
    name: 'vat-finance', path: '/', steps: async (page, device) => {
      await demo('finance_manager')(page);
      await openMenu(page, device);
      await page.getByRole('button', { name: /VAT report|Rapport de TVA|تقرير الضريبة/ }).filter({ visible: true }).first().click();
    },
  },
];

const measure = (lang) => {
  const vis = (el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && r.bottom > 0 && r.top < innerHeight * 3;
  };
  const controls = [...document.querySelectorAll('a[href], button, input:not([type=hidden]), select, textarea, [role=button], [role=tab]')].filter(vis);
  // Inline links inside running text are exempt from the target-size rule.
  const inText = (el) => el.tagName === 'A' && el.closest('p, li') && (el.closest('p, li').textContent ?? '').trim().length > (el.textContent ?? '').trim().length + 20;
  const sized = controls.filter((el) => !inText(el));
  const label = (el) => (el.getAttribute('aria-label') || el.textContent || el.getAttribute('placeholder') || el.tagName).trim().slice(0, 40);
  const tiny = sized.filter((el) => { const r = el.getBoundingClientRect(); return r.width < 24 || r.height < 24; });
  const small = sized.filter((el) => { const r = el.getBoundingClientRect(); return r.width < 44 || r.height < 44; });
  let latin = null;
  if (lang === 'ar') {
    const main = document.querySelector('main') ?? document.body;
    const words = (main.innerText ?? '').split(/\s+/).filter((w) => /\p{L}/u.test(w));
    const brand = /^(Morocco|AI|Tour|MAD|CSV|ICE|TVA|VAT|OpenStreetMap|Wikimedia|Commons|CARTO|Leaflet|Gemini|Google|PDF|GPS|km|Erg|Chebbi)$/i;
    const lat = words.filter((w) => /[A-Za-z]{2,}/.test(w) && !brand.test(w.replace(/[^\p{L}]/gu, '')));
    latin = { share: words.length ? Math.round((lat.length / words.length) * 100) : 0, sample: [...new Set(lat)].slice(0, 12) };
  }
  return {
    overflow: document.documentElement.scrollWidth > innerWidth + 1,
    scrollWidth: document.documentElement.scrollWidth,
    tiny: tiny.length, tinySample: tiny.slice(0, 6).map(label),
    small: small.length, controls: sized.length, smallSample: small.slice(0, 6).map(label),
    h1: [...document.querySelectorAll('h1')].filter(vis).map((h) => h.textContent.trim().slice(0, 60)),
    latin,
  };
};

const report = [];
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
for (const lang of LANGS) {
  for (const [device, vp] of Object.entries(DEVICES)) {
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: vp.isMobile, hasTouch: vp.hasTouch, reducedMotion: 'reduce' });
    // Language set, consent decided and first-visit tips seen, so the screen itself is reviewed.
    await ctx.addInitScript((l) => {
      try {
        localStorage.setItem('mat_lang', l);
        if (!sessionStorage.getItem('ux-init')) {
          sessionStorage.setItem('ux-init', '1');
          localStorage.setItem('mat_consent_v1', 'denied');
          localStorage.setItem('mat_onboarded_v1', '1');
        }
      } catch { /* storage blocked */ }
    }, lang);
    for (const s of SCREENS) {
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message.slice(0, 120)));
      const row = { lang, device, screen: s.name };
      try {
        await page.goto(BASE + s.path, { waitUntil: 'networkidle', timeout: 45_000 }).catch(() => {});
        if (s.steps) await s.steps(page, device);
        await page.waitForTimeout(1200);
        Object.assign(row, await page.evaluate(measure, lang));
        await page.addScriptTag({ content: AXE });
        row.axe = await page.evaluate(async () =>
          // eslint-disable-next-line no-undef
          (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] })).violations
            .filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}(${v.nodes.length})`));
        await page.screenshot({ path: `ux/${lang}-${device}-${s.name}.png`, fullPage: false });
      } catch (e) {
        row.error = String(e.message).split('\n')[0].slice(0, 160);
        await page.screenshot({ path: `ux/${lang}-${device}-${s.name}-error.png` }).catch(() => {});
      }
      row.pageErrors = errors;
      report.push(row);
      await page.close();
    }
    await ctx.close();
  }
}
await browser.close();
fs.writeFileSync('ux/report.json', JSON.stringify(report, null, 2));
for (const r of report) {
  const flags = [
    r.error && `ERROR ${r.error}`,
    r.overflow && `overflow ${r.scrollWidth}px`,
    r.tiny && `tiny ${r.tiny} [${r.tinySample.join(' | ')}]`,
    r.small && `small ${r.small}/${r.controls}`,
    r.latin && r.latin.share > 10 && `latin ${r.latin.share}% [${r.latin.sample.join(' ')}]`,
    r.axe?.length && `axe ${r.axe.join(' ')}`,
    r.pageErrors?.length && `js ${r.pageErrors.join(' | ')}`,
  ].filter(Boolean);
  console.log(`${r.lang} ${r.device.padEnd(7)} ${r.screen.padEnd(18)} ${flags.join(' · ') || 'ok'}`);
}
