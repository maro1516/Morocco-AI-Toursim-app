import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

// MSJ-501: business. never flashes the pre-rendered traveller page and never shows the traveller title.
const boot = fs.readFileSync('public/space-boot.js', 'utf8');

function runBoot(hostname: string) {
  const classes = new Set<string>();
  const doc = { title: 'Morocco Trip Planner | Morocco AI Tour', documentElement: { classList: { add: (c: string) => classes.add(c) } } };
  new Function('location', 'document', boot)({ hostname }, doc);
  return { classes, title: doc.title };
}

describe('business host boot (MSJ-501)', () => {
  it('marks business. and business.pp. before the first paint and gives them the business title', () => {
    for (const host of ['business.moroccoaitour.com', 'business.pp.moroccoaitour.com']) {
      const r = runBoot(host);
      expect(r.classes.has('business-host')).toBe(true);
      expect(r.title).toBe('Business travel | Morocco AI Tour');
    }
  });

  it('leaves the traveller site and the other spaces as they are', () => {
    for (const host of ['moroccoaitour.com', 'www.moroccoaitour.com', 'pp.moroccoaitour.com', 'partner.moroccoaitour.com', 'business.example.com']) {
      const r = runBoot(host);
      expect(r.classes.size).toBe(0);
      expect(r.title).toBe('Morocco Trip Planner | Morocco AI Tour');
    }
  });

  it('loads the boot file in <head> as a same-origin script (the CSP forbids inline scripts) and hides #root until the app mounts', () => {
    const html = fs.readFileSync('index.html', 'utf8');
    expect(html.indexOf('<script src="/space-boot.js"></script>')).toBeGreaterThan(-1);
    expect(html.indexOf('<script src="/space-boot.js"></script>')).toBeLessThan(html.indexOf('</head>'));
    expect(fs.readFileSync('index.css', 'utf8')).toContain('html.business-host:not([data-app="mounted"]) #root { visibility: hidden; }');
  });
});
