// MSJ-479: city and place type badges, map controls and the rain-day count follow the reader's language.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import morocco from '../data/morocco.json';
import { cityCategoryLabel, placeCategoryLabel, rainDaysLabel, mapLabels } from '../services/categoryLabels';
import type { Lang } from '../services/i18n';

const LANGS: Lang[] = ['en', 'fr', 'es', 'ar'];
const cities = ((morocco as { cities?: unknown[] }).cities ?? morocco) as { category: string; places?: { category: string }[] }[];

describe('MSJ-479 type labels', () => {
  it('has a label in every language for every city and place type in the data', () => {
    const cityTypes = new Set(cities.map((c) => c.category));
    const placeTypes = new Set(cities.flatMap((c) => (c.places ?? []).map((p) => p.category)));
    for (const lang of LANGS.filter((l) => l !== 'en')) {
      for (const c of cityTypes) expect(cityCategoryLabel(c, lang), `${c} in ${lang}`).not.toBe(c);
      for (const p of placeTypes) {
        if (p === 'Restaurant' && lang === 'fr') continue; // same word in French
        if (p === 'Hotel' && lang === 'es') continue; // same word in Spanish
        if (p === 'Camp' && lang === 'fr') continue;
        expect(placeCategoryLabel(p, lang), `${p} in ${lang}`).not.toBe(p);
      }
    }
  });

  it('gives French and Spanish words, keeps English, and shows an unknown type as stored', () => {
    expect(cityCategoryLabel('Imperial City', 'fr')).toBe('Ville impériale');
    expect(cityCategoryLabel('Coastal City', 'es')).toBe('Ciudad costera');
    expect(cityCategoryLabel('Desert', 'en')).toBe('Desert');
    expect(cityCategoryLabel('desert', 'fr')).toBe('Désert');
    expect(placeCategoryLabel('Landmark', 'fr')).toBe('Site');
    expect(placeCategoryLabel('Activity', 'es')).toBe('Actividad');
    expect(placeCategoryLabel('Spa', 'fr')).toBe('Spa');
    expect(cityCategoryLabel(undefined, 'fr')).toBe('');
  });

  it('counts rain days with the right singular and plural', () => {
    expect(rainDaysLabel(1, 'en')).toBe('1 day of rain');
    expect(rainDaysLabel(3, 'en')).toBe('3 days of rain');
    expect(rainDaysLabel(0, 'fr')).toBe('0 jour de pluie');
    expect(rainDaysLabel(1, 'fr')).toBe('1 jour de pluie');
    expect(rainDaysLabel(4, 'fr')).toBe('4 jours de pluie');
    expect(rainDaysLabel(1, 'es')).toBe('1 día de lluvia');
    expect(rainDaysLabel(5, 'es')).toBe('5 días de lluvia');
    expect(rainDaysLabel(2, 'ar')).toContain('2');
  });

  it('names the map zoom buttons and the two-finger hint in each language', () => {
    expect(mapLabels('fr')).toEqual({ zoomIn: 'Zoomer', zoomOut: 'Dézoomer', twoFingers: 'Utilisez deux doigts pour déplacer la carte' });
    expect(mapLabels('en').zoomIn).toBe('Zoom in');
    for (const l of LANGS) expect(Object.values(mapLabels(l)).every(Boolean)).toBe(true);
  });
});

describe('MSJ-479 screens use the labels', () => {
  const src = (f: string) => fs.readFileSync(f, 'utf8');
  it('no screen prints a raw city or place type any more', () => {
    for (const f of ['components/CityCard.tsx', 'components/Destinations.tsx', 'components/ItineraryGenerator.tsx', 'components/TourBuilder.tsx', 'components/ReservationBasket.tsx']) {
      expect(src(f), f).not.toMatch(/\{(city|selectedCity|place|item)\.category\}/);
    }
    expect(src('components/ItineraryGenerator.tsx')).not.toContain('days rain');
  });
  it('every map sets its zoom titles and touch hint from the reader language', () => {
    const kit = src('components/map/MapKit.tsx');
    expect(kit).toContain('mapLabels(lang)');
    expect(kit).not.toContain("'Use two fingers to move the map'");
  });
});
