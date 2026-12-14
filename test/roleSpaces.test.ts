// Step 1 of the role-subdomain plan: each role space has its own address (/admin, /partner, /driver, /business),
// with no language prefix; /ar/ joins /fr/ and /es/. Later admin.moroccoaitour.com etc. point at these paths.
import { describe, it, expect, afterEach } from 'vitest';
import fs from 'node:fs';
import { parsePath, pathFor, canonicalPathFor, spaceForRole, spacePathFor, isSpacePath } from '../services/route';
import { setLang } from '../services/i18n';

afterEach(() => { setLang('en'); window.history.replaceState(null, '', '/'); });

describe('role spaces', () => {
  it('maps each role to its space', () => {
    expect(spaceForRole('admin')).toBe('admin');
    expect(spaceForRole('super_admin')).toBe('admin');
    expect(spaceForRole('chauffeur')).toBe('driver');
    for (const r of ['artisan', 'hotel_manager', 'trip_planner', 'agency_manager']) expect(spaceForRole(r)).toBe('partner');
    for (const r of ['employee', 'finance_manager', 'travel_manager']) expect(spaceForRole(r)).toBe('business');
    expect(spaceForRole('user')).toBeUndefined();
    expect(spaceForRole(undefined)).toBeUndefined();
  });

  it('gives the management console the address of the account\'s space', () => {
    expect(pathFor('admin', { role: 'admin' })).toBe('/admin');
    expect(pathFor('admin', { role: 'chauffeur' })).toBe('/driver');
    expect(pathFor('admin', { role: 'hotel_manager' })).toBe('/partner/manage');
    expect(pathFor('admin', { role: 'travel_manager' })).toBe('/business/manage');
    expect(pathFor('admin')).toBe('/admin');
  });

  it('builds and reads every space address', () => {
    expect(pathFor('partner')).toBe('/partner');
    expect(pathFor('leads')).toBe('/admin/leads');
    expect(pathFor('audit')).toBe('/admin/audit');
    expect(pathFor('plan')).toBe('/admin/plan');
    expect(pathFor('spend')).toBe('/business/spend');
    expect(pathFor('flight')).toBe('/business/flight');
    expect(parsePath('/admin')).toEqual({ tab: 'admin' });
    expect(parsePath('/admin/leads')).toEqual({ tab: 'leads' });
    expect(parsePath('/admin/nope')).toEqual({ tab: 'notfound' });
    expect(parsePath('/driver')).toEqual({ tab: 'admin' });
    expect(parsePath('/partner')).toEqual({ tab: 'partner' });
    expect(parsePath('/partner/manage')).toEqual({ tab: 'admin' });
    expect(parsePath('/business')).toEqual({ tab: 'spend' });
    expect(parsePath('/business/vat')).toEqual({ tab: 'vat' });
    expect(parsePath('/business/manage')).toEqual({ tab: 'admin' });
    expect(parsePath('/business/vat/x')).toEqual({ tab: 'notfound' });
  });

  it('keeps the host answer link and public pages as they were', () => {
    expect(parsePath('/partner/review')).toEqual({ tab: 'home' });
    expect(isSpacePath('/partner/review')).toBe(false);
    expect(spacePathFor('planner')).toBeUndefined();
    expect(pathFor('planner')).toBe('/planner');
  });

  it('never puts a language prefix on a space', () => {
    window.history.replaceState(null, '', '/fr/');
    expect(pathFor('partner')).toBe('/partner');
    expect(pathFor('admin', { role: 'admin' })).toBe('/admin');
    window.history.replaceState(null, '', '/partner');
    setLang('fr');
    expect(window.location.pathname).toBe('/partner');
    expect(isSpacePath('/driver')).toBe(true);
  });
});

describe('Arabic address', () => {
  it('reads and keeps /ar like /fr and /es', () => {
    expect(parsePath('/ar/destinations/fes')).toEqual({ tab: 'destinations', city: 'fes' });
    window.history.replaceState(null, '', '/ar/guides');
    expect(pathFor('destinations')).toBe('/ar/destinations');
  });

  it('points /ar canonicals to the English page until the Arabic home is pre-rendered', () => {
    window.history.replaceState(null, '', '/ar/');
    expect(canonicalPathFor('home')).toBe('/');
    window.history.replaceState(null, '', '/ar/planner');
    expect(canonicalPathFor('planner')).toBe('/planner');
  });

  it('writes /ar into the address when Arabic is picked', () => {
    window.history.replaceState(null, '', '/planner');
    setLang('ar');
    expect(window.location.pathname).toBe('/ar/planner');
  });
});

describe('hosting', () => {
  it('serves every space and /ar/ the noindex app shell, on Firebase and Vercel', () => {
    const firebase = JSON.parse(fs.readFileSync('firebase.json', 'utf8'));
    const vercel = JSON.parse(fs.readFileSync('vercel.json', 'utf8'));
    for (const rewrites of [firebase.hosting.rewrites, vercel.rewrites] as { source: string; destination: string }[][]) {
      for (const src of ['/ar/**', '/admin', '/admin/**', '/driver', '/business', '/business/**', '/partner', '/partner/manage']) {
        expect(rewrites.find((r) => r.source === src)?.destination, src).toBe('/app-shell.html');
      }
      // The host answer link keeps the home page under its overlay, and comes before /partner rules.
      expect(rewrites.findIndex((r) => r.source === '/partner/review')).toBeLessThan(rewrites.findIndex((r) => r.source === '/partner'));
    }
  });
});
