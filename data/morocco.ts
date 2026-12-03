// Single source for Morocco destinations: morocco.json is bundled for offline
// use and turned into the Supabase seed by scripts/gen-morocco-seed.mjs.
import { City } from '../types';
import cities from './morocco.json';

export const MOROCCO_REGIONS = [
  'Tanger-Tétouan-Al Hoceïma', 'Oriental', 'Fès-Meknès', 'Rabat-Salé-Kénitra', 'Béni Mellal-Khénifra',
  'Casablanca-Settat', 'Marrakech-Safi', 'Drâa-Tafilalet', 'Souss-Massa', 'Guelmim-Oued Noun',
  'Laâyoune-Sakia El Hamra', 'Dakhla-Oued Ed-Dahab',
] as const;

export const MOROCCO_CITIES = cities as City[];
