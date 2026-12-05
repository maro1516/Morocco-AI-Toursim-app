import { describe, it, expect } from 'vitest';
import { canShowPrice, priceText } from '../services/pricing';
import morocco from '../data/morocco.json';
import { FOOD_EXPERIENCES, RIADS, SAHARA_TREKS, STALLS } from '../constants';

// Failure library: every input that once showed an invented price. Add a row for each new case.
const SEED_CASES: { name: string; item: any }[] = [
  { name: 'Hot Air Balloon seed price', item: { price: 220 } },
  { name: 'Food tour seed price', item: { price: 65 } },
  { name: 'Explicitly unverified', item: { price: 45, priceVerified: false } },
  { name: 'Verified but zero', item: { price: 0, priceVerified: true } },
  { name: 'Verified but missing', item: { priceVerified: true } },
  { name: 'Null item', item: null },
];

describe('pricing (MSJ-297): never show an unverified price', () => {
  it.each(SEED_CASES)('$name shows "Price on request"', ({ item }) => {
    expect(canShowPrice(item)).toBe(false);
    expect(priceText(item, 'Price on request')).toBe('Price on request');
  });

  it('shows a partner-confirmed price', () => {
    expect(priceText({ price: 190, priceVerified: true }, 'Price on request', 'MAD ')).toBe('MAD 190');
  });

  it('no bundled seed record is marked verified', () => {
    const places = (morocco as any[]).flatMap((c: any) => c.places ?? []);
    const all = [...places, ...FOOD_EXPERIENCES, ...RIADS, ...SAHARA_TREKS, ...STALLS.flatMap((s: any) => s.products ?? [])] as any[];
    expect(all.length).toBeGreaterThan(0);
    expect(all.filter((x) => canShowPrice(x))).toEqual([]);
  });
});
