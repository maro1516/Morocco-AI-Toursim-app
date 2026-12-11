import { describe, it, expect, beforeEach } from 'vitest';
import {
  stepsFor, nightsBetween, estimateOnSite, ensureToken, verifyToken, buildMagicLink, parseMyBookingsParams, MY_BOOKINGS_COPY,
} from '../services/myBookings';
import { emptyForm } from '../services/bookingRequest';

beforeEach(() => {
  const store: Record<string, string> = {};
  (globalThis as any).window = { localStorage: { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; } } };
});

const record = (over: any = {}): any => ({
  id: 'REQ-1', createdAt: '2027-01-01T00:00:00Z', status: 'pending', lang: 'en',
  source: { kind: 'riad', id: 'r1', name: 'Riad A', city: 'Fes', price: 100, priceVerified: true },
  items: [{ id: 'r1', name: 'Riad A', type: 'riad', city: 'Fes' }],
  form: { ...emptyForm(), startDate: '2027-03-10', endDate: '2027-03-13', guests: 2 },
  ...over,
});

describe('stepsFor', () => {
  it('pending waits on the host', () => {
    expect(stepsFor('pending').map(s => s.state)).toEqual(['done', 'current', 'todo']);
  });
  it('approved waits on the traveler, confirmed is complete', () => {
    expect(stepsFor('approved').map(s => s.state)).toEqual(['done', 'done', 'current']);
    expect(stepsFor('confirmed').map(s => s.state)).toEqual(['done', 'done', 'done']);
  });
});

describe('nightsBetween and estimate', () => {
  it('counts nights and rejects bad ranges', () => {
    expect(nightsBetween('2027-03-10', '2027-03-13')).toBe(3);
    expect(nightsBetween('2027-03-13', '2027-03-10')).toBe(0);
    expect(nightsBetween('', '2027-03-10')).toBe(0);
  });
  it('riad estimate is price x nights', () => {
    expect(estimateOnSite(record())).toBe(300);
  });
  it('experience estimate is price x guests, null without a price', () => {
    expect(estimateOnSite(record({ source: { kind: 'experience', price: 50, priceVerified: true } }))).toBe(100);
    expect(estimateOnSite(record({ source: { kind: 'experience', price: 50 } }))).toBeNull(); // MSJ-297: seed price
    expect(estimateOnSite(record({ source: { kind: 'trip' } }))).toBeNull();
  });
});

describe('private link', () => {
  it('token is stable per request and verifies only itself', () => {
    const t = ensureToken('REQ-1');
    expect(ensureToken('REQ-1')).toBe(t);
    expect(verifyToken('REQ-1', t)).toBe(true);
    expect(verifyToken('REQ-1', 'nope')).toBe(false);
    expect(verifyToken('REQ-2', t)).toBe(false);
    expect(verifyToken('REQ-1', undefined)).toBe(false);
  });
  it('link round-trips through the parser', () => {
    const link = buildMagicLink('https://x.test', 'REQ-1');
    const parsed = parseMyBookingsParams(link.slice(link.indexOf('?')));
    expect(parsed.open).toBe(true);
    expect(parsed.ref).toBe('REQ-1');
    expect(verifyToken(parsed.ref!, parsed.token)).toBe(true);
  });
  it('ignores other views', () => {
    expect(parseMyBookingsParams('?category=riads').open).toBe(false);
  });
});

describe('copy', () => {
  it('has every language with all step labels', () => {
    for (const l of ['en', 'fr', 'ar'] as const) {
      expect(MY_BOOKINGS_COPY[l].steps.requested).toBeTruthy();
      expect(MY_BOOKINGS_COPY[l].steps.approval).toBeTruthy();
      expect(MY_BOOKINGS_COPY[l].steps.confirmed).toBeTruthy();
    }
  });
});
