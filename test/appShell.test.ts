import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { APP_SHELL_FILE, appShellHtml } from '../scripts/app-shell.mjs';

// MSJ-484: app-only addresses get a neutral shell, not the pre-rendered English home (its hero flashed for 1-2 s).
type Rewrite = { source: string; destination: string };
const firebase = JSON.parse(fs.readFileSync('firebase.json', 'utf8'));
const vercel = JSON.parse(fs.readFileSync('vercel.json', 'utf8'));
const HOME_HERO = 'Your trip to Morocco';
// The app draws the home page under these two (My Bookings drawer, host answer overlay), so the home HTML is right.
const HOME_OVERLAYS = ['/my-bookings', '/partner/review'];

function checkShell(html: string) {
  expect(html).not.toContain(HOME_HERO);
  expect(html).not.toMatch(/<h1[\s>]/);
  expect(html).toContain('<div id="root">');
  expect(html).toMatch(/<meta name="robots" content="noindex"/);
  expect(html).not.toMatch(/rel="canonical"/);
  expect(html).not.toMatch(/<html lang=/);
}

describe('MSJ-484 app shell for addresses without their own page', () => {
  it('MSJ-484: firebase.json sends every SPA fallback but the home overlays to the shell', () => {
    const rewrites = firebase.hosting.rewrites as Rewrite[];
    for (const src of ['/fr/**', '/es/**', '/profile', '/planner', '/experiences']) {
      expect(rewrites.find((r) => r.source === src)?.destination).toBe(`/${APP_SHELL_FILE}`);
    }
    for (const r of rewrites) {
      expect(r.destination).toBe(HOME_OVERLAYS.includes(r.source) ? '/index.html' : `/${APP_SHELL_FILE}`);
    }
  });

  it('MSJ-484: vercel.json carries the same shell rewrites', () => {
    expect((vercel.rewrites as { has?: unknown }[]).filter((r) => !r.has)).toEqual(firebase.hosting.rewrites);
    expect((vercel.rewrites as Rewrite[]).find((r) => r.source === '/fr/**')?.destination).toBe(`/${APP_SHELL_FILE}`);
  });

  it('MSJ-484: the generator keeps the app root and scripts, drops the home head and body', () => {
    const template = fs.readFileSync('index.html', 'utf8');
    const html = appShellHtml(template, 'Morocco AI Tour');
    checkShell(html);
    expect(html).toContain('<title>Morocco AI Tour</title>');
    expect(html).toContain('<script type="module" src="/index.tsx"></script>');
    expect(html).not.toContain('https://moroccoaitour.com/');
    expect(() => appShellHtml('<html><body></body></html>', 'x')).toThrow(/markers/);
  });

  it.skipIf(!fs.existsSync(`dist/${APP_SHELL_FILE}`))('MSJ-484: the built shell loads the same app bundle as the home page', () => {
    const html = fs.readFileSync(`dist/${APP_SHELL_FILE}`, 'utf8');
    checkShell(html);
    const entry = /<script type="module" crossorigin src="(\/assets\/[^"]+\.js)"><\/script>/.exec(html)?.[1];
    expect(entry).toBeTruthy();
    // The home page adds the same entry through its boot loader (MSJ-232).
    const home = fs.readFileSync('dist/index.html', 'utf8');
    const boot = /<script defer src="(\/assets\/boot-[^"]+\.js)"><\/script>/.exec(home)?.[1];
    expect(boot).toBeTruthy();
    expect(fs.readFileSync(`dist${boot}`, 'utf8')).toContain(JSON.stringify(entry));
    // Same stylesheet as the home page.
    const css = /<link rel="stylesheet" crossorigin href="([^"]+)">/.exec(home)?.[1];
    expect(css).toBeTruthy();
    expect(html).toContain(css);
    // Not a page: neither the page list (sitemap source) nor the sitemap names it.
    expect(fs.readFileSync('dist/pages.json', 'utf8')).not.toContain('app-shell');
    if (fs.existsSync('dist/sitemap.xml')) expect(fs.readFileSync('dist/sitemap.xml', 'utf8')).not.toContain('app-shell');
  });
});
