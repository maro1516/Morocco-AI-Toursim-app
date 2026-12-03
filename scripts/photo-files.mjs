// Every Wikimedia Commons file the site shows, with where it is used. Shared by
// photo-credits.mjs and the build (the /credits page).
import fs from 'node:fs';

const read = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const fileOf = (url) => {
  const m = url?.match(/Special:FilePath\/([^?]+)/);
  return m ? decodeURIComponent(m[1]) : null;
};

export function listCommonsFiles() {
  const used = new Map();
  const add = (url, where) => {
    const file = fileOf(url);
    if (!file) return;
    if (!used.has(file)) used.set(file, { file, url, usedFor: [] });
    used.get(file).usedFor.push(where);
  };
  for (const c of read('data/morocco.json')) {
    add(c.image, c.name);
    for (const p of c.places ?? []) add(p.image, `${p.name} (${c.name})`);
  }
  for (const g of read('data/guides.json')) add(g.image, `Guide: ${g.title}`);
  // Theme photos in data/photos.ts: commonsPhoto('<file>')
  const src = fs.readFileSync('data/photos.ts', 'utf8');
  for (const [, key, file] of src.matchAll(/(\w+):\s*commonsPhoto\('([^']+)'/g)) add(`Special:FilePath/${file}`, `Theme: ${key}`);
  return [...used.values()].sort((a, b) => a.file.localeCompare(b.file));
}
