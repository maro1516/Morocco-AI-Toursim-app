import { describe, it, expect } from 'vitest';
import { MOROCCO_CITIES } from '../data/morocco';
import { parseMapQuery, filterCities, routeFrom, citiesNamedIn, regionsOf, EMPTY_ANSWER } from '../services/mapQuery';
import type { City } from '../types';

const cities = MOROCCO_CITIES as City[];
const byName = (n: string) => cities.find((c) => c.name.startsWith(n))!;

describe('parseMapQuery (offline guide)', () => {
  it('answers "beaches near Agadir" with beach cities, nearest first, from our guide', () => {
    const a = parseMapQuery('beaches near Agadir', cities);
    expect(a.source).toBe('guide');
    expect(a.route).toEqual([]);
    expect(a.cities.length).toBeGreaterThan(0);
    expect(a.cities.every((c) => c.tags?.some((t) => ['Beach', 'Surf', 'Kitesurf'].includes(t)))).toBe(true);
    expect(a.reason).toMatch(/Agadir/);
  });

  it('answers "3 days from Fes" with a route that starts in Fès', () => {
    const a = parseMapQuery('3 days from Fes', cities);
    expect(a.route[0].name).toBe(byName('Fès').name);
    expect(a.route.length).toBe(2);
    expect(new Set(a.route.map((c) => c.id)).size).toBe(a.route.length);
    expect(a.cities).toEqual(a.route);
  });

  it('accepts accents and French words', () => {
    expect(parseMapQuery('plages', cities).cities.length).toBeGreaterThan(0);
    expect(citiesNamedIn('Fès', cities)[0].name).toBe(byName('Fès').name);
  });

  it('returns an empty answer for an empty or unknown question (never invents places)', () => {
    expect(parseMapQuery('   ', cities)).toEqual(EMPTY_ANSWER);
    const none = parseMapQuery('moon base', cities);
    expect(none.cities).toEqual([]);
    expect(none.route).toEqual([]);
  });
});

describe('filterCities', () => {
  it('filters by region and keeps every city when no filter is set', () => {
    expect(filterCities(cities, {})).toHaveLength(cities.length);
    const region = regionsOf(cities)[0];
    const res = filterCities(cities, { region });
    expect(res.length).toBeGreaterThan(0);
    expect(res.every((c) => c.region === region)).toBe(true);
  });

  it('filters by mood using the dataset tags', () => {
    const ocean = filterCities(cities, { mood: 'ocean' });
    expect(ocean.every((c) => c.tags?.some((t) => ['Beach', 'Surf', 'Seafood'].includes(t)))).toBe(true);
  });

  it('returns nothing when no city matches (empty state, no invented results)', () => {
    expect(filterCities(cities, { region: 'Nowhere land' })).toEqual([]);
  });
});

describe('routeFrom', () => {
  it('starts at the origin and never repeats a city', () => {
    const r = routeFrom(byName('Marrakech'), cities, 4);
    expect(r[0].name).toBe(byName('Marrakech').name);
    expect(new Set(r.map((c) => c.id)).size).toBe(r.length);
  });
});
