// MSJ-307: city filters shared by the Destinations grid and the Explore map (MSJ-209 reuses them for the map's side list).
// Pure functions: the type of a destination, the counts behind each filter chip, and the filtered list.
import type { City } from '../types';

export type CityType = 'imperial' | 'historic' | 'desert' | 'coast' | 'mountain';

/** Display order of the type chips. */
export const CITY_TYPES: CityType[] = ['imperial', 'historic', 'desert', 'coast', 'mountain'];

const BY_CATEGORY: Record<string, CityType> = {
  'imperial city': 'imperial',
  'historic town': 'historic',
  desert: 'desert',
  'coastal city': 'coast',
  'mountain town': 'mountain',
};

/** The filter type of a destination, from its catalogue category; undefined for an unknown category. */
export function typeOf(city: Pick<City, 'category'>): CityType | undefined {
  return BY_CATEGORY[(city.category ?? '').trim().toLowerCase()];
}

export interface PlaceFilters {
  type: CityType | '';
  region: string;
}

export const NO_PLACE_FILTERS: PlaceFilters = { type: '', region: '' };

export const hasPlaceFilters = (f: PlaceFilters) => Boolean(f.type || f.region);

/** Cities that pass the type and region filters. */
export function applyPlaceFilters<T extends Pick<City, 'category' | 'region'>>(cities: T[], f: PlaceFilters): T[] {
  return cities.filter((c) => (!f.type || typeOf(c) === f.type) && (!f.region || c.region === f.region));
}

/**
 * Counts shown on the chips. Faceted: the type counts respect the chosen region and the region counts
 * respect the chosen type, so a chip never promises cities that the other filter hides.
 */
export function placeFilterCounts<T extends Pick<City, 'category' | 'region'>>(cities: T[], f: PlaceFilters) {
  const types = Object.fromEntries(CITY_TYPES.map((t) => [t, 0])) as Record<CityType, number>;
  const regions: Record<string, number> = {};
  for (const c of cities) {
    const t = typeOf(c);
    if (t && (!f.region || c.region === f.region)) types[t] += 1;
    if (c.region && (!f.type || t === f.type)) regions[c.region] = (regions[c.region] ?? 0) + 1;
  }
  const all = applyPlaceFilters(cities, { type: '', region: f.region }).length;
  return { all, types, regions };
}

/** How many cards the grid shows before "Show all". */
export const FIRST_PAGE = 12;
