// MSJ-210: Lighthouse (mobile profile) on 10 key production pages.
// Acceptance: SEO 100, accessibility >= 95, observed LCP < 2.5 s (MSJ-434: the simulated LCP is reported, not budgeted). Writes lighthouse-summary.md and .json.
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
const OUT = process.env.LH_OUT || 'lighthouse-summary';
const LH_DIR = process.env.LH_DIR || 'lh';
mkdirSync(LH_DIR, { recursive: true });
const rows = [];
for (const path of PAGES) {
  const file = `${LH_DIR}/${path === '/' ? 'home' : path.slice(1).replace(/\//g, '_')}.json`;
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
      // MSJ-434: LCP as the browser measured it (no simulation). The simulated figure adds 4x CPU and slow-4G on top of every
      // script, so it stays a regression signal; the budget is the observed figure.
      lcpObserved: Math.round(r.audits.metrics?.details?.items?.[0]?.observedLargestContentfulPaint ?? lcp),
      cls: Number(r.audits['cumulative-layout-shift'].numericValue.toFixed(3)),
    });
    // Diagnostics for fixing: LCP element and phases, failed SEO/best-practice audits, top savings.
    const a = r.audits;
    const lcpItems = a['largest-contentful-paint-element']?.details?.items ?? [];
    const node = lcpItems[0]?.items?.[0]?.node ?? lcpItems[0]?.node;
    const phases = (lcpItems[1]?.items ?? []).map((p) => `${p.phase ?? p.label}=${Math.round(p.timing ?? 0)}`).join(' ');
    const failed = (cat) => r.categories[cat].auditRefs.map((x) => a[x.id]).filter((x) => x && x.score !== null && x.score < 1 && x.scoreDisplayMode !== 'informative' && x.scoreDisplayMode !== 'notApplicable').map((x) => x.id);
    const opps = Object.values(a).filter((x) => x.details?.type === 'opportunity' && (x.details.overallSavingsMs ?? 0) > 100)
      .sort((x, y) => y.details.overallSavingsMs - x.details.overallSavingsMs).slice(0, 4)
      .map((x) => `${x.id} ${Math.round(x.details.overallSavingsMs)}ms`);
    const blocking = (a['render-blocking-resources']?.details?.items ?? []).map((i) => i.url.replace(ORIGIN, '')).slice(0, 5);
    // SEO-04b: which elements moved, and by how much (Lighthouse 12 'layout-shifts'; older 'layout-shift-elements').
    const shifts = (a['layout-shifts']?.details?.items ?? a['layout-shift-elements']?.details?.items ?? [])
      .slice(0, 4).map((i) => `${Number(i.score ?? 0).toFixed(3)} ${(i.node?.selector ?? '?').slice(0, 80)} ${(i.node?.snippet ?? '').slice(0, 120)}`);
    const bigImages = (a['network-requests']?.details?.items ?? []).filter((i) => i.resourceType === 'Image').sort((x, y) => y.transferSize - x.transferSize).slice(0, 2).map((i) => `${i.url.slice(0, 90)} ${Math.round(i.transferSize / 1024)}KB`);
    console.log(`DIAG ${path}\n  LCP node: ${node?.snippet ?? '?'} (${node?.selector ?? ''})\n  LCP phases: ${phases}\n  SEO failed: ${failed('seo').join(', ') || '-'}\n  BP failed: ${failed('best-practices').join(', ') || '-'}\n  A11y failed: ${failed('accessibility').join(', ') || '-'}\n  Opportunities: ${opps.join(', ') || '-'}\n  Render-blocking: ${blocking.join(', ') || '-'}\n  Largest images: ${bigImages.join(' | ') || '-'}\n  Layout shifts: ${shifts.join(' | ') || '-'}`);
  } catch (e) {
    rows.push({ path, error: String(e.message).slice(0, 200) });
  }
}
const pass = (r) => !r.error && r.seo === 100 && r.a11y >= 95 && (r.lcpObserved ?? r.lcp) < 2500;
const md = [
  `# Lighthouse (mobile) — ${ORIGIN} — ${new Date().toISOString().slice(0, 16)}Z`,
  '',
  '| Page | Perf | A11y | Best pr. | SEO | LCP ms (simulated) | LCP ms (observed) | CLS | Pass |',
  '| --- | --- | --- | --- | --- | --- | --- | --- | --- |',
  ...rows.map((r) => (r.error
    ? `| ${r.path} | error: ${r.error} | | | | | | ✗ |`
    : `| ${r.path} | ${r.perf} | ${r.a11y} | ${r.bp} | ${r.seo} | ${r.lcp} | ${r.lcpObserved} | ${r.cls} | ${pass(r) ? '✓' : '✗'} |`)),
  '',
  `Acceptance (MSJ-210): SEO 100, accessibility ≥ 95, observed LCP < 2.5 s on every page → ${rows.every(pass) ? 'PASS' : 'FAIL'}`,
].join('\n');
writeFileSync(`${OUT}.md`, md + '\n');
writeFileSync(`${OUT}.json`, JSON.stringify(rows, null, 2));
console.log(md);
