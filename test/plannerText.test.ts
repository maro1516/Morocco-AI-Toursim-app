// MSJ-486, MSJ-487, MSJ-490: the trip plan speaks the reader's language (card labels and the offline guide's own
// sentences), and every second day of a leisure plan holds one lesser-known place from the guide, never invented.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { PLANNER_DICTS, pt, type PlannerKey } from '../services/plannerText';
import { guideItinerary, type ItineraryParams } from '../services/guide';
import { getCities } from '../services/cityService';

const base: ItineraryParams = {
  duration: 7, interests: [], budget: 'moderate', season: 'spring', roadmapCities: [], style: 'culture',
  isBusinessTrip: false, businessHours: 4,
};
const plan = (p: Partial<ItineraryParams>) => guideItinerary({ ...base, ...p });
const keys = Object.keys(PLANNER_DICTS.en) as PlannerKey[];
const holes = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');

describe('planner dictionary', () => {
  for (const l of ['fr', 'es', 'ar'] as const) {
    it(`${l}: every key is written, with the same placeholders as English`, () => {
      for (const k of keys) {
        expect(PLANNER_DICTS[l][k]?.trim().length ?? 0, `${l} ${k}`).toBeGreaterThan(0);
        expect(holes(PLANNER_DICTS[l][k]), `${l} ${k}`).toBe(holes(PLANNER_DICTS.en[k]));
      }
    });
  }

  it('Arabic uses no Latin letters outside placeholders', () => {
    const latin = keys.filter((k) => /[A-Za-z]/.test(PLANNER_DICTS.ar[k].replace(/\{\w+\}/g, '')));
    expect(latin).toEqual([]);
  });

  it('fills placeholders and falls back to English for an unknown language', () => {
    expect(pt('card.commute', { time: '2 h' }, 'fr')).toBe('Trajet : 2 h');
    expect(pt('card.stay', {}, 'xx' as never)).toBe('Stay');
  });

  it('the plan cards read their labels from the dictionary, not from English literals', () => {
    const src = fs.readFileSync('components/ItineraryGenerator.tsx', 'utf8');
    expect(src).not.toMatch(/>(Commute:|Stay|Visit|Evening|Event)</);
    expect(src).not.toMatch(/label: '(Stay|Food|Activities|Transport)'/);
    expect(src).not.toMatch(/'Exchange rates:/);
    for (const k of ['card.commute', 'card.stay', 'card.visit', 'card.evening', 'card.event', 'budget.food', 'fx.approx']) {
      expect(src).toContain(`ptx('${k}'`);
    }
  });
});

describe('the offline plan is written in the reader\'s language', () => {
  // Fragments of the guide's own English sentences; place names and descriptions from the data may stay English.
  const ENGLISH = /Within the city|Day trip|by road|ONCF train|domestic flight|Off the beaten track|days in Morocco|route for|Built from our|Dress modestly|With children|not enough for every stop|Sunrise walk|Cooking class/;
  const PROFILES: Partial<ItineraryParams>[] = [
    { travellers: 'family', season: 'summer', duration: 9 },
    { roadmapCities: ['Tangier', 'Dakhla'], duration: 4, travellers: 'solo' },
    { purpose: 'spiritual', duration: 12, season: 'winter', budget: 'backpacker' },
    { roadmapCities: ['Marrakech', 'Fès', 'Tangier', 'Agadir', 'Dakhla'], duration: 2 },
  ];
  for (const language of ['fr', 'es', 'ar'] as const) {
    it(language, () => {
      for (const p of PROFILES) {
        const r = plan({ ...p, language });
        const ours = [r.title, r.summary, ...r.culturalAdvice, ...r.itinerary.map((d) => d.commuteTime ?? '')];
        for (const line of ours) expect(line, `${language}: ${line}`).not.toMatch(ENGLISH);
      }
      const fr = plan({ duration: 3, language });
      expect(fr.title).toBe(pt('g.title', { n: 3, route: fr.itinerary.map((d) => d.location).filter((l, i, a) => a.indexOf(l) === i).join(', ') }, language));
    });
  }

  it('English stays as before', () => {
    const r = plan({ travellers: 'family' });
    expect(r.summary).toMatch(/^A culture route for a family/);
    expect(r.itinerary.some((d) => d.commuteTime === 'Within the city')).toBe(true);
  });
});

describe('lesser-known places (MSJ-490)', () => {
  const cities = getCities();
  const byName = new Map(cities.map((c) => [c.name, c]));
  const GEM = /^Off the beaten track: (.+) \((\d+) km\), (.+)$/;
  const PROFILES: Partial<ItineraryParams>[] = [
    {}, { travellers: 'family', style: 'relaxation', duration: 6 }, { style: 'adventure', duration: 10, travellers: 'solo' },
    { budget: 'luxury', travellers: 'couple', duration: 6 }, { purpose: 'spiritual', duration: 6, season: 'autumn' },
    { purpose: 'family_visit', roadmapCities: ['Nador'], duration: 14, travellers: 'family', season: 'summer' },
  ];

  it('about every second day of a leisure plan, from the guide, off the route, never twice', () => {
    for (const p of PROFILES) {
      const r = plan(p);
      const route = new Set(r.itinerary.map((d) => d.location));
      const gems = r.itinerary.flatMap((d) => d.activities.map((a) => a.match(GEM)).filter(Boolean).map((m) => ({ day: d.day, m: m! })));
      // Around Nador no small town is within a family's reach that is not already a day trip: none there.
      if (!p.roadmapCities) expect(gems.length, JSON.stringify(p)).toBeGreaterThanOrEqual(1);
      const names = gems.map((g) => g.m[1]);
      expect(new Set(names).size).toBe(names.length);
      for (const { day, m } of gems) {
        const town = byName.get(m[1]);
        expect(Boolean(town), m[1]).toBe(true);
        expect(town!.unesco ?? false).toBe(false);
        expect(town!.highlights).toContain(m[3]);
        expect(route.has(m[1])).toBe(false);
        expect(day % 2).toBe(0);
      }
      // A gem never comes back as a day trip either.
      const trips = r.itinerary.map((d) => d.activities[0].match(/^Day trip to (.+) \(/)?.[1]).filter(Boolean);
      for (const n of names) expect(trips).not.toContain(n);
      for (const d of r.itinerary) expect(d.activities.length).toBeLessThanOrEqual(4);
    }
  });

  it('a business trip keeps its days for business', () => {
    const r = plan({ style: 'business', isBusinessTrip: true, businessHours: 2, roadmapCities: ['Casablanca'], duration: 4 });
    expect(r.itinerary.flatMap((d) => d.activities).some((a) => GEM.test(a))).toBe(false);
  });
});
