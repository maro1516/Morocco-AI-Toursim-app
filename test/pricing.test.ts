import { describe, it, expect } from 'vitest';
import { canShowPrice, confirmedPrice, priceText } from '../services/pricing';
import { estimateOnSite } from '../services/myBookings';
import { tripSubtotal } from '../services/tripDraft';
import { checkBookingCompliance } from '../services/travelPolicyService';
import morocco from '../data/morocco.json';
import { STALLS } from '../constants';
import { foodExperiences, riads, treks } from '../data/morocco';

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
    const all = [...places, ...foodExperiences(), ...riads(), ...treks(), ...STALLS.flatMap((s: any) => s.products ?? [])] as any[];
    expect(all.length).toBeGreaterThan(0);
    expect(all.filter((x) => canShowPrice(x))).toEqual([]);
  });

  it.each(SEED_CASES)('MSJ-297 $name has no confirmed amount for totals', ({ item }) => {
    expect(confirmedPrice(item)).toBeNull();
  });

  it('MSJ-297 a booking request estimate never comes from a seed price', () => {
    const base: any = { id: 'R', createdAt: '', status: 'pending', lang: 'en', items: [],
      form: { startDate: '2027-03-10', endDate: '2027-03-12', guests: 2, notes: '', fullName: '', email: '' } };
    expect(estimateOnSite({ ...base, source: { kind: 'riad', price: 220 } })).toBeNull();
    expect(estimateOnSite({ ...base, source: { kind: 'riad', price: 220, priceVerified: true } })).toBe(440);
  });

  it('MSJ-297 a trip subtotal ignores seed prices', () => {
    const draft: any = { cities: [], guests: 2, items: [{ id: 'a', type: 'experience', name: 'Balloon', price: 220 }] };
    expect(tripSubtotal(draft)).toBe(0);
  });

  it('MSJ-297 a policy check fed by confirmedPrice never prints a seed amount', () => {
    const policy: any = { allowedCategories: ['Hotel'], maxHotelPricePerNight: 100, maxFlightPrice: 100 };
    const r = checkBookingCompliance({ price: confirmedPrice({ price: 220 }) ?? 0, category: 'Hotel' }, policy);
    expect(r.reason ?? '').not.toContain('220');
  });
});
