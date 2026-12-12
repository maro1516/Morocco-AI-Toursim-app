// ADR-019 step 2: admin., partner., driver. and business.moroccoaitour.com (and the same under pp.) map onto the role
// spaces' paths, and the session and privacy choice are shared with the site through cookies on its domain.
import { describe, it, expect, afterEach } from 'vitest';
import fs from 'node:fs';
import { hostSpace, siteOf, toAppPath, toBrowserUrl } from '../services/spaceHost';
import { cookieDomainFor, sharedStorage, readShared } from '../services/sharedStorage';
import { parsePath } from '../services/route';

const clearCookies = () => {
  for (const c of document.cookie.split('; ')) if (c) document.cookie = `${c.split('=')[0]}=; Path=/; Max-Age=0`;
};
afterEach(() => { clearCookies(); localStorage.clear(); });

describe('role subdomains', () => {
  it('recognises the space hosts of production and preprod only', () => {
    expect(hostSpace('admin.moroccoaitour.com')).toEqual({ space: 'admin', site: 'moroccoaitour.com' });
    expect(hostSpace('Driver.pp.moroccoaitour.com')).toEqual({ space: 'driver', site: 'pp.moroccoaitour.com' });
    for (const h of ['moroccoaitour.com', 'www.moroccoaitour.com', 'pp.moroccoaitour.com', 'admin.example.com',
      'evil-admin.moroccoaitour.com', 'admin.moroccoaitour.com.evil.io', 'moroccoaitour.vercel.app', 'localhost']) {
      expect(hostSpace(h), h).toBeUndefined();
    }
    expect(siteOf('business.moroccoaitour.com')).toBe('moroccoaitour.com');
    expect(siteOf('pp.moroccoaitour.com')).toBe('pp.moroccoaitour.com');
    expect(siteOf('moroccoaitour.com.evil.io')).toBeUndefined();
  });

  it('maps a subdomain address onto its space', () => {
    expect(toAppPath('/', 'admin.moroccoaitour.com')).toBe('/admin');
    expect(toAppPath('/leads', 'admin.moroccoaitour.com')).toBe('/admin/leads');
    expect(toAppPath('/admin/leads', 'admin.moroccoaitour.com')).toBe('/admin/leads');
    expect(toAppPath('/manage', 'partner.pp.moroccoaitour.com')).toBe('/partner/manage');
    expect(toAppPath('/spend', 'business.moroccoaitour.com')).toBe('/business/spend');
    expect(toAppPath('/leads', 'moroccoaitour.com')).toBe('/leads');
    expect(parsePath(toAppPath('/', 'driver.moroccoaitour.com'))).toEqual({ tab: 'admin' });
    expect(parsePath(toAppPath('/audit', 'admin.moroccoaitour.com'))).toEqual({ tab: 'audit' });
  });

  it('keeps a space on its host and sends everything else to the right host', () => {
    expect(toBrowserUrl('/admin', 'admin.moroccoaitour.com')).toEqual({ url: '/', external: false });
    expect(toBrowserUrl('/admin/leads?x=1', 'admin.moroccoaitour.com')).toEqual({ url: '/leads?x=1', external: false });
    expect(toBrowserUrl('/partner/manage', 'admin.moroccoaitour.com'))
      .toEqual({ url: 'https://partner.moroccoaitour.com/manage', external: true });
    expect(toBrowserUrl('/planner', 'driver.pp.moroccoaitour.com'))
      .toEqual({ url: 'https://pp.moroccoaitour.com/planner', external: true });
    expect(toBrowserUrl('/partner/review', 'partner.moroccoaitour.com'))
      .toEqual({ url: 'https://moroccoaitour.com/partner/review', external: true });
    expect(toBrowserUrl('/admin', 'moroccoaitour.com')).toEqual({ url: '/admin', external: false });
  });
});

describe('shared sign-in storage', () => {
  it('shares cookies with the subdomains of the right site only', () => {
    expect(cookieDomainFor('admin.moroccoaitour.com')).toBe('.moroccoaitour.com');
    expect(cookieDomainFor('www.moroccoaitour.com')).toBe('.moroccoaitour.com');
    expect(cookieDomainFor('admin.pp.moroccoaitour.com')).toBe('.pp.moroccoaitour.com');
    expect(cookieDomainFor('localhost')).toBeUndefined();
    expect(cookieDomainFor('moroccoaitour.vercel.app')).toBeUndefined();
  });

  it('splits a long session into parts and reads it back whole', () => {
    const store = sharedStorage(undefined); // jsdom runs on localhost: no Domain attribute
    const session = JSON.stringify({ access_token: 'a'.repeat(5000), refresh_token: 'r', user: { email: 'x@y.z' } });
    store.setItem('sb-test-auth-token', session);
    expect(document.cookie).toContain('sb-test-auth-token.1=');
    expect(store.getItem('sb-test-auth-token')).toBe(session);
    store.setItem('sb-test-auth-token', 'short');
    expect(document.cookie).not.toContain('sb-test-auth-token.1=');
    expect(store.getItem('sb-test-auth-token')).toBe('short');
    store.removeItem('sb-test-auth-token');
    expect(store.getItem('sb-test-auth-token')).toBeNull();
  });

  it('moves an older localStorage session into the cookies once, so a sign-out elsewhere sticks', () => {
    localStorage.setItem('sb-test-auth-token', '{"old":true}');
    const store = sharedStorage(undefined);
    expect(store.getItem('sb-test-auth-token')).toBe('{"old":true}');
    expect(localStorage.getItem('sb-test-auth-token')).toBeNull();
    expect(readShared('sb-test-auth-token')).toBe('{"old":true}');
    store.removeItem('sb-test-auth-token');
    expect(store.getItem('sb-test-auth-token')).toBeNull();
  });
});

describe('hosting', () => {
  it('serves the app shell on Firebase for every screen address a role subdomain uses', () => {
    // Firebase Hosting cannot rewrite by host, so admin.…/leads arrives as /leads: each such path loads the app shell.
    const firebase = JSON.parse(fs.readFileSync('firebase.json', 'utf8'));
    const rewrites = firebase.hosting.rewrites as { source: string; destination: string }[];
    const paths = ['leads', 'audit', 'plan', 'profiles', 'eco', 'carbon', 'manage',
      'spend', 'events', 'vat', 'cards', 'team', 'policy', 'wallet', 'flight'];
    for (const p of paths) expect(rewrites.find((r) => r.source === `/${p}`)?.destination, p).toBe('/app-shell.html');
    // Each of them is a real screen in at least one space.
    for (const p of paths) {
      const ok = (['admin', 'partner', 'business'] as const).some((s) => parsePath(toAppPath(`/${p}`, `${s}.moroccoaitour.com`)).tab !== 'notfound');
      expect(ok, p).toBe(true);
    }
  });

  it('serves the app shell on every role subdomain on Vercel', () => {
    const vercel = JSON.parse(fs.readFileSync('vercel.json', 'utf8'));
    const rule = vercel.rewrites[0];
    expect(rule.destination).toBe('/app-shell.html');
    const re = new RegExp(rule.has[0].value);
    for (const h of ['admin.moroccoaitour.com', 'partner.moroccoaitour.com', 'driver.pp.moroccoaitour.com', 'business.moroccoaitour.com']) {
      expect(re.test(h), h).toBe(true);
    }
    for (const h of ['moroccoaitour.com', 'pp.moroccoaitour.com', 'admin.moroccoaitour.com.evil.io']) expect(re.test(h), h).toBe(false);
    // The subdomains are not production hosts, so they get X-Robots-Tag noindex like every private screen.
    const prodHosts = new RegExp(vercel.headers.at(-1).missing[0].value);
    expect(prodHosts.test('admin.moroccoaitour.com')).toBe(false);
  });
});
