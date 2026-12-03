import { describe, it, expect, beforeEach } from 'vitest';
import cities from '../data/morocco.json';
import type { City } from '../types';
import { READY_TRIPS, MOODS, pickSurprise, teaser, bestSeason, readyTrip, mood } from '../services/quickTrips';
import { guideItinerary } from '../services/guide';

const all = cities as unknown as City[];
const names = new Set(all.map((c) => c.name));
const tags = new Set(all.flatMap((c) => c.tags ?? []));

describe('ready-made trips and moods (MSJ-238/239)', () => {
  it('every ready trip uses real destinations and 3 to 14 days', () => {
    for (const t of READY_TRIPS) {
      for (const c of t.cities) expect(names.has(c), `${t.id}: ${c}`).toBe(true);
      expect(names.has(t.cover)).toBe(true);
      expect(t.days).toBeGreaterThanOrEqual(3);
      expect(t.days).toBeLessThanOrEqual(14);
    }
    expect(READY_TRIPS).toHaveLength(3); // decide fast: three choices, not more
  });
  it('each ready trip builds a day-by-day plan over exactly its cities with the guide (AI off)', () => {
    for (const t of READY_TRIPS) {
      const plan = guideItinerary({ duration: t.days, interests: t.interests, budget: 'moderate', season: 'spring', roadmapCities: t.cities, style: t.style, isBusinessTrip: false, businessHours: 0 });
      const visited = new Set(plan.itinerary.map((d) => d.location));
      for (const c of t.cities) expect([...visited].some((v) => v.includes(c) || c.includes(v)), `${t.id} visits ${c}`).toBe(true);
      expect(new Set(plan.itinerary.map((d) => d.day)).size).toBe(t.days);
    }
  });
  it('at most 5 moods, each with at least one tag that exists in the data', () => {
    expect(MOODS.length).toBeLessThanOrEqual(5);
    for (const m of MOODS) expect(m.interests.some((i) => tags.has(i)), m.id).toBe(true);
  });
  it('a mood steers the guide to matching places', () => {
    const dunes = MOODS.find((m) => m.id === 'dunes')!;
    const plan = guideItinerary({ duration: 7, interests: dunes.interests, budget: 'moderate', season: 'spring', roadmapCities: [], style: dunes.style, isBusinessTrip: false, businessHours: 0 });
    const desert = new Set(all.filter((c) => (c.tags ?? []).some((t) => ['Desert', 'Stargazing', 'Camping'].includes(t))).map((c) => c.name));
    expect(plan.itinerary.some((d) => desert.has(d.location))).toBe(true);
    const ocean = MOODS.find((m) => m.id === 'ocean')!;
    const plan2 = guideItinerary({ duration: 5, interests: ocean.interests, budget: 'moderate', season: 'summer', roadmapCities: [], style: ocean.style, isBusinessTrip: false, businessHours: 0 });
    const beach = new Set(all.filter((c) => (c.tags ?? []).some((t) => ['Beach', 'Surf', 'Kitesurf'].includes(t))).map((c) => c.name));
    expect(plan2.itinerary.some((d) => beach.has(d.location))).toBe(true);
  });
  it('looks up by id and ignores unknown ids', () => {
    expect(readyTrip('imperial-7')?.days).toBe(7);
    expect(readyTrip('nope')).toBeUndefined();
    expect(mood('ocean')?.style).toBe('coastal');
    expect(mood(null)).toBeUndefined();
  });
});

describe('Surprise me (MSJ-241)', () => {
  beforeEach(() => sessionStorage.clear());
  it('never repeats one of the last 5 shown', () => {
    const seen: string[] = [];
    for (let i = 0; i < 30; i++) {
      const c = pickSurprise(all)!;
      expect(seen.slice(-5)).not.toContain(c.id);
      seen.push(c.id);
    }
  });
  it('gives every destination a chance (no weighting)', () => {
    const counts = new Map<string, number>();
    for (let i = 0; i < all.length; i++) {
      const c = pickSurprise(all, () => i / all.length, [])!;
      counts.set(c.id, (counts.get(c.id) ?? 0) + 1);
    }
    expect(counts.size).toBe(all.length);
  });
  it('teaser is one sentence of at most 140 characters', () => {
    for (const c of all) {
      const t = teaser(c);
      expect(t.length).toBeLessThanOrEqual(140);
      expect(t.length).toBeGreaterThan(10);
    }
  });
  it('best season comes from the climate data', () => {
    const fes = all.find((c) => c.name === 'Fès')!;
    expect(['spring', 'autumn']).toContain(bestSeason(fes));
    expect(bestSeason({ ...fes, climate: undefined })).toBeUndefined();
  });
});
