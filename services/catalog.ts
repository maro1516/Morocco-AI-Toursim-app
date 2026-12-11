// MSJ-413/414 (epic MSJ-409; grows in MSJ-416): one "Experiences & Riads" catalogue. The riads, treks, food walks and events from
// constants.tsx plus the bookable activities of data/morocco.json, in one list with one set of category names
// (the same names in the top bar, the filter pills, the home links and the footer). Pure functions, no fetch.
import { RIADS, SAHARA_TREKS, CULTURAL_EVENTS, FOOD_EXPERIENCES } from '../constants';
import type { City } from '../types';
import { slugify } from './slug';

export type CatalogCategory = 'riads' | 'treks' | 'food' | 'activities' | 'events' | 'chauffeurs';
/** Display order of the filter pills (after "All"). */
// 'chauffeurs' (car rental with a driver) comes from the database, not from constants: services/chauffeurs.ts.
export const CATALOG_CATEGORIES: CatalogCategory[] = ['riads', 'treks', 'food', 'activities', 'events', 'chauffeurs'];

export interface CatalogItem {
  id: string;
  category: CatalogCategory;
  title: string;
  /** City name as written in the catalogue ("Fès"); `citySlug` is its URL form ("fes"). */
  city?: string;
  citySlug?: string;
  image: string;
  description: string;
  tags: string[];
  price?: number;
  priceVerified?: boolean;
  facts?: { label: string; value: string }[];
  itinerary?: { day: number; title: string; description: string }[];
  subtitle?: string;
}

// The trek data has no city field: the start town is the city the traveller adds or opens.
const TREK_CITY: Record<string, string> = { 'trek-01': 'Merzouga', 'trek-02': 'Zagora' };

export function buildCatalog(cities: Pick<City, 'name' | 'places'>[]): CatalogItem[] {
  const withCity = (city?: string) => (city ? { city, citySlug: slugify(city) } : {});
  const items: CatalogItem[] = [
    ...RIADS.map((r) => ({
      id: r.id, category: 'riads' as const, title: r.name, ...withCity(r.city), image: r.image, description: r.description,
      tags: r.amenities, price: r.price, subtitle: r.city,
    })),
    ...SAHARA_TREKS.map((tr) => ({
      id: tr.id, category: 'treks' as const, title: tr.title, ...withCity(TREK_CITY[tr.id]), image: tr.image, description: tr.description,
      tags: tr.highlights, price: tr.price, itinerary: tr.itinerary, subtitle: tr.duration,
      facts: [{ label: 'duration', value: tr.duration }, { label: 'level', value: tr.difficulty }],
    })),
    ...FOOD_EXPERIENCES.map((f) => ({
      id: f.id, category: 'food' as const, title: f.title, ...withCity(f.city), image: f.image, description: f.description,
      tags: f.menuHighlights, price: f.price, subtitle: f.duration,
    })),
    ...CULTURAL_EVENTS.map((e) => ({
      id: e.id, category: 'events' as const, title: e.name, ...withCity(e.city), image: e.image, description: e.description,
      tags: [e.category], subtitle: e.city,
    })),
  ];
  for (const c of cities) {
    for (const p of c.places ?? []) {
      if (p.category !== 'Activity' || !p.image) continue;
      items.push({
        id: `place-${p.id}`, category: 'activities', title: p.name, ...withCity(c.name), image: p.image, description: p.description,
        tags: [], price: p.price, priceVerified: (p as { priceVerified?: boolean }).priceVerified, subtitle: c.name,
      });
    }
  }
  return items;
}

export interface CatalogFilter {
  category: CatalogCategory | '';
  /** City slugs; empty means all of Morocco. */
  cities: string[];
}

export function filterCatalog(items: CatalogItem[], f: CatalogFilter): CatalogItem[] {
  return items.filter((i) => (!f.category || i.category === f.category) && (!f.cities.length || (i.citySlug && f.cities.includes(i.citySlug))));
}

/** Counts per category for the pills, respecting the city filter. */
export function catalogCounts(items: CatalogItem[], cities: string[]) {
  const inCity = filterCatalog(items, { category: '', cities });
  const counts = Object.fromEntries(CATALOG_CATEGORIES.map((c) => [c, 0])) as Record<CatalogCategory, number>;
  for (const i of inCity) counts[i.category] += 1;
  return { all: inCity.length, ...counts };
}

/** /experiences?category=riads&city=marrakech,fes → filter. Unknown values are ignored. */
export function parseCatalogQuery(search: string): CatalogFilter {
  const q = new URLSearchParams(search);
  const cat = q.get('category') ?? '';
  const category = (CATALOG_CATEGORIES as string[]).includes(cat) ? (cat as CatalogCategory) : '';
  const cities = (q.get('city') ?? '').split(',').map((s) => slugify(s)).filter(Boolean);
  return { category, cities };
}

export function catalogQuery(f: CatalogFilter): string {
  const q = new URLSearchParams();
  if (f.category) q.set('category', f.category);
  if (f.cities.length) q.set('city', f.cities.join(','));
  const s = q.toString();
  return s ? `?${s.replace(/%2C/g, ',')}` : '';
}

/** True when the catalogue lists something in `city` (of `category` when given). The planner uses it so a
 *  day's "Browse riads" and "Add experiences" links never lead to an empty page. */
export function cityHasListings(items: CatalogItem[], city: string, category?: CatalogCategory): boolean {
  const slug = slugify(city);
  return !!slug && items.some((i) => i.citySlug === slug && (!category || i.category === category));
}
