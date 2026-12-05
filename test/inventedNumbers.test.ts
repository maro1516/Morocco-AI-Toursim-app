import { describe, it, expect } from 'vitest';
import { findInventedNumbers, INVENTED_NUMBER_PATTERNS } from '../scripts/invented-numbers.mjs';

// Failure library (MSJ-305): text that once reached a public page, or would break the "no invented numbers" rule.
// Add a row for every new case found by the crawl.
const MUST_FAIL: { name: string; text: string; id: string }[] = [
  { name: 'balloon seed price (MSJ-297)', text: 'Hot Air Balloon over Marrakech from $220', id: 'dollar-amount' },
  { name: 'food tour teaser (MSJ-297)', text: 'Street food walk · from $65', id: 'from-price' },
  { name: 'dirham product price (MSJ-297)', text: 'Argan oil 120 MAD', id: 'mad-amount' },
  { name: 'euro price', text: 'Desert camp €89', id: 'euro-amount' },
  { name: 'per-person price', text: 'Cooking class 45 per person', id: 'per-person' },
  { name: 'payment wording (MSJ-186)', text: 'Total due today', id: 'total-due' },
  { name: 'invented rating (MSJ-303)', text: 'Riad Yasmine 4.8 ★', id: 'star-rating' },
  { name: 'rating out of 5 (MSJ-303)', text: 'Rated 4.9/5 by guests', id: 'star-rating' },
  { name: 'review count (MSJ-303)', text: 'Riad Yasmine (128 reviews)', id: 'review-count' },
  { name: 'trust badge (MSJ-303)', text: 'Excellent · TrustScore 4.7', id: 'trust-badge' },
  { name: 'tripadvisor badge', text: 'Featured on Tripadvisor', id: 'trust-badge' },
  { name: 'availability badge', text: 'Limited availability this week', id: 'availability' },
  { name: 'scarcity count', text: 'Only 2 rooms left', id: 'availability' },
  { name: 'invented user count', text: 'Join 10,000+ happy travellers', id: 'social-proof' },
];

const MUST_PASS: { name: string; text: string; path?: string }[] = [
  { name: 'price on request', text: 'Hot Air Balloon · Price on request' },
  { name: 'trip length and city count', text: 'Your trip: 3 cities · 7 days · See route' },
  { name: 'distances and times', text: 'Marrakech to Fes 530 km, about 7 h by road' },
  { name: 'passport stamps', text: 'My Morocco passport: 2 of 15 stamps' },
  { name: 'group size limit', text: 'Up to 8 travellers max' },
  { name: 'party-size picker (crawl false positive 2026-12-04)', text: 'Pick dates − 2 travellers + No dates yet' },
  { name: 'years and altitude', text: 'Founded in 1070, Toubkal rises to 4167 m' },
  { name: 'subscription prices on /pricing (MSJ-196)', text: 'Riad 190 MAD/month', path: '/pricing' },
  { name: 'request wording', text: 'Send requests · the partner confirms the price' },
];

describe('invented numbers on rendered pages (MSJ-305)', () => {
  it.each(MUST_FAIL)('flags $name', ({ text, id }) => {
    const hits = findInventedNumbers(text, '/destinations');
    expect(hits.map((h: { id: string }) => h.id)).toContain(id);
  });

  it.each(MUST_PASS)('allows $name', ({ text, path }) => {
    expect(findInventedNumbers(text, path ?? '/')).toEqual([]);
  });

  it('the /pricing allow-list covers prices only, never ratings or reviews', () => {
    const ids = findInventedNumbers('Agency 490 MAD/month · 4.9/5 · 300 reviews', '/pricing').map((h: { id: string }) => h.id);
    expect(ids).not.toContain('mad-amount');
    expect(ids).toEqual(expect.arrayContaining(['star-rating', 'review-count']));
  });

  it('every pattern row is documented and covered by a failing case', () => {
    for (const row of INVENTED_NUMBER_PATTERNS) {
      expect(row.why.length).toBeGreaterThan(5);
      expect(MUST_FAIL.some((c) => c.id === row.id)).toBe(true);
    }
  });

  it('reports the matched text with its context', () => {
    const [hit] = findInventedNumbers('Camel trek at sunset from $45 per camel', '/sahara');
    expect(hit.context).toContain('Camel trek');
  });
});
