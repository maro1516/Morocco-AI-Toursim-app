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
    // One pass, no array copy per place (the old spread made grouping quadratic).
    const byCity = new Map<string, Place[]>();
    for (const row of p.data ?? []) {
      const list = byCity.get(row.city_id);
      if (list) list.push(toPlace(row));
      else byCity.set(row.city_id, [toPlace(row)]);
    }
    cities = c.data.map((row) => toCity(row, byCity.get(row.id) ?? []));
    listeners.forEach((l) => l());
  })().catch((err) => {
    // Offline or network error: keep the bundled copy and let the next screen try again,
    // instead of keeping a failed request forever (and an unhandled rejection per screen).
    console.warn('Using bundled destinations:', err instanceof Error ? err.message : err);
    loading = null;
  });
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

// findCity runs for every city mention (guide, AI answers, planner): normalise the names once
// per city list instead of twice per city on every call.
let index: { list: City[]; names: string[] } | null = null;
const normalisedNames = () => {
  if (index?.list !== cities) index = { list: cities, names: cities.map((c) => norm(c.name)) };
  return index.names;
};

export const findCity = (nameOrId: string): City | undefined => {
  const key = norm(nameOrId);
  if (!key) return undefined;
  const names = normalisedNames();
  const exact = cities.findIndex((c, i) => c.id === nameOrId || names[i] === key);
  if (exact >= 0) return cities[exact];
  const loose = names.findIndex((n) => key.includes(n) || n.startsWith(key));
  return loose >= 0 ? cities[loose] : undefined;
};

export function useCities(): City[] {
  useEffect(() => {
    loadCities();
  }, []);
  return useSyncExternalStore(subscribe, getCities, getCities);
}
