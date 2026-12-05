// MSJ-209: what the Explore map page lists and pins. Pure functions so the page and its tests share them.
// Only places from data/morocco.json (via useCities) that have coordinates: nothing invented, no prices.
import type { City, Place } from '../types';
import { getDistance } from './routeUtils';

export type ItemKind = 'city' | 'stay' | 'food' | 'experience' | 'sight';

/** Display order of the kind chips. */
export const ITEM_KINDS: ItemKind[] = ['city', 'sight', 'experience', 'stay', 'food'];

export interface MapItem {
  id: string;
  kind: ItemKind;
  name: string;
  /** The city itself, or the city the place belongs to (used for "Add to my trip" and the city page). */
  cityId: string;
  cityName: string;
  region?: string;
  lat: number;
  lng: number;
  description?: string;
}

const KIND_OF: Record<Place['category'], ItemKind> = {
  Hotel: 'stay', Camp: 'stay', Restaurant: 'food', Activity: 'experience', Landmark: 'sight',
};

/** Cities and their places that have coordinates, as one flat list. */
export function mapItems(cities: City[]): MapItem[] {
  const out: MapItem[] = [];
  for (const c of cities) {
    if (c.coordinates) {
      out.push({ id: c.id, kind: 'city', name: c.name, cityId: c.id, cityName: c.name, region: c.region,
        lat: c.coordinates.lat, lng: c.coordinates.lng, description: c.description });
    }
    for (const p of c.places ?? []) {
      if (!p.coordinates || !KIND_OF[p.category]) continue;
      out.push({ id: p.id, kind: KIND_OF[p.category], name: p.name, cityId: c.id, cityName: c.name, region: c.region,
        lat: p.coordinates.lat, lng: p.coordinates.lng, description: p.description });
    }
  }
  return out;
}

export interface ItemFilters { kind: ItemKind | ''; region: string }
export const NO_ITEM_FILTERS: ItemFilters = { kind: '', region: '' };

export function filterItems(items: MapItem[], f: ItemFilters): MapItem[] {
  return items.filter((i) => (!f.kind || i.kind === f.kind) && (!f.region || i.region === f.region));
}

/** Faceted counts: kinds respect the region, regions respect the kind. */
export function itemCounts(items: MapItem[], f: ItemFilters) {
  const kinds = Object.fromEntries(ITEM_KINDS.map((k) => [k, 0])) as Record<ItemKind, number>;
  const regions: Record<string, number> = {};
  for (const i of items) {
    if (!f.region || i.region === f.region) kinds[i.kind] += 1;
    if (i.region && (!f.kind || i.kind === f.kind)) regions[i.region] = (regions[i.region] ?? 0) + 1;
  }
  return { all: filterItems(items, { kind: '', region: f.region }).length, kinds, regions };
}

export interface Bounds { south: number; west: number; north: number; east: number }

export const inBounds = (i: Pick<MapItem, 'lat' | 'lng'>, b: Bounds) =>
  i.lat >= b.south && i.lat <= b.north && i.lng >= b.west && i.lng <= b.east;

export interface Cluster { id: string; lat: number; lng: number; items: MapItem[] }

/** At zoom 8 and closer every item stands alone; further out, items in the same grid cell merge into one pin. */
export const CLUSTER_UNTIL_ZOOM = 8;

export function clusterItems(items: MapItem[], zoom: number): Cluster[] {
  if (zoom >= CLUSTER_UNTIL_ZOOM) return items.map((i) => ({ id: i.id, lat: i.lat, lng: i.lng, items: [i] }));
  const cell = 2 ** (CLUSTER_UNTIL_ZOOM - 1 - zoom) * 0.5; // degrees: zoom 7 → 0.5°, 6 → 1°, 5 → 2°
  const cells = new Map<string, MapItem[]>();
  for (const i of items) {
    const key = `${Math.floor(i.lat / cell)}:${Math.floor(i.lng / cell)}`;
    cells.set(key, [...(cells.get(key) ?? []), i]);
  }
  return [...cells.entries()].map(([key, group]) => ({
    id: group.length === 1 ? group[0].id : `cluster-${key}`,
    lat: group.reduce((s, i) => s + i.lat, 0) / group.length,
    lng: group.reduce((s, i) => s + i.lng, 0) / group.length,
    items: group,
  }));
}

export type Season = 'spring' | 'summer' | 'autumn' | 'winter';

export function seasonOf(date: Date): Season {
  const m = date.getMonth();
  return m >= 2 && m <= 4 ? 'spring' : m >= 5 && m <= 7 ? 'summer' : m >= 8 && m <= 10 ? 'autumn' : 'winter';
}

export type Suggestion =
  | { city: City; why: 'near'; km: number }
  | { city: City; why: 'season'; high: number };

/**
 * Rules, not AI (MSJ-209): with a place selected, the closest other cities; otherwise cities with mild
 * weather this season (18 to 32 °C highs, few rainy days), driest first. Uses only our climate data.
 */
export function suggestCities(cities: City[], selected: MapItem | null, season: Season, n = 3): Suggestion[] {
  const located = cities.filter((c) => c.coordinates);
  if (selected) {
    return located
      .filter((c) => c.id !== selected.cityId)
      .map((c) => ({ city: c, why: 'near' as const, km: Math.round(getDistance(selected.lat, selected.lng, c.coordinates!.lat, c.coordinates!.lng)) }))
      .sort((a, b) => a.km - b.km)
      .slice(0, n);
  }
  return located
    .filter((c) => { const w = c.climate?.[season]; return w && w.high >= 18 && w.high <= 32 && w.rain_days <= 8; })
    .sort((a, b) => a.climate![season].rain_days - b.climate![season].rain_days || a.name.localeCompare(b.name))
    .slice(0, n)
    .map((c) => ({ city: c, why: 'season' as const, high: Math.round(c.climate![season].high) }));
}
