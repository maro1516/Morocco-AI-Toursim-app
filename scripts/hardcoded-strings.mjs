// MSJ-205: find user-visible English left in components (JSX text, a few attributes, toast calls).
// Heuristic on purpose: it feeds a ratchet (test/hardcodedStrings.test.ts), not a translation tool.
import fs from 'node:fs';
import path from 'node:path';

const JSX_TEXT = />\s*([A-Z][A-Za-z'’,.!?&:;\- ]{3,}[a-z.!?])\s*</g;
const ATTR = /\b(?:placeholder|aria-label|title|alt)="([A-Z][^"{}]{3,})"/g;
const TOAST = /(?:showNotification|onShowNotification\??\.?|notify)\(\s*['"]([A-Z][^'"]{3,})['"]/g;

/** @returns {string[]} the hard-coded strings found in one source file */
export function scanSource(src) {
  const out = [];
  for (const m of src.matchAll(JSX_TEXT)) if (m[1].trim().split(/\s+/).length >= 2) out.push(m[1].trim());
  for (const m of src.matchAll(ATTR)) out.push(m[1]);
  for (const m of src.matchAll(TOAST)) out.push(m[1]);
  return out;
}

/** Component files the scan covers. */
export function componentFiles(root = '.') {
  const files = ['App.tsx'];
  const walk = (dir) => {
    for (const e of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
      const rel = path.join(dir, e.name);
      if (e.isDirectory()) walk(rel);
      else if (/\.tsx$/.test(e.name) && !/\.test\.tsx$/.test(e.name)) files.push(rel);
    }
  };
  walk('components');
  return files.sort();
}

export function scanAll(root = '.') {
  return Object.fromEntries(componentFiles(root).map((f) => [f, scanSource(fs.readFileSync(path.join(root, f), 'utf8')).length]).filter(([, n]) => n > 0));
}

if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
  const counts = scanAll();
  if (process.argv.includes('--baseline')) {
    fs.writeFileSync('test/fixtures/hardcoded-strings-baseline.json', JSON.stringify(counts, null, 2) + '\n');
  }
  console.log(Object.values(counts).reduce((a, b) => a + b, 0), 'hard-coded strings in', Object.keys(counts).length, 'files');
}
