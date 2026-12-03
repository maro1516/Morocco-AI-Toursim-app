// MSJ-210: Lighthouse (mobile profile) on 10 key production pages.
// Acceptance: SEO 100, accessibility >= 95, LCP < 2.5 s. Writes lighthouse-summary.md and .json.
// Runs in GitHub Actions (qualify workflow): the agent sandbox cannot reach the live site.
// Usage: node scripts/lighthouse-prod.mjs [origin]
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const ORIGIN = process.argv[2] || 'https://moroccoaitour.com';
const PAGES = [
  '/',
  '/destinations',
  '/destinations/marrakech',
  '/destinations/merzouga',
  '/destinations/chefchaouen',
  '/guides',
  '/guides/sahara-desert-trip',
  '/planner',
  '/sahara',
  '/faq',
];
mkdirSync('lh', { recursive: true });
const rows = [];
for (const path of PAGES) {
  const file = `lh/${path === '/' ? 'home' : path.slice(1).replace(/\//g, '_')}.json`;
  try {
    execFileSync(
      'npx',
      ['--yes', 'lighthouse@12', ORIGIN + path, '--quiet', '--output=json', `--output-path=${file}`,
        '--only-categories=performance,accessibility,best-practices,seo', '--chrome-flags=--headless=new --no-sandbox'],
      { stdio: 'inherit', timeout: 180000 },
    );
    const r = JSON.parse(readFileSync(file, 'utf8'));
    const c = r.categories;
    const lcp = r.audits['largest-contentful-paint'].numericValue;
    rows.push({
      path,
      perf: Math.round(c.performance.score * 100),
      a11y: Math.round(c.accessibility.score * 100),
      bp: Math.round(c['best-practices'].score * 100),
      seo: Math.round(c.seo.score * 100),
      lcp: Math.round(lcp),
      cls: Number(r.audits['cumulative-layout-shift'].numericValue.toFixed(3)),
    });
  } catch (e) {
    rows.push({ path, error: String(e.message).slice(0, 200) });
  }
}
const pass = (r) => !r.error && r.seo === 100 && r.a11y >= 95 && r.lcp < 2500;
const md = [
  `# Lighthouse (mobile) — ${ORIGIN} — ${new Date().toISOString().slice(0, 16)}Z`,
  '',
  '| Page | Perf | A11y | Best pr. | SEO | LCP ms | CLS | Pass |',
  '| --- | --- | --- | --- | --- | --- | --- | --- |',
  ...rows.map((r) => (r.error
    ? `| ${r.path} | error: ${r.error} | | | | | | ✗ |`
    : `| ${r.path} | ${r.perf} | ${r.a11y} | ${r.bp} | ${r.seo} | ${r.lcp} | ${r.cls} | ${pass(r) ? '✓' : '✗'} |`)),
  '',
  `Acceptance (MSJ-210): SEO 100, accessibility ≥ 95, LCP < 2.5 s on every page → ${rows.every(pass) ? 'PASS' : 'FAIL'}`,
].join('\n');
writeFileSync('lighthouse-summary.md', md + '\n');
writeFileSync('lighthouse-summary.json', JSON.stringify(rows, null, 2));
console.log(md);
