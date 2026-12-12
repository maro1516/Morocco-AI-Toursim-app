import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildVercelConfig } from '../scripts/vercel-config.mjs';

// MSJ-451: Vercel must serve the same rewrites, cache rules and security headers as Firebase.
type Rule = { source: string; headers: { key: string; value: string }[]; missing?: unknown[] };
const firebase = JSON.parse(fs.readFileSync('firebase.json', 'utf8'));
const vercel = JSON.parse(fs.readFileSync('vercel.json', 'utf8'));

describe('vercel.json mirrors firebase.json', () => {
  it('is regenerated from firebase.json (run node scripts/vercel-config.mjs)', () => {
    expect(vercel).toEqual(JSON.parse(JSON.stringify(buildVercelConfig(firebase))));
  });

  it('keeps every SPA rewrite and clean URLs', () => {
    expect(vercel.cleanUrls).toBe(true);
    // ADR-019 step 2: Vercel adds host-bound rules for the role subdomains (Firebase has no host rules); the rest match.
    expect((vercel.rewrites as { has?: unknown }[]).filter((r) => !r.has)).toEqual(firebase.hosting.rewrites);
  });

  it('production hosts get the exact Firebase security headers', () => {
    const fbAll = (firebase.hosting.headers as Rule[]).find((r) => r.source === '**')!.headers;
    const vAll = (vercel.headers as Rule[]).find((r) => r.source === '/(.*)' && !r.missing)!.headers;
    expect(vAll).toEqual(fbAll);
  });

  it('non-production hosts are noindex and may reach the preprod Supabase, prod hosts may not', () => {
    const rule = (vercel.headers as Rule[]).find((r) => r.missing)!;
    const csp = rule.headers.find((h) => h.key === 'Content-Security-Policy')!.value;
    expect(csp).toContain('wss://enxrdrnxymkzmdregfly.supabase.co');
    expect(rule.headers).toContainEqual({ key: 'X-Robots-Tag', value: 'noindex, nofollow' });
    expect(JSON.stringify(rule.missing)).toContain('moroccoaitour\\\\.com');
    const prodCsp = (vercel.headers as Rule[]).find((r) => r.source === '/(.*)' && !r.missing)!
      .headers.find((h) => h.key === 'Content-Security-Policy')!.value;
    expect(prodCsp).not.toContain('enxrdrnxymkzmdregfly');
  });
});
