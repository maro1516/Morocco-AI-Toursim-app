import { describe, it, expect, beforeEach } from 'vitest';
import { setRoadmapState } from '../hooks/useRoadmap';
import { getCities } from '../services/cityService';
import {
  readTripDraft, toggleTripItem, removeTripItem, setTripDates, setTripGuests, tripNights, tripSubtotal, isTripItemSaved,
} from '../services/tripDraft';

const riad = { id: 'riad-01', type: 'riad' as const, name: 'Riad El Fenn', city: 'Marrakech', price: 350 };
const tour = { id: 'exp-1', type: 'experience' as const, name: 'Sahara Trek', city: 'Merzouga', price: 100 };

describe('trip draft items (MSJ-417)', () => {
  beforeEach(() => { window.localStorage.clear(); setRoadmapState([]); });

  it('adds and removes an item with toggle, and adds its city', () => {
    expect(toggleTripItem(riad)).toBe(true);
    expect(isTripItemSaved('riad-01')).toBe(true);
    // Cities are stored as ids, through the roadmap (MSJ-414).
    expect(readTripDraft().cities).toEqual([getCities().find(c => c.name === 'Marrakech')!.id]);
    expect(toggleTripItem(riad)).toBe(false);
    expect(readTripDraft().items).toEqual([]);
  });

  it('removes an item by id', () => {
    toggleTripItem(riad);
    toggleTripItem(tour);
    removeTripItem('riad-01');
    expect(readTripDraft().items.map(i => i.id)).toEqual(['exp-1']);
  });

  it('defaults to 2 guests and clamps the guest count', () => {
    expect(readTripDraft().guests).toBe(2);
    setTripGuests(0);
    expect(readTripDraft().guests).toBe(1);
    setTripGuests(99);
    expect(readTripDraft().guests).toBe(20);
  });

  it('drops an end date before the start date', () => {
    setTripDates('2026-12-10', '2026-12-08');
    expect(readTripDraft().endDate).toBeUndefined();
    setTripDates('2026-12-10', '2026-12-13');
    expect(tripNights(readTripDraft())).toBe(3);
  });

  it('prices riads per night and other items once (partner-confirmed prices)', () => {
    toggleTripItem({ ...riad, priceVerified: true });
    toggleTripItem({ ...tour, priceVerified: true });
    setTripDates('2026-12-10', '2026-12-12');
    expect(tripSubtotal(readTripDraft())).toBe(350 * 2 + 100);
  });

  it('MSJ-297: seed prices never add up to a subtotal', () => {
    toggleTripItem(riad);
    toggleTripItem(tour);
    setTripDates('2026-12-10', '2026-12-12');
    expect(tripSubtotal(readTripDraft())).toBe(0);
  });

  it('survives corrupt stored data', () => {
    window.localStorage.setItem('mat_trip_draft', '{bad json');
    expect(readTripDraft().items).toEqual([]);
  });
});
