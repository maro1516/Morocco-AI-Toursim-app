import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

// The service worker re-fetches map tiles itself, and fetches from a worker obey connect-src,
// not img-src. Without the tile host in connect-src every tile fails once the worker controls
// the page (found by the production crawl, MSJ-288).
describe('CSP and service worker', () => {
  it('connect-src allows every cross-origin host the service worker fetches', () => {
    const fb = JSON.parse(fs.readFileSync('firebase.json', 'utf8'));
    const csp: string = fb.hosting.headers.flatMap((h: { headers: { key: string; value: string }[] }) => h.headers)
      .find((x: { key: string }) => x.key === 'Content-Security-Policy').value;
    const connect = csp.split(';').map((d) => d.trim()).find((d) => d.startsWith('connect-src'))!;
    const sw = fs.readFileSync('public/service-worker.js', 'utf8');
    const img = csp.split(';').map((d) => d.trim()).find((d) => d.startsWith('img-src'))!;
    expect(sw).toMatch(/basemaps\\\.cartocdn\\\.com/);
    expect(connect).toContain('https://*.basemaps.cartocdn.com');
    // MSJ-505: OpenStreetMap tiles are the fallback when no CARTO key is set.
    expect(sw).toMatch(/tile\\\.openstreetmap\\\.org/);
    expect(connect).toContain('https://tile.openstreetmap.org');
    // The keyed CARTO URL uses the bare host, which *.basemaps.cartocdn.com does not cover.
    expect(connect).toMatch(/(^| )https:\/\/basemaps\.cartocdn\.com( |$)/);
    expect(img).toMatch(/(^| )https:\/\/basemaps\.cartocdn\.com( |$)/);
    expect(img).toContain('https://tile.openstreetmap.org');
  });
});
