// ADR-019 step 3: the driver, partner and business subdomains show only their own screens; the admin subdomain and
// the main site keep the full menu and console for now.
import { describe, it, expect } from 'vitest';
import { consoleTabsFor, primaryNavFor, scopeNavToSpace, secondaryNav, travellerFeaturesOn, PRIMARY_NAV } from '../services/navigation';
import { spaceOfPath } from '../services/route';
import { toAppPath } from '../services/spaceHost';

const ADMIN_TABS = ['overview', 'insights', 'users', 'companies', 'bookings', 'applications', 'images', 'chauffeurs', 'iam', 'leads', 'agents'];
const ids = (groups: ReturnType<typeof secondaryNav>) => groups.flatMap((g) => g.items.map((i) => i.id));

describe('role spaces show their own screens', () => {
  it('knows the space of an address, on the main site and on a subdomain', () => {
    expect(spaceOfPath('/admin/leads')).toBe('admin');
    expect(spaceOfPath('/driver')).toBe('driver');
    expect(spaceOfPath('/partner/manage')).toBe('partner');
    expect(spaceOfPath('/business/spend')).toBe('business');
    expect(spaceOfPath(toAppPath('/manage', 'business.moroccoaitour.com'))).toBe('business');
    expect(spaceOfPath('/partner/review')).toBeUndefined();
    expect(spaceOfPath('/destinations')).toBeUndefined();
  });

  it('keeps the admin-only console tabs in the admin space', () => {
    expect(consoleTabsFor('admin', ADMIN_TABS)).toEqual(ADMIN_TABS);
    expect(consoleTabsFor(undefined, ADMIN_TABS)).toEqual(ADMIN_TABS);
    expect(consoleTabsFor('partner', ADMIN_TABS)).toEqual(['overview', 'bookings', 'images']);
    expect(consoleTabsFor('business', ADMIN_TABS)).toEqual(['overview', 'bookings', 'images']);
    expect(consoleTabsFor('driver', ADMIN_TABS)).toEqual(['chauffeurs']);
  });

  it('shows a chauffeur only their own console, and nothing in another role space', () => {
    expect(consoleTabsFor('driver', ['chauffeur'])).toEqual(['chauffeur']);
    expect(consoleTabsFor('partner', ['chauffeur'])).toEqual([]);
    expect(consoleTabsFor('business', ['chauffeur'])).toEqual([]);
    expect(consoleTabsFor('driver', ['bookings', 'images'])).toEqual([]);
  });

  it('narrows the menu to the space on its subdomain', () => {
    expect(primaryNavFor(undefined)).toBe(PRIMARY_NAV);
    expect(primaryNavFor('admin')).toBe(PRIMARY_NAV);
    for (const s of ['driver', 'partner'] as const) expect(primaryNavFor(s)).toEqual([]);
    expect(primaryNavFor('business').map((i) => i.id)).toEqual(['spend', 'events', 'team', 'policy']);

    expect(ids(scopeNavToSpace(secondaryNav('chauffeur', true, 'chauffeur'), 'driver'))).toEqual(['profile', 'admin']);
    const partner = ids(scopeNavToSpace(secondaryNav('hotel_manager', true, 'hotel_manager'), 'partner'));
    expect(partner).toContain('admin');
    expect(partner).not.toContain('roadmap');
    expect(partner).not.toContain('dashboard');
    const business = ids(scopeNavToSpace(secondaryNav('travel_manager', true, 'travel_manager'), 'business'));
    expect(business).toEqual(['vat', 'cards', 'wallet', 'flight', 'profile', 'admin']);
    expect(business).not.toContain('sahara');
  });

  it('leaves the main site and the admin subdomain menu as it was', () => {
    const groups = secondaryNav('travel_manager', true, 'travel_manager');
    expect(scopeNavToSpace(groups, undefined)).toBe(groups);
    expect(scopeNavToSpace(groups, 'admin')).toBe(groups);
  });

  it('keeps business. apart from the traveller experience', () => {
    expect(travellerFeaturesOn('business')).toBe(false);
    for (const s of [undefined, 'admin', 'partner', 'driver'] as const) expect(travellerFeaturesOn(s)).toBe(true);
    const business = [...primaryNavFor('business'), ...scopeNavToSpace(secondaryNav('employee', true, 'employee'), 'business').flatMap((g) => g.items)].map((i) => i.id);
    for (const id of PRIMARY_NAV.map((i) => i.id).concat(['roadmap', 'sahara', 'kit', 'dashboard'])) expect(business).not.toContain(id);
  });
});
