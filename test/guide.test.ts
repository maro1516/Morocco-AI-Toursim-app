import { describe, it, expect } from 'vitest';
import { MOROCCO_CITIES, MOROCCO_REGIONS } from '../data/morocco';
import { citiesIn, guideChat, guideItinerary, guideSearch, guideSpending } from '../services/guide';
import { optimizeRoute, getDistance } from '../services/routeUtils';
import { findCity } from '../services/cityService';

describe('Morocco dataset', () => {
  it('covers all 12 regions with unique ids and plausible coordinates', () => {
    expect(new Set(MOROCCO_CITIES.map((c) => c.region))).toEqual(new Set(MOROCCO_REGIONS));
    expect(new Set(MOROCCO_CITIES.map((c) => c.id)).size).toBe(MOROCCO_CITIES.length);
    for (const c of MOROCCO_CITIES) {
      expect(c.coordinates!.lat).toBeGreaterThan(20);
      expect(c.coordinates!.lat).toBeLessThan(36.1);
      expect(c.coordinates!.lng).toBeGreaterThan(-17.2);
      expect(c.coordinates!.lng).toBeLessThan(-1);
    }
  });

  it('keeps every landmark within ~70 km of its city', () => {
    for (const c of MOROCCO_CITIES) {
      for (const p of c.places ?? []) {
        if (!p.coordinates) continue;
        expect(getDistance(c.coordinates!.lat, c.coordinates!.lng, p.coordinates.lat, p.coordinates.lng)).toBeLessThan(70);
      }
    }
  });
});

describe('offline guide', () => {
  it('matches city names without accents', () => {
    expect(findCity('Fes')?.name).toBe('Fès');
    expect(citiesIn('weekend in meknes and fes').map((c) => c.name)).toEqual(expect.arrayContaining(['Fès', 'Meknès']));
  });

  it('answers city, topic and open questions', () => {
    expect(guideChat('What to see in Chefchaouen?')).toContain('Chefchaouen');
    expect(guideChat('where can I surf?')).toMatch(/Taghazout/);
    expect(guideChat('hello')).toMatch(/destinations across 12 regions/);
  });

  it('builds a day-by-day itinerary with coordinates for every day', () => {
    const it = guideItinerary({ duration: 5, interests: [], budget: 'mid', season: 'spring', roadmapCities: ['Marrakech', 'Essaouira', 'Fes'], style: 'culture', isBusinessTrip: false, businessHours: 24 });
    expect(it.itinerary).toHaveLength(5);
    expect(it.itinerary.every((d) => d.coordinates)).toBe(true);
    expect(new Set(it.itinerary.map((d) => d.location))).toEqual(new Set(['Marrakech', 'Essaouira', 'Fès']));
  });

  it('business trip: the hours available set how many things fit in a day (MSJ-205)', () => {
    const plan = (hours: number, business = true) => guideItinerary({ duration: 2, interests: [], budget: 'mid', season: 'spring', roadmapCities: ['Marrakech'], style: 'business', isBusinessTrip: business, businessHours: hours });
    const things = (hours: number, business?: boolean) => plan(hours, business).itinerary[0].activities.length;
    expect(things(2)).toBeLessThan(things(8));
    expect(things(4)).toBe(2); // the old fixed value for a business day
    expect(things(8)).toBeLessThanOrEqual(4);
    expect(things(1, false)).toBe(things(8, false)); // leisure trips ignore the slider
  });

  it('searches by region, tag and name', () => {
    expect(guideSearch('Souss').map((c) => c.name)).toContain('Agadir');
    expect(guideSearch('kitesurf').map((c) => c.name)).toContain('Dakhla');
  });

  it('summarises spending and flags non-compliant expenses', () => {
    const r = guideSpending([
      { id: '1', userId: 'u', amount: 100, currency: 'MAD', category: 'Meal', date: '2026-01-01', merchant: 'A', status: 'pending', isCompliant: true, taxAmount: 10 },
      { id: '2', userId: 'u', amount: 900, currency: 'MAD', category: 'Hotel', date: '2026-01-02', merchant: 'B', status: 'pending', isCompliant: false, taxAmount: 90 },
    ]);
    expect(r.byCategory).toEqual({ Meal: 100, Hotel: 900 });
    expect(r.violations).toHaveLength(1);
    expect(r.vatEstimate).toBe(100);
  });
});

describe('route optimiser', () => {
  it('never makes a route longer and keeps the start', () => {
    const pick = ['Tangier', 'Agadir', 'Rabat', 'Marrakech', 'Fès'].map((n) => findCity(n)!);
    const len = (cs: typeof pick) => cs.slice(1).reduce((s, c, i) => s + getDistance(cs[i].coordinates!.lat, cs[i].coordinates!.lng, c.coordinates!.lat, c.coordinates!.lng), 0);
    const out = optimizeRoute(pick);
    expect(out[0].name).toBe('Tangier');
    expect(out).toHaveLength(5);
    expect(len(out)).toBeLessThanOrEqual(len(pick));
  });
});

describe('guideItinerary day planning', () => {
  it('spreads days evenly and never repeats the same day twice', async () => {
    const { guideItinerary } = await import('../services/guide');
    const it = guideItinerary({ duration: 7, interests: ['Culture'], budget: 'moderate', season: 'spring', roadmapCities: ['Tétouan', 'Fès', 'Rabat'], style: 'culture', isBusinessTrip: false, businessHours: 4 } as any);
    expect(it.itinerary).toHaveLength(7);
    const perCity: Record<string, number> = {};
    for (const d of it.itinerary) perCity[d.location] = (perCity[d.location] ?? 0) + 1;
    const counts = Object.values(perCity);
    expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1);
    const keys = it.itinerary.map((d) => `${d.location}|${d.activities.join(',')}`);
    expect(new Set(keys).size).toBe(keys.length);
  });
});
