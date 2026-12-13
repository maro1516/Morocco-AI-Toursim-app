#!/usr/bin/env node
// Generates vercel.json from firebase.json so both hosts serve the same rewrites, cache rules and
// security headers while the site moves from Firebase Hosting to Vercel (MSJ-451).
//   node scripts/vercel-config.mjs          write vercel.json
//   node scripts/vercel-config.mjs --check  exit 1 if vercel.json is out of date (used by the test)
//
// Environments on Vercel (one project, Git-linked):
//   production = branch master  -> `npm run build` (prod Supabase), served at moroccoaitour.com
//   preview    = every other branch, preprod included -> `npm run build:preprod` (preprod Supabase)
// vercel.json is static, so the CSP is chosen by host: the production hosts get the exact Firebase
// CSP (prod Supabase only); every other host (previews, pp.moroccoaitour.com, immutable URLs) also
// allows the preprod Supabase project and is never indexed.
import fs from 'node:fs';

const PROD_REF = 'bdketbmewlhnjbdzlkhb';
const PREPROD_REF = 'enxrdrnxymkzmdregfly';
const PROD_HOSTS = ['moroccoaitour.com', 'www.moroccoaitour.com', 'moroccoaitour.vercel.app'];
// ADR-019 step 2: role subdomains (admin., partner., driver., business., and the same under pp.) all serve the app shell;
// the app maps the host onto the space's paths (services/spaceHost.ts). Files (assets, manifest…) are still served as is.
const SPACE_HOST = '^(admin|partner|driver|business)\\.(pp\\.)?moroccoaitour\\.com$';

// Firebase glob -> Vercel path-to-regexp source. Unknown globs fail loudly instead of drifting.
const GLOBS = {
  '/service-worker.js': '/service-worker.js',
  '**/!(*.*)': '/((?:[^/]+/)*[^/.]*)', // extensionless paths, "/" included
  '**/*.@(html|json|webmanifest)': '/(.*)\\.(html|json|webmanifest)',
  '/assets/**': '/assets/(.*)',
  '**': '/(.*)',
  // SEO-07: private screens (account, booking and host-answer links) carry X-Robots-Tag noindex.
  '/profile': '/profile',
  '/my-bookings': '/my-bookings',
  '/partner/review': '/partner/review',
};

export function buildVercelConfig(firebase) {
  const h = firebase.hosting;
  const source = (glob) => {
    if (!(glob in GLOBS)) throw new Error(`vercel-config: no Vercel mapping for Firebase glob "${glob}"`);
    return GLOBS[glob];
  };
  const headers = h.headers.map((r) => ({ source: source(r.source), headers: r.headers }));
  const csp = h.headers.flatMap((r) => r.headers).find((x) => x.key === 'Content-Security-Policy').value;
  if (!csp.includes(PROD_REF)) throw new Error('vercel-config: prod Supabase missing from firebase.json CSP');
  const nonProdCsp = csp
    .replace(`https://${PROD_REF}.supabase.co`, `https://${PROD_REF}.supabase.co https://${PREPROD_REF}.supabase.co`)
    .replace(`connect-src 'self' https://${PROD_REF}.supabase.co wss://${PROD_REF}.supabase.co`,
      `connect-src 'self' https://${PROD_REF}.supabase.co wss://${PROD_REF}.supabase.co https://${PREPROD_REF}.supabase.co wss://${PREPROD_REF}.supabase.co`);
  if (!nonProdCsp.includes(`wss://${PREPROD_REF}`)) throw new Error('vercel-config: preprod CSP rewrite failed');
  // Later rules win for the same header key: non-production hosts get the wider CSP and noindex.
  headers.push({
    source: '/(.*)',
    missing: [{ type: 'host', value: `^(${PROD_HOSTS.map((x) => x.replace(/\./g, '\\.')).join('|')})$` }],
    headers: [
      { key: 'Content-Security-Policy', value: nonProdCsp },
      { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
    ],
  });
  return {
    $schema: 'https://openapi.vercel.sh/vercel.json',
    framework: null,
    installCommand: 'npm ci',
    buildCommand: 'node scripts/vercel-build.mjs',
    outputDirectory: 'dist',
    cleanUrls: h.cleanUrls === true,
    // SEO-13: no trailingSlash rule, as on Firebase. With `false`, Vercel would redirect /fr/ and /es/ to /fr and /es,
    // while their canonical and hreflang say /fr/ and /es/; the slash form of other pages carries the slashless canonical.
    git: { deploymentEnabled: { main: false } },
    // SEO-07: old addresses (Firebase type 301) are permanent redirects on Vercel too.
    ...(h.redirects?.length ? { redirects: h.redirects.map((r) => ({ source: r.source, destination: r.destination, permanent: r.type === 301 })) } : {}),
    rewrites: [
      { source: '/(.*)', has: [{ type: 'host', value: SPACE_HOST }], destination: '/app-shell.html' },
      ...h.rewrites.map((r) => ({ source: r.source, destination: r.destination })),
    ],
    headers,
  };
}

const isMain = process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop());
if (isMain) {
  const firebase = JSON.parse(fs.readFileSync('firebase.json', 'utf8'));
  const out = JSON.stringify(buildVercelConfig(firebase), null, 2) + '\n';
  if (process.argv.includes('--check')) {
    const cur = fs.existsSync('vercel.json') ? fs.readFileSync('vercel.json', 'utf8') : '';
    if (cur !== out) { console.error('vercel.json is out of date: run node scripts/vercel-config.mjs'); process.exit(1); }
    console.log('vercel.json matches firebase.json');
  } else {
    fs.writeFileSync('vercel.json', out);
    console.log('vercel.json written from firebase.json');
  }
}
