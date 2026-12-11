import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { BRAND, HOME_TITLE, pageTitle } from '../services/brand';

const read = (p: string) => fs.readFileSync(p, 'utf8');

describe('brand (MSJ-164)', () => {
  it('one name in the page head, the manifest and the code', () => {
    const html = read('index.html');
    const manifest = JSON.parse(read('public/manifest.webmanifest'));
    expect(BRAND).toBe('Morocco AI Tour');
    expect(html).toContain(`<meta name="apple-mobile-web-app-title" content="${BRAND}" />`);
    expect(html).toContain(`<meta property="og:site_name" content="${BRAND}" />`);
    expect(html).toMatch(/<html lang="en">/);
    expect(manifest.name).toBe(BRAND);
    expect(manifest.short_name).toBe(BRAND);
  });
  it('titles end with "| Morocco AI Tour", the home title included', () => {
    expect(HOME_TITLE).toBe('Morocco Trip Planner: Medinas, Riads and Sahara | Morocco AI Tour');
    // SEO-02: Google cuts titles past ~65 characters; the home title is the one that matters most.
    expect(HOME_TITLE.length).toBeLessThanOrEqual(65);
    expect(pageTitle('FAQ')).toBe('FAQ | Morocco AI Tour');
    expect(read('index.html')).toContain(`<title>${HOME_TITLE}</title>`);
  });
  it('no "Morocco Tour" or "TravelTour" left in source or public files', () => {
    const files = ['index.html', 'public/manifest.webmanifest', ...fs.readdirSync('components').filter((f) => f.endsWith('.tsx')).map((f) => `components/${f}`)];
    for (const f of files) expect(read(f), f).not.toMatch(/Morocco Tour\b|TravelTour/i);
  });
});
