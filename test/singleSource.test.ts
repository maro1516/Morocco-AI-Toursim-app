import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import * as constants from '../constants';
import { MOROCCO_CITIES, riads, treks, events, foodExperiences } from '../data/morocco';
import { buildCatalog } from '../services/catalog';

// MSJ-378 (Z2): riads, treks, events and food come from data/morocco.json (on their city), not from constants.tsx.
// The ids, cities and counts below are the lists that constants.tsx held before the move.
const BEFORE = {
  riad: { 'riad-01': 'Marrakech', 'riad-02': 'Fès', 'riad-03': 'Marrakech' },
  trek: { 'trek-01': 'Merzouga', 'trek-02': 'Zagora' },
  event: { 'event-01': 'Essaouira', 'event-02': 'Marrakech', 'event-03': 'Fès' },
  food: { 'food-01': 'Marrakech', 'food-02': 'Fès', 'food-03': 'Marrakech' },
};

const filled = (v: unknown) => (Array.isArray(v) ? v.length > 0 : typeof v === 'number' ? Number.isFinite(v) : !!v);

describe('MSJ-378 single source for riads, treks, events and food', () => {
  it('MSJ-378: constants.tsx no longer exports or hard-codes the four lists', () => {
    for (const name of ['RIADS', 'SAHARA_TREKS', 'CULTURAL_EVENTS', 'FOOD_EXPERIENCES']) {
      expect(constants).not.toHaveProperty(name);
    }
    const src = readFileSync('constants.tsx', 'utf8');
    expect(src).not.toMatch(/(riad|trek|event|food)-0\d/);
  });

  it('MSJ-378: every item is stored on its city in morocco.json, counts match the old lists', () => {
    const stored = MOROCCO_CITIES.flatMap((c) => (c.experiences ?? []).map((e) => ({ kind: e.kind, id: e.id, city: c.name })));
    for (const [kind, ids] of Object.entries(BEFORE)) {
      const mine = stored.filter((s) => s.kind === kind);
      expect(mine.length).toBe(Object.keys(ids).length);
      for (const s of mine) expect((ids as Record<string, string>)[s.id]).toBe(s.city);
    }
    expect(stored.length).toBe(11);
  });

  it('MSJ-378: accessors return the old order with every field the tabs use', () => {
    const cases: [string, { id: string; city: string }[], string[]][] = [
      ['riad', riads(), ['name', 'description', 'image', 'price', 'rating', 'amenities', 'availability']],
      ['trek', treks(), ['title', 'duration', 'difficulty', 'price', 'image', 'description', 'highlights', 'itinerary']],
      ['event', events(), ['name', 'date', 'description', 'image', 'category']],
      ['food', foodExperiences(), ['title', 'description', 'image', 'price', 'duration', 'menuHighlights', 'type']],
    ];
    for (const [kind, list, fields] of cases) {
      const before = BEFORE[kind as keyof typeof BEFORE] as Record<string, string>;
      expect(list.map((i) => i.id)).toEqual(Object.keys(before));
      for (const item of list) {
        expect(item.city).toBe(before[item.id]);
        expect(item).not.toHaveProperty('kind');
        for (const f of fields) expect(filled((item as unknown as Record<string, unknown>)[f]), `${item.id}.${f}`).toBe(true);
        expect((item as unknown as { image: string }).image).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/Special:FilePath\//);
      }
    }
    for (const t of treks()) for (const d of t.itinerary) expect(d.title && d.description && d.day).toBeTruthy();
  });

  it('MSJ-378: the catalogue reads the same items (treks keep their start town)', () => {
    const items = buildCatalog([]);
    expect(items.filter((i) => i.category === 'riads').length).toBe(3);
    expect(items.filter((i) => i.category === 'events').length).toBe(3);
    expect(items.filter((i) => i.category === 'food').length).toBe(3);
    expect(items.filter((i) => i.category === 'treks').map((i) => i.citySlug)).toEqual(['merzouga', 'zagora']);
  });
});
