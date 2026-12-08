#!/usr/bin/env node
// MSJ-386 (epic MSJ-376, zero dead-ends): fail when a <button> can do nothing.
// A button passes when its opening tag has onClick, type="submit", a {...spread} of props, or `disabled`.
// Any other element styled `cursor-pointer` (a clickable-looking card) must have onClick or a {...spread};
// native controls (a, label, summary, input, select, Link) act on their own.
// Run: node scripts/dead-buttons.mjs  (exit 1 and one line per dead button).
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

// dirname() rather than new URL('.'): under vitest+jsdom the global URL is jsdom's.
const root = join(dirname(fileURLToPath(import.meta.url)), '..');

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (p.endsWith('.tsx')) out.push(p);
  }
  return out;
}

/** Returns the opening tag that starts at `start` (handles `>` inside {…} expressions). */
function openingTag(src, start) {
  let depth = 0;
  for (let i = start; i < src.length; i++) {
    const c = src[i];
    if (c === '{') depth++;
    else if (c === '}') depth--;
    else if (c === '>' && depth === 0) return src.slice(start, i + 1);
  }
  return src.slice(start);
}

export function findDeadButtons(files = [...walk(join(root, 'components')), join(root, 'App.tsx')]) {
  const dead = [];
  for (const file of files) {
    const src = readFileSync(file, 'utf8');
    for (const m of src.matchAll(/<button\b/g)) {
      const tag = openingTag(src, m.index);
      if (/\bonClick\b|type=["']submit["']|\{\.\.\.|\bdisabled\b/.test(tag)) continue;
      const line = src.slice(0, m.index).split('\n').length;
      dead.push(`${relative(root, file)}:${line}: ${tag.replace(/\s+/g, ' ').slice(0, 100)}`);
    }
  }
  return dead;
}

const NATIVE = new Set(['a', 'button', 'label', 'summary', 'input', 'select', 'option', 'textarea', 'Link']);

/** MSJ-386 (a): elements that look clickable (`cursor-pointer`) but have no action. */
export function findDeadCards(files = [...walk(join(root, 'components')), join(root, 'App.tsx')]) {
  const dead = [];
  for (const file of files) {
    const src = readFileSync(file, 'utf8');
    for (const m of src.matchAll(/<([A-Za-z][\w.]*)\b/g)) {
      if (NATIVE.has(m[1])) continue;
      const tag = openingTag(src, m.index);
      if (!/cursor-pointer/.test(tag.replace(/disabled:cursor-pointer|group-hover:cursor-pointer/g, ''))) continue;
      if (/\bonClick\b|\{\.\.\./.test(tag)) continue;
      const line = src.slice(0, m.index).split('\n').length;
      dead.push(`${relative(root, file)}:${line}: ${tag.replace(/\s+/g, ' ').slice(0, 100)}`);
    }
  }
  return dead;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const dead = findDeadButtons();
  const cards = findDeadCards();
  if (dead.length || cards.length) {
    console.error(`dead buttons: ${dead.length}, clickable-looking elements without an action: ${cards.length} (MSJ-386: give each an action, or remove it / drop cursor-pointer)`);
    for (const d of [...dead, ...cards]) console.error('  ' + d);
    process.exit(1);
  }
  console.log('dead buttons: 0, dead cards: 0');
}
