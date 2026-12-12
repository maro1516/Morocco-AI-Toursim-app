// MSJ-486: the planner's day-card labels come from the dictionaries.
// MSJ-487: the offline guide plan (AI off) speaks the page language; facts stay the same in every language.
import { describe, it, expect, vi } from 'vitest';
import fs from 'node:fs';

// Production state: data/site.json aiEnabled false, so every plan comes from the offline guide.
vi.mock('../services/brand', async (orig) => ({ ...(await orig<typeof import('../services/brand')>()), AI_ENABLED: false }));
vi.mock('../services/supabaseClient', () => ({ isSupabaseConfigured: true, supabase: { functions: { invoke: vi.fn() } } }));

import { t, type Key, type Lang } from '../services/i18n';
import { guideItinerary, type ItineraryParams } from '../services/guide';
import { GUIDE_TEXT } from '../services/guideText';
import { getCities } from '../services/cityService';
import { aiService } from '../services/aiService';
import type { ItineraryResponse } from '../types';

const LANGS: Lang[] = ['en', 'fr', 'es', 'ar'];
const CARD_KEYS: Key[] = ['planner.card.commute', 'planner.card.stay', 'planner.card.visit', 'planner.card.evening', 'planner.card.event'];

describe('MSJ-486 planner day-card labels', () => {
  const src = fs.readFileSync('components/ItineraryGenerator.tsx', 'utf8');

  it('MSJ-486: Commute, Stay, Visit, Evening and Event are not hard-coded in the day cards', () => {
    expect(src).not.toMatch(/Commute:/);
    for (const word of ['Stay', 'Visit', 'Evening', 'Event']) {
      expect(src, word).not.toMatch(new RegExp(`>\\s*${word}\\s*<`));
    }
    for (const key of CARD_KEYS) expect(src, key).toContain(`t('${key}'`);
  });

  it('MSJ-486: every label is translated in EN, FR, ES and AR', () => {
    for (const key of CARD_KEYS) {
      const en = t(key, { time: '2 h' }, 'en');
      expect(en, key).toBeTruthy();
      for (const lang of LANGS.filter((l) => l !== 'en')) {
        const text = t(key, { time: '2 h' }, lang);
        expect(text, `${key} in ${lang}`).not.toBe(en);
        if (lang === 'ar') expect(text.replace('2 h', ''), key).not.toMatch(/[A-Za-z]/);
      }
    }
    expect(t('planner.card.commute', { time: 'Within the city' }, 'en')).toBe('Commute: Within the city');
    expect(t('planner.card.commute', { time: 'Dans la ville' }, 'fr')).toBe('Trajet : Dans la ville');
    expect(t('planner.card.stay', {}, 'es')).toBe('Alojamiento');
    expect(t('planner.card.evening', {}, 'ar')).toBe('في المساء');
  });
});

// A long family trip that needs every kind of sentence: city days, day trips, slow days, train, road and flight
// legs, a summer heat note, and family, family-visit, budget and summer advice.
const LONG: ItineraryParams = {
  duration: 14, interests: ['Culture'], budget: 'backpacker', season: 'summer', roadmapCities: ['Tangier', 'Fès', 'Merzouga', 'Dakhla'],
  style: 'culture', isBusinessTrip: false, businessHours: 0, travellers: 'family', purpose: 'family_visit',
};
// Too few days for the stops (a stop left out) and a solo, spiritual winter trip.
const SHORT: ItineraryParams = {
  duration: 2, interests: [], budget: 'moderate', season: 'winter', roadmapCities: ['Tangier', 'Fès', 'Marrakech'],
  style: 'adventure', isBusinessTrip: false, businessHours: 0, travellers: 'solo', purpose: 'spiritual',
};
// Lots of road in few days, a coastal style and a couple.
const DRIVE: ItineraryParams = {
  duration: 4, interests: [], budget: 'moderate', season: 'spring', roadmapCities: ['Tangier', 'Fès', 'Merzouga', 'Ouarzazate'],
  style: 'coastal', isBusinessTrip: false, businessHours: 0, travellers: 'couple',
};
const PLANS = { LONG, SHORT, DRIVE };
const plan = (p: ItineraryParams, language?: Lang) => guideItinerary({ ...p, ...(language ? { language } : {}) });

const cities = getCities();
const NAMES = [...new Set(cities.map((c) => c.name))].sort((a, b) => b.length - a.length);
const DESCRIPTIONS = cities.map((c) => c.description ?? '').filter(Boolean).sort((a, b) => b.length - a.length);
const DATA = new Set(cities.flatMap((c) => [...c.highlights, ...(c.places ?? []).map((pl) => pl.name)]));
const strip = (s: string, parts: string[]) => parts.reduce((acc, part) => acc.split(part).join(''), s);

/** The sentences the guide wrote itself (not data): title, summary, commute lines, its own activities, tips, advice. */
function ownText(r: ItineraryResponse): string[] {
  return [
    r.title, r.summary, ...r.culturalAdvice,
    ...r.itinerary.flatMap((d) => [d.commuteTime ?? '', strip(d.tips, DESCRIPTIONS), ...d.activities.filter((a) => !DATA.has(a))]),
  ].map((s) => strip(s, NAMES)).filter((s) => s.trim());
}

/** What must be identical in every language: route, days, places, data activities, every number. */
function facts(r: ItineraryResponse) {
  // Arabic writes one and two as words (dual): count them as the same numbers.
  const words = (s: string) => s.replace(/يوم واحد|وجهة واحدة/g, '1').replace(/يومان|يومين|وجهتان|وجهتين/g, '2');
  const nums = (s: string) => s.match(/\d+/g) ?? [];
  return {
    names: NAMES.filter((n) => r.title.includes(n)),
    days: r.itinerary.map((d) => ({
      day: d.day, location: d.location, monument: d.monument?.name, hotel: d.hotel?.name, bar: d.bar?.name,
      activities: d.activities.length, data: d.activities.filter((a) => DATA.has(a)),
      numbers: [...nums(d.commuteTime ?? ''), ...d.activities.filter((a) => !DATA.has(a)).flatMap(nums)],
    })),
    summaryNumbers: nums(words(strip(r.summary, NAMES))),
    advice: r.culturalAdvice.length,
  };
}

const ENGLISH = [
  GUIDE_TEXT.en.withinCity, GUIDE_TEXT.en.dayTripCommute, GUIDE_TEXT.en.hot, GUIDE_TEXT.en.snow, GUIDE_TEXT.en.medWinter,
  ...Object.values(GUIDE_TEXT.en.slow).flat(), ...GUIDE_TEXT.en.advice,
  GUIDE_TEXT.en.family, GUIDE_TEXT.en.solo, GUIDE_TEXT.en.familyVisit, GUIDE_TEXT.en.spiritual, GUIDE_TEXT.en.backpacker, GUIDE_TEXT.en.summer, GUIDE_TEXT.en.winter,
  'Day trip to', 'days in Morocco', 'Long transfer from', 'by ONCF train', 'km by road', 'Built from our Morocco guide', 'not enough for every stop', 'a lot of driving',
];

describe('MSJ-487 offline guide plan in the page language', () => {
  it('MSJ-487 en: English stays the default and is unchanged', () => {
    for (const p of Object.values(PLANS)) expect(plan(p, 'en')).toEqual(plan(p));
    const long = plan(LONG);
    expect(long.title).toBe('14 days in Morocco: Tangier, Fès, Merzouga, Dakhla');
    expect(long.summary).toBe('A culture route for a family through 4 destinations, with free days for family visits, ordered to keep driving short. Built from our Morocco guide. One leg is about 1870 km by road: book a domestic flight or add a day.');
    const commutes = long.itinerary.map((d) => d.commuteTime);
    expect(commutes).toContain('Within the city');
    expect(commutes).toContain('From Tangier by ONCF train (about 270 km)');
    expect(commutes).toContain('Long transfer from Merzouga (about 1870 km by road): a domestic flight is usually quicker');
    expect(long.itinerary.flatMap((d) => d.activities)).toContain('Day trip to Asilah (37 km)');
    expect(plan(SHORT).summary).toContain('2 days are not enough for every stop: Marrakech left out. Add days to include it.');
    expect(plan(DRIVE).summary).toBe('A coastal route for two through 4 destinations, ordered to keep driving short. Built from our Morocco guide. About 1070 km by road in 4 days: a lot of driving; consider fewer stops.');
  });

  it('MSJ-487 fr: the guide writes its own sentences in French', () => {
    const long = plan(LONG, 'fr');
    expect(long.title).toBe('14 jours au Maroc : Tangier, Fès, Merzouga, Dakhla');
    expect(long.summary).toBe('Un circuit culturel en famille à travers 4 destinations, avec des journées libres pour les visites en famille, dans un ordre qui limite la route. Conçu à partir de notre guide du Maroc. Une étape fait environ 1870 km par la route : réservez un vol intérieur ou ajoutez un jour.');
    const commutes = long.itinerary.map((d) => d.commuteTime);
    expect(commutes).toContain('Dans la ville');
    expect(commutes).toContain('Depuis Tangier en train ONCF (environ 270 km)');
    expect(commutes).toContain('Depuis Fès, environ 440 km par la route : bus CTM ou Supratours, grand taxi ou chauffeur');
    expect(long.itinerary.flatMap((d) => d.activities)).toContain('Excursion à la journée : Asilah (37 km)');
    expect(long.itinerary.flatMap((d) => d.activities)).toContain('Temps en famille : aucun programme');
    expect(long.culturalAdvice[0]).toBe('Habillez-vous sobrement dans les médinas et les lieux de culte ; couvrez épaules et genoux.');
    expect(plan(DRIVE, 'fr').summary).toContain('Environ 1070 km de route en 4 jours : c’est beaucoup de conduite ; envisagez moins d’étapes.');
    expect(plan(SHORT, 'fr').summary).toContain('2 jours ne suffisent pas pour toutes les étapes : Marrakech reste de côté. Ajoutez des jours pour l’inclure.');
  });

  it('MSJ-487 es: the guide writes its own sentences in Spanish', () => {
    const long = plan(LONG, 'es');
    expect(long.title).toBe('14 días en Marruecos: Tangier, Fès, Merzouga, Dakhla');
    expect(long.summary.startsWith('Una ruta cultural en familia por 4 destinos, con días libres para visitar a la familia')).toBe(true);
    const commutes = long.itinerary.map((d) => d.commuteTime);
    expect(commutes).toContain('Dentro de la ciudad');
    expect(commutes).toContain('Desde Tangier en tren de la ONCF (unos 270 km)');
    expect(commutes).toContain('Traslado largo desde Merzouga (unos 1870 km por carretera): un vuelo nacional suele ser más rápido');
    expect(long.itinerary.flatMap((d) => d.activities)).toContain('Excursión de un día a Asilah (37 km)');
    expect(long.itinerary.flatMap((d) => d.activities)).toContain('Tiempo con la familia: sin planes');
    expect(plan(DRIVE, 'es').summary).toContain('Unos 1070 km por carretera en 4 días: mucha conducción; plantéate menos paradas.');
    expect(plan(SHORT, 'es').summary).toContain('2 días no bastan para todas las paradas: Marrakech queda fuera.');
  });

  it('MSJ-487 ar: the guide writes Arabic with Arabic punctuation and no Latin letters besides place names', () => {
    const long = plan(LONG, 'ar');
    expect(long.title).toBe('14 يومًا في المغرب: Tangier، Fès، Merzouga، Dakhla');
    expect(long.itinerary.map((d) => d.commuteTime)).toContain('داخل المدينة');
    expect(long.itinerary.flatMap((d) => d.activities)).toContain('رحلة ليوم واحد إلى Asilah (37 كلم)');
    expect(long.itinerary.flatMap((d) => d.activities)).toContain('وقت مع العائلة: بلا برنامج');
    expect(plan(DRIVE, 'ar').summary).toContain('نحو 1070 كلم برًا في 4 أيام: قيادة كثيرة، ففكّر في تقليل المحطات.');
    expect(plan(SHORT, 'ar').title).toBe('يومان في المغرب: Tangier، Fès');
    for (const p of Object.values(PLANS)) {
      for (const s of ownText(plan(p, 'ar'))) {
        expect(s, s).not.toMatch(/[A-Za-z]/);
        expect(s, s).not.toMatch(/[,;?]/);
      }
    }
  });

  it('MSJ-487: no English template sentence is left in French, Spanish or Arabic plans', () => {
    for (const lang of ['fr', 'es', 'ar'] as Lang[]) {
      for (const p of Object.values(PLANS)) {
        const text = ownText(plan(p, lang)).join('\n');
        for (const en of ENGLISH) expect(text, `${lang}: ${en}`).not.toContain(en);
      }
    }
  });

  it('MSJ-487: facts are identical in every language, only the sentences change', () => {
    for (const p of Object.values(PLANS)) {
      const en = facts(plan(p, 'en'));
      for (const lang of ['fr', 'es', 'ar'] as Lang[]) expect(facts(plan(p, lang)), lang).toEqual(en);
    }
  });

  it('MSJ-487: every language has the same set of sentences as English', () => {
    const en = GUIDE_TEXT.en;
    for (const lang of LANGS) {
      const g = GUIDE_TEXT[lang];
      expect(Object.keys(g.slow).sort(), lang).toEqual(Object.keys(en.slow).sort());
      for (const k of Object.keys(en.slow)) expect(g.slow[k].length, `${lang} ${k}`).toBe(en.slow[k].length);
      expect(g.advice.length, lang).toBe(en.advice.length);
    }
  });

  it('MSJ-487: with AI off, the planner service returns the guide plan in the language it is given', async () => {
    const { data, notice } = await aiService.generateItinerary({ ...LONG, language: 'fr' });
    expect(notice).toBeTruthy();
    expect(data.title).toBe('14 jours au Maroc : Tangier, Fès, Merzouga, Dakhla');
    // The planner passes its current language.
    expect(fs.readFileSync('components/ItineraryGenerator.tsx', 'utf8')).toMatch(/generateItinerary\(\{[\s\S]*?language: lang,[\s\S]*?\}\)/);
  });
});
