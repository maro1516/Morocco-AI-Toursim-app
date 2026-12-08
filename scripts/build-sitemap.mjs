// Builds dist/sitemap.xml from dist/pages.json (written by prerender.mjs): every public,
// indexable page, with lastmod = the last commit that changed its content files.
// Pages marked noindex (404, destinations still waiting for notes, MSJ-154) are left out:
// a sitemap should list only pages we ask search engines to index.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const SITE = 'https://moroccoaitour.com';
const DIST = path.resolve('dist');
const pages = JSON.parse(fs.readFileSync(path.join(DIST, 'pages.json'), 'utf8'));
const today = new Date().toISOString().slice(0, 10);
const PRIVATE = /^\/(dashboard|profile|admin|audit|auth|account)/;

/** Last change date of these files: today if any is modified and not committed, else the last commit. */
function lastChange(files) {
  try {
    const dirty = execFileSync('git', ['status', '--porcelain', '--', ...files], { encoding: 'utf8' }).trim();
    if (dirty) return today;
    const d = execFileSync('git', ['log', '-1', '--format=%cs', '--', ...files], { encoding: 'utf8' }).trim();
    return d || today;
  } catch {
    return today; // no git (e.g. a plain copy): fall back to the build date
  }
}

const priority = (u) => (u === '/' ? '1.0' : /^\/(destinations|guides)\/./.test(u) ? '0.8' : u === '/privacy' || u === '/terms' ? '0.3' : u === '/faq' ? '0.5' : '0.7');
const listed = pages.filter((p) => !p.noindex && !PRIVATE.test(p.url));
const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${listed.map((p) => `  <url><loc>${SITE}${p.url}</loc><lastmod>${lastChange(p.sources)}</lastmod><priority>${priority(p.url)}</priority>${(p.alternates ?? []).map((a) => `<xhtml:link rel="alternate" hreflang="${a.lang}" href="${SITE}${a.url}" />`).join('')}</url>`).join('\n')}
</urlset>
`;
fs.writeFileSync(path.join(DIST, 'sitemap.xml'), xml);
console.log(`sitemap: ${listed.length} URLs (${pages.length - listed.length} noindex pages left out)`);
