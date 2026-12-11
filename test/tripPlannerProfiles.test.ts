// Trip planner review (MSJ-478): the plan follows the traveller's profile, stays feasible, respects the season,
// never repeats a day trip, and the AI's answer is checked before it reaches the traveller.
import { describe, it, expect } from 'vitest';
import { guideItinerary, type ItineraryParams } from '../services/guide';
import { getCities } from '../services/cityService';
import { inMorocco, normalizeItinerary, travellerBrief } from '../supabase/functions/ai/itinerary.ts';

const base: ItineraryParams = {
  duration: 7, interests: [], budget: 'moderate', season: 'spring', roadmapCities: [], style: 'culture',
  isBusinessTrip: false, businessHours: 4,
};
const plan = (p: Partial<ItineraryParams>) => guideItinerary({ ...base, ...p });
const cities = getCities();
const venues = new Set(cities.flatMap((c) => (c.places ?? []).filter((pl) => ['Hotel', 'Restaurant', 'Camp'].includes(pl.category)).map((pl) => pl.name)));
const priced = new Set(cities.flatMap((c) => (c.places ?? []).filter((pl) => pl.category === 'Activity' && Number(pl.price) > 50).map((pl) => pl.name)));
const tagged = (tag: string) => new Set(cities.filter((c) => c.tags?.includes(tag)).map((c) => c.name));

// Seven sample travellers: the planner's "eval set".
const PROFILES: Record<string, Partial<ItineraryParams>> = {
  budget: { budget: 'backpacker', travellers: 'solo', interests: ['Culture', 'Food'], season: 'summer' },
  family: { travellers: 'family', style: 'relaxation', interests: ['Beach', 'Nature'], duration: 5, season: 'summer' },
  solo: { travellers: 'solo', style: 'adventure', interests: ['Hiking', 'Desert'], duration: 10, season: 'winter', budget: 'backpacker' },
  luxury: { budget: 'luxury', travellers: 'couple', style: 'relaxation', interests: ['Relaxation'], duration: 6 },
  mre: { travellers: 'family', purpose: 'family_visit', roadmapCities: ['Nador'], duration: 14, season: 'summer' },
  pilgrim: { purpose: 'spiritual', travellers: 'friends', interests: ['History'], duration: 6, season: 'autumn' },
  business: { style: 'business', isBusinessTrip: true, businessHours: 2, roadmapCities: ['Casablanca'], duration: 3 },
};

describe('every sample profile gets a usable plan', () => {
  for (const [name, p] of Object.entries(PROFILES)) {
    it(name, () => {
      const r = plan(p);
      const duration = p.duration ?? base.duration;
      expect(r.itinerary.map((d) => d.day)).toEqual(Array.from({ length: duration }, (_, i) => i + 1));
      for (const d of r.itinerary) {
        expect(inMorocco(d.coordinates), `${name} day ${d.day}`).toBe(true);
        expect(d.activities.length).toBeGreaterThan(0);
        // Stays and restaurants have their own cards; they are never "things to do".
        for (const a of d.activities) expect(venues.has(a), `${name}: ${a}`).toBe(false);
        expect(d.hotel?.price ?? '').toBe('');
      }
      expect(r.culturalAdvice.length).toBeGreaterThanOrEqual(4);
    });
  }
});

describe('profile', () => {
  it('budget and party change the route and its content', () => {
    const lux = plan(PROFILES.luxury);
    const cheap = plan({ ...PROFILES.luxury, budget: 'backpacker' });
    expect(lux.title).not.toBe(cheap.title);
    expect(lux.itinerary.some((d) => d.hotel)).toBe(true);
    expect(cheap.itinerary.some((d) => d.hotel)).toBe(false);
    for (const d of cheap.itinerary) for (const a of d.activities) expect(priced.has(a), a).toBe(false);
    expect(plan(PROFILES.family).title).not.toBe(lux.title);
  });

  it('a family gets shorter days, short day trips and no summit or nightlife', () => {
    const r = plan({ ...PROFILES.family, roadmapCities: ['Marrakech', 'Imlil & Toubkal'], duration: 8, season: 'spring' });
    expect(r.summary).toMatch(/for a family/);
    for (const d of r.itinerary) {
      expect(d.activities.length).toBeLessThanOrEqual(3);
      expect(d.activities.join(' ')).not.toMatch(/ascent|summit|nightlife/i);
      const trip = d.activities[0].match(/Day trip to .* \((\d+) km\)/);
      if (trip) expect(Number(trip[1])).toBeLessThanOrEqual(90);
    }
    expect(r.culturalAdvice.join(' ')).toMatch(/children/);
  });

  it('a spiritual trip goes to places of devotion; a family visit keeps free days for relatives', () => {
    const r = plan(PROFILES.pilgrim);
    expect(r.itinerary.some((d) => ['Volubilis & Moulay Idriss', 'Fès'].includes(d.location))).toBe(true);
    expect(r.itinerary.some((d) => d.bar)).toBe(false);
    expect(r.culturalAdvice.join(' ')).toMatch(/prayer/);
    const visit = plan(PROFILES.mre);
    expect(visit.itinerary.filter((d) => /family|relatives/i.test(d.activities.join(' '))).length).toBeGreaterThanOrEqual(4);
    expect(visit.culturalAdvice.join(' ')).toMatch(/book ferries and flights early/);
  });

  it('each interest the traveller picked gets a matching stop when one is within reach', () => {
    const r = plan(PROFILES.solo);
    const desert = tagged('Desert');
    expect(r.itinerary.some((d) => desert.has(d.location))).toBe(true);
  });
});

describe('feasibility', () => {
  it('a 2,000 km leg is flagged as a flight and the day is kept light', () => {
    const r = plan({ duration: 4, roadmapCities: ['Tangier', 'Dakhla', 'Fès'] });
    const dakhla = r.itinerary.find((d) => d.location === 'Dakhla')!;
    expect(dakhla.commuteTime).toMatch(/flight/);
    expect(dakhla.activities).toHaveLength(1);
    expect(r.summary).toMatch(/domestic flight/);
  });

  it('says which stops did not fit instead of dropping them silently', () => {
    const r = plan({ duration: 2, roadmapCities: ['Rabat', 'Fès', 'Marrakech'] });
    expect(r.itinerary).toHaveLength(2);
    expect(r.summary).toMatch(/not enough for every stop: .*left out/);
  });

  it('suggests the train only where both towns are on the rail network', () => {
    const r = plan({ duration: 6, roadmapCities: ['Rabat', 'Fès', 'Chefchaouen'] });
    const fes = r.itinerary.find((d) => d.location === 'Fès' && d.commuteTime !== 'Within the city')!;
    const chaouen = r.itinerary.find((d) => d.location === 'Chefchaouen' && d.commuteTime !== 'Within the city')!;
    expect(fes.commuteTime).toMatch(/ONCF train/);
    expect(chaouen.commuteTime).not.toMatch(/ONCF/);
  });
});

describe('season', () => {
  it('no summit in winter, and a snow warning in the mountains', () => {
    const r = plan({ season: 'winter', roadmapCities: ['Imlil & Toubkal'], duration: 2, style: 'adventure' });
    expect(r.itinerary.flatMap((d) => d.activities).join(' ')).not.toMatch(/ascent|summit/i);
    expect(r.itinerary[0].tips).toMatch(/crampons/);
  });

  it('a summer culture trip avoids the hottest places unless asked for', () => {
    const r = plan({ season: 'summer', duration: 10 });
    for (const d of r.itinerary) expect(['Merzouga', 'Zagora', 'Errachidia', 'Ouarzazate']).not.toContain(d.location);
  });
});

it('a long stay never repeats a day trip', () => {
  const r = plan({ duration: 12, roadmapCities: ['Chefchaouen'] });
  const trips = r.itinerary.map((d) => d.activities[0]).filter((a) => a.startsWith('Day trip to'));
  expect(new Set(trips).size).toBe(trips.length);
  expect(r.summary).toMatch(/^A culture route/);
  expect(plan({ style: 'adventure' }).summary).toMatch(/^An adventure route/);
});

describe('AI answer check (supabase/functions/ai/itinerary.ts)', () => {
  const known = [{ name: 'Fès', coordinates: { lat: 34.06, lng: -4.97 } }];
  const day = (n: number, extra: Record<string, unknown> = {}) => ({ day: n * 7, location: 'Fes medina', activities: ['Walk', '', 'Tannery'], tips: 't', ...extra });

  it('renumbers days, trims to the duration, fixes coordinates and removes prices', () => {
    const r = normalizeItinerary({
      title: 'T', summary: 'S', culturalAdvice: ['a'],
      itinerary: [day(1, { coordinates: { lat: 48.8, lng: 2.3 }, hotel: { name: 'Riad', description: 'd', price: '900 MAD' }, commuteFees: '200 MAD' }), day(2), day(3)],
    }, 2, known);
    expect(r.itinerary.map((d) => d.day)).toEqual([1, 2]);
    expect(r.itinerary[0].coordinates).toEqual({ lat: 34.06, lng: -4.97 });
    expect(r.itinerary[0].hotel).toEqual({ name: 'Riad', description: 'd', price: '' });
    expect(r.itinerary[0]).not.toHaveProperty('commuteFees');
    expect(r.itinerary[0].activities).toEqual(['Walk', 'Tannery']);
  });

  it('drops coordinates outside Morocco for unknown places and refuses a plan with missing days', () => {
    const r = normalizeItinerary({ itinerary: [{ location: 'Somewhere', activities: ['x'], coordinates: { lat: 0, lng: 0 } }] }, 1);
    expect(r.itinerary[0]).not.toHaveProperty('coordinates');
    expect(() => normalizeItinerary({ itinerary: [day(1)] }, 3)).toThrow(/short_itinerary/);
    expect(() => normalizeItinerary(null, 1)).toThrow(/short_itinerary/);
  });

  it('puts the traveller profile into the prompt and ignores unknown values', () => {
    const lines = travellerBrief({ travellers: 'family', purpose: 'family_visit', budget: 'luxury', season: 'winter' }).join('\n');
    expect(lines).toMatch(/children/);
    expect(lines).toMatch(/visiting relatives/);
    expect(lines).toMatch(/luxury/);
    expect(lines).toMatch(/crampons/);
    expect(travellerBrief({ travellers: 'aliens', budget: 'x' }).join('\n')).toMatch(/^Budget: mid-range/);
  });
});
