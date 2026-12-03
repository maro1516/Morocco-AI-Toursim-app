// Morocco destinations. The bundled dataset renders instantly and offline;
// the Supabase copy (same source, see scripts/gen-morocco-seed.mjs) replaces
// it once loaded so content can be updated without a redeploy.
import { useEffect, useSyncExternalStore } from 'react';
import { slugify } from './slug';
import { MOROCCO_CITIES } from '../data/morocco';
import { City, Place } from '../types';
import { supabase } from './supabaseClient';

let cities: City[] = MOROCCO_CITIES;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

type Row = Record<string, any>;

const toPlace = (r: Row): Place => ({
  id: r.id, name: r.name, description: r.description, image: r.image_url ?? '', price: Number(r.price),
  category: r.category,
  ...(r.lat != null && r.lng != null ? { coordinates: { lat: Number(r.lat), lng: Number(r.lng) } } : {}),
});

const toCity = (r: Row, places: Place[]): City => ({
  id: r.id, name: r.name, slug: slugify(r.name), description: r.description, image: r.image_url ?? '', category: r.category,
  region: r.region, coordinates: { lat: Number(r.lat), lng: Number(r.lng) }, budget: r.budget ?? undefined,
  unesco: r.unesco, tags: r.tags ?? [], highlights: r.highlights ?? [], climate: r.climate ?? undefined, places,
});

export function loadCities(): Promise<void> {
  loading ??= (async () => {
    const [c, p] = await Promise.all([
      supabase.from('cities').select('*').order('sort_order'),
      supabase.from('places').select('*').order('sort_order'),
    ]);
    if (c.error || p.error || !c.data?.length) {
      console.warn('Using bundled destinations:', c.error?.message ?? p.error?.message ?? 'no rows');
      return;
    }
    const byCity = new Map<string, Place[]>();
    for (const row of p.data ?? []) {
      byCity.set(row.city_id, [...(byCity.get(row.city_id) ?? []), toPlace(row)]);
    }
    cities = c.data.map((row) => toCity(row, byCity.get(row.id) ?? []));
    listeners.forEach((l) => l());
  })();
  return loading;
}

/** Forces a fresh read from the database (after an admin edit). */
export function reloadCities(): Promise<void> {
  loading = null;
  return loadCities();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export const getCities = () => cities;

/** Lower-case and strip accents so "Fes", "Fès" and "FÈS" match. */
const norm = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase();

export const findCity = (nameOrId: string): City | undefined => {
  const key = norm(nameOrId);
  if (!key) return undefined;
  return cities.find((c) => c.id === nameOrId || norm(c.name) === key)
    ?? cities.find((c) => key.includes(norm(c.name)) || norm(c.name).startsWith(key));
};

export function useCities(): City[] {
  useEffect(() => {
    loadCities();
  }, []);
  return useSyncExternalStore(subscribe, getCities, getCities);
}
