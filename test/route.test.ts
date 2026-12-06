import { describe, it, expect } from 'vitest';
import { parsePath, pathFor } from '../services/route';
import { slugify } from '../services/slug';
import { secondaryNav } from '../services/navigation';

describe('routes', () => {
  it('parses and builds public URLs', () => {
    expect(parsePath('/destinations/fes')).toEqual({ tab: 'destinations', city: 'fes' });
    expect(parsePath('/destinations/')).toEqual({ tab: 'destinations', city: undefined });
    expect(parsePath('/guides/sahara-desert-trip')).toEqual({ tab: 'guide', guide: 'sahara-desert-trip' });
    expect(parsePath('/guides')).toEqual({ tab: 'guides' });
    expect(parsePath('/privacy')).toEqual({ tab: 'privacy' });
    expect(parsePath('/unknown/page')).toEqual({ tab: 'notfound' }); // MSJ-165: no soft 404
    expect(pathFor('destinations', { city: 'fes' })).toBe('/destinations/fes');
    expect(pathFor('planner')).toBe('/planner'); // own address since MSJ-171/168
    expect(parsePath('/map')).toEqual({ tab: 'map' }); // MSJ-209
    expect(pathFor('map')).toBe('/map');
  });
  it('makes stable slugs', () => {
    expect(slugify('Fès')).toBe('fes');
    expect(slugify('Aït Ben Haddou')).toBe('ait-ben-haddou');
  });
  it('shows company tools only to company roles', () => {
    const titles = (role: any, signed: boolean) => secondaryNav(role, signed).map((g) => g.title);
    expect(titles('user', false)).toEqual(['Travel']);
    expect(titles('employee', true)).toEqual(['Travel', 'Business travel', 'Account']);
    expect(titles('user', true)).toEqual(['Travel', 'Account']);
  });
});

describe('faq route', () => {
  it('has its own address', async () => {
    const { parsePath: parse, pathFor: path } = await import('../services/route');
    expect(parse('/faq')).toEqual({ tab: 'faq' });
    expect(path('faq')).toBe('/faq');
  });
});

describe('broken links (MSJ-165)', () => {
  it('unknown paths are "not found", not the home page', async () => {
    const { parsePath: parse } = await import('../services/route');
    expect(parse('/')).toEqual({ tab: 'home' });
    expect(parse('/this-page-does-not-exist-404-check')).toEqual({ tab: 'notfound' });
    expect(parse('/manifest.json')).toEqual({ tab: 'notfound' });
    expect(parse('/destinations/a/b')).toEqual({ tab: 'notfound' });
    expect(parse('/sahara')).toEqual({ tab: 'sahara' });
    expect(parse('/destinations/merzouga')).toEqual({ tab: 'destinations', city: 'merzouga' });
  });
});

describe('role-gated screens (MSJ-157)', () => {
  it('company tools and prototypes cannot be opened by travellers or visitors', async () => {
    const { canOpen, secondaryNav } = await import('../services/navigation');
    for (const tab of ['spend', 'wallet', 'cards', 'vat', 'policy', 'eco', 'carbon', 'admin', 'audit', 'plan', 'profiles']) {
      expect(canOpen(tab, 'user', true), tab).toBe(false);
      expect(canOpen(tab, undefined, false), tab).toBe(false);
    }
    expect(canOpen('spend', 'finance_manager', true)).toBe(true);
    expect(canOpen('planner', undefined, false)).toBe(true);
    const visitorItems = secondaryNav(undefined, false).flatMap((g) => g.items.map((i) => i.id));
    // MSJ-291: visitors no longer see "View as a profile".
    expect(visitorItems).toEqual(['builder', 'roadmap', 'sahara', 'kit']); // MSJ-389: builder moved to More
  });
});

describe('admin-only internal tools (MSJ-291)', () => {
  const ADMIN = ['admin.console', 'admin.audit', 'iam.read', 'iam.manage', 'business_plan.read', 'business_plan.edit', 'view_as.use', 'preview.features'];
  it('business plan and view as open only with the admin permissions of the real account', async () => {
    const { canOpen, secondaryNav } = await import('../services/navigation');
    expect(canOpen('plan', 'admin', true, 'admin', ADMIN)).toBe(true);
    expect(canOpen('profiles', 'admin', true, 'admin', ADMIN)).toBe(true);
    expect(canOpen('carbon', 'admin', true, 'admin', ADMIN)).toBe(true);
    expect(secondaryNav('admin', true, 'admin', ADMIN).map((g) => g.title)).toEqual(['Travel', 'Business travel', 'In preview', 'Company', 'Account']);
    // A role name alone (e.g. a demo "admin" profile) opens nothing without the permissions.
    for (const tab of ['plan', 'profiles', 'eco', 'carbon', 'audit']) {
      expect(canOpen(tab, 'admin', true, 'user', []), tab).toBe(false);
      expect(canOpen(tab, 'admin', false, undefined, []), tab).toBe(false);
    }
    const demoItems = secondaryNav('admin', true, 'user', []).flatMap((g) => g.items.map((i) => i.id));
    expect(demoItems).toContain('cards');
    for (const id of ['admin', 'audit', 'plan', 'profiles']) expect(demoItems).not.toContain(id);
  });
  it('the admin keeps internal tools while viewing as another role', async () => {
    const { canOpen, secondaryNav } = await import('../services/navigation');
    expect(canOpen('plan', 'employee', true, 'admin', ADMIN)).toBe(true);
    expect(canOpen('profiles', 'employee', true, 'admin', ADMIN)).toBe(true);
    expect(secondaryNav('employee', true, 'admin', ADMIN).flatMap((g) => g.items.map((i) => i.id))).toContain('profiles');
  });
});
