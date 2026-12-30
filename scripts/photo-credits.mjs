// MSJ-158: author and licence for every Wikimedia Commons photo the site shows.
// Usage (needs access to commons.wikimedia.org):  npm run photo-credits
// Writes data/photo-credits.json: { "<File name>": { author, licence, licenceUrl, filePage, directUrl, width, height } }.
// width/height (SEO-11) give the share image's og:image:width and og:image:height in scripts/prerender.mjs.
// Fails (exit 1) if a photo's licence is not CC0, CC BY, CC BY-SA or public domain: replace that photo.
import fs from 'node:fs';
import { listCommonsFiles } from './photo-files.mjs';

const API = 'https://commons.wikimedia.org/w/api.php';
const ALLOWED = /^(CC0|CC BY(-SA)? \d(\.\d)?( [A-Z]{2,})?|CC BY(-SA)?|Public domain|PD.*)$/i;
const strip = (html = '') => html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

const files = listCommonsFiles().map((f) => f.file);
const out = {};
const rejected = [];
const missing = [];
for (let i = 0; i < files.length; i += 50) {
  const batch = files.slice(i, i + 50);
  const url = `${API}?action=query&format=json&prop=imageinfo&iiprop=url|size|extmetadata&iiextmetadatafilter=Artist|LicenseShortName|LicenseUrl&titles=${encodeURIComponent(batch.map((f) => `File:${f.replace(/_/g, ' ')}`).join('|'))}`;
  const res = await fetch(url, { headers: { 'User-Agent': 'MoroccoAITour/1.0 (support@moroccoaitour.com)' } });
  if (!res.ok) throw new Error(`Commons API ${res.status}`);
  const data = await res.json();
  for (const page of Object.values(data.query.pages)) {
    const file = page.title.replace(/^File:/, '').replace(/ /g, '_');
    const info = page.imageinfo?.[0];
    if (!info) { missing.push(file); continue; }
    const m = info.extmetadata ?? {};
    const licence = strip(m.LicenseShortName?.value);
    const entry = { author: strip(m.Artist?.value) || 'Unknown author', licence, licenceUrl: m.LicenseUrl?.value ?? '', filePage: info.descriptionurl, directUrl: info.url, width: info.width, height: info.height };
    if (!ALLOWED.test(licence)) rejected.push(`${file}: ${licence || 'no licence'}`);
    out[file] = entry;
  }
}
fs.writeFileSync('data/photo-credits.json', JSON.stringify(out, null, 2) + '\n');
console.log(`photo credits: ${Object.keys(out).length} of ${files.length} files`);
if (missing.length) console.error(`missing on Commons (replace these):\n  ${missing.join('\n  ')}`);
if (rejected.length) console.error(`licence not allowed (replace these):\n  ${rejected.join('\n  ')}`);
process.exit(missing.length || rejected.length ? 1 : 0);
