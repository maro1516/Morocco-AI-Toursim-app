// Single source for Morocco destinations: morocco.json is bundled for offline
// use and turned into the Supabase seed by scripts/gen-morocco-seed.mjs.
import { City, CityExperience, CulturalEvent, FoodExperience, Riad, SaharaTrek } from '../types';
import cities from './morocco.json';

export const MOROCCO_REGIONS = [
  'Tanger-Tétouan-Al Hoceïma', 'Oriental', 'Fès-Meknès', 'Rabat-Salé-Kénitra', 'Béni Mellal-Khénifra',
  'Casablanca-Settat', 'Marrakech-Safi', 'Drâa-Tafilalet', 'Souss-Massa', 'Guelmim-Oued Noun',
  'Laâyoune-Sakia El Hamra', 'Dakhla-Oued Ed-Dahab',
] as const;

export const MOROCCO_CITIES = cities as City[];

// MSJ-378: riads, treks, events and food live on their city (`experiences`) in morocco.json.
// They are not in the database yet (no table fits), so they are always read from the bundle.
type Kind = CityExperience['kind'];
type OfKind<K extends Kind> = Extract<CityExperience, { kind: K }>;

/** A Sahara trek with the town it starts from (the city it is stored on). */
export type CityTrek = SaharaTrek & { city: string };

function ofKind<K extends Kind>(kind: K): (Omit<OfKind<K>, 'kind'> & { city: string })[] {
  return MOROCCO_CITIES
    .flatMap((c) => (c.experiences ?? [])
      .filter((e): e is OfKind<K> => e.kind === kind)
      .map(({ kind: _kind, ...e }) => ({ ...e, city: c.name })))
    .sort((a, b) => a.id.localeCompare(b.id));
}

const RIADS: Riad[] = ofKind('riad');
const TREKS: CityTrek[] = ofKind('trek');
const EVENTS: CulturalEvent[] = ofKind('event');
const FOOD: FoodExperience[] = ofKind('food');

export const riads = (): Riad[] => RIADS;
export const treks = (): CityTrek[] => TREKS;
export const events = (): CulturalEvent[] => EVENTS;
export const foodExperiences = (): FoodExperience[] => FOOD;
