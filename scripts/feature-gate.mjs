// Feature gate benchmark: compares the PR build with its base branch (Lighthouse, mobile, same runner).
// Reads the JSON rows written by scripts/lighthouse-prod.mjs (LH_OUT=base / LH_OUT=head).
// Fails (exit 1) when the PR build breaks a budget, or clearly regresses a page against the base build.
// Usage: node scripts/feature-gate.mjs base.json head.json > gate-report.md
import { readFileSync } from 'node:fs';

const [basePath, headPath] = process.argv.slice(2);
if (!basePath || !headPath) {
  console.error('usage: node scripts/feature-gate.mjs base.json head.json');
  process.exit(2);
}
const base = JSON.parse(readFileSync(basePath, 'utf8'));
const head = JSON.parse(readFileSync(headPath, 'utf8'));

// Budgets (MSJ-210, same as lighthouse-prod.mjs). Absolute: the PR build must meet them on every page.
const BUDGET = { seo: 100, a11y: 95, lcpMs: 2500 };
// Regression: a page loses at least 10 performance points AND its observed LCP gets at least 1 s slower than the base build.
// Both must hold, so runner noise alone does not fail a PR. MSJ-434: measured on identical code, the simulated LCP of one page
// moved by 4.5 s between two runs (3672 -> 8235 ms) and its observed LCP by 0.76 s, hence observed LCP and a 1 s step.
const REGRESSION = { perfPoints: 10, lcpMs: 1000 };

const basePages = new Map(base.map((r) => [r.path, r]));
const failures = [];
const lines = [
  '| Page | Perf base → PR | A11y | SEO | LCP simulated base → PR (ms) | LCP observed (ms) | Verdict |',
  '| --- | --- | --- | --- | --- | --- | --- |',
];

for (const h of head) {
  if (h.error) {
    failures.push(`${h.path}: measurement error (${h.error})`);
    lines.push(`| ${h.path} | error | | | | | ✗ |`);
    continue;
  }
  const b = basePages.get(h.path);
  const notes = [];
  if (h.seo < BUDGET.seo) notes.push(`SEO ${h.seo} < ${BUDGET.seo}`);
  if (h.a11y < BUDGET.a11y) notes.push(`accessibility ${h.a11y} < ${BUDGET.a11y}`);
  // MSJ-434: the budget applies to the observed LCP; the simulated one (4x CPU + slow 4G on all scripts) only drives the regression check below.
  const observed = h.lcpObserved ?? h.lcp;
  if (observed >= BUDGET.lcpMs) notes.push(`observed LCP ${observed} ms ≥ ${BUDGET.lcpMs} ms`);
  if (b && !b.error) {
    const lost = b.perf - h.perf;
    const slower = observed - (b.lcpObserved ?? b.lcp);
    if (lost >= REGRESSION.perfPoints && slower >= REGRESSION.lcpMs) {
      notes.push(`regression: perf −${lost}, observed LCP +${slower} ms vs base`);
    }
  }
  for (const n of notes) failures.push(`${h.path}: ${n}`);
  const perfCell = b && !b.error ? `${b.perf} → ${h.perf}` : `– → ${h.perf}`;
  const lcpCell = b && !b.error ? `${b.lcp} → ${h.lcp}` : `– → ${h.lcp}`;
  lines.push(`| ${h.path} | ${perfCell} | ${h.a11y} | ${h.seo} | ${lcpCell} | ${observed} | ${notes.length ? '✗' : '✓'} |`);
}

const passed = failures.length === 0;
const out = [
  '## Feature gate: benchmark (PR build vs base branch)',
  '',
  ...lines,
  '',
  `Budgets: SEO ${BUDGET.seo}, accessibility ≥ ${BUDGET.a11y}, observed LCP < ${BUDGET.lcpMs / 1000} s on every page. `
    + `Regression: perf −${REGRESSION.perfPoints} and observed LCP +${REGRESSION.lcpMs} ms against the base build.`,
  '',
  passed ? '**Benchmark: PASS**' : `**Benchmark: FAIL**\n\n${failures.map((f) => `- ${f}`).join('\n')}`,
  '',
  'Lighthouse on a shared runner varies by a few points: read the deltas, and re-run the job before you decide on a small change.',
];
console.log(out.join('\n'));
process.exit(passed ? 0 : 1);
