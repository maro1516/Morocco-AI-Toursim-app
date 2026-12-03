import { HERO_PHOTOS, PHOTOS } from './data/photos';

export interface ImageEntry {
  id: string;
  label: string;
  defaultUrl: string;
  currentUrl?: string;
  group: string;
}

// Images an admin can override from the Images tab. Destination photos live in
// data/morocco.json (and the cities/places tables), so they are not listed here.
export const defaultImageRegistry: ImageEntry[] = [
  { id: 'hero-1', label: 'Sahara Gold', defaultUrl: HERO_PHOTOS.sahara, group: 'Hero Images' },
  { id: 'hero-2', label: 'Marrakech Red', defaultUrl: HERO_PHOTOS.marrakech, group: 'Hero Images' },
  { id: 'hero-3', label: 'The Blue Pearl', defaultUrl: HERO_PHOTOS.chefchaouen, group: 'Hero Images' },
  { id: 'hero-4', label: 'Atlantic Breeze', defaultUrl: HERO_PHOTOS.essaouira, group: 'Hero Images' },
  { id: 'riad-1', label: 'Riad courtyard', defaultUrl: PHOTOS.riad, group: 'Riads' },
  { id: 'trek-1', label: 'Erg Chebbi dunes', defaultUrl: PHOTOS.sahara, group: 'Sahara Treks' },
  { id: 'event-1', label: 'Gnaoua Festival', defaultUrl: PHOTOS.gnaoua, group: 'Cultural Events' },
  { id: 'food-1', label: 'Traditional Tagine', defaultUrl: PHOTOS.tagine, group: 'Food Experiences' },
  { id: 'souk-1', label: 'Spice souk', defaultUrl: PHOTOS.spices, group: 'Market' },
];
