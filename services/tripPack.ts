// Sahara mode trip pack: everything a traveller needs with no signal, stored on
// the device (localStorage). Built from the roadmap and the last itinerary.
import { useSyncExternalStore } from 'react';
import type { City, ItineraryResponse } from '../types';
import { itineraryToText } from './itineraryUtils';

export interface PackCity {
  id: string;
  name: string;
  description?: string;
  highlights: string[];
  coordinates?: { lat: number; lng: number };
  climate?: City['climate'];
}

export interface TripPack {
  savedAt: string;
  cities: PackCity[];
  itinerary?: string;
}

const PACK_KEY = 'mat_trip_pack_v1';
const LAST_ITINERARY_KEY = 'mat_last_itinerary_v1';
const listeners = new Set<() => void>();

const read = <T,>(key: string): T | null => {
  try { const raw = localStorage.getItem(key); return raw ? (JSON.parse(raw) as T) : null; } catch { return null; }
};
const write = (key: string, value: unknown) => {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
};

let cached: TripPack | null = read<TripPack>(PACK_KEY);
const notify = () => listeners.forEach((l) => l());

export const getTripPack = () => cached;

/** Remembers the latest generated itinerary so it can go into the pack. */
export function rememberItinerary(it: ItineraryResponse) {
  write(LAST_ITINERARY_KEY, itineraryToText(it));
}

/** Saves the pack for the given cities (and the last itinerary, if any). Returns false if storage is unavailable. */
export function saveTripPack(cities: City[]): boolean {
  const pack: TripPack = {
    savedAt: new Date().toISOString(),
    cities: cities.map(({ id, name, description, highlights, coordinates, climate }) => ({ id, name, description, highlights, coordinates, climate })),
    itinerary: read<string>(LAST_ITINERARY_KEY) ?? undefined,
  };
  if (!write(PACK_KEY, pack)) return false;
  cached = pack;
  notify();
  return true;
}

export function clearTripPack() {
  try { localStorage.removeItem(PACK_KEY); } catch { /* storage blocked */ }
  cached = null;
  notify();
}

export function useTripPack(): TripPack | null {
  return useSyncExternalStore(
    (l) => { listeners.add(l); return () => { listeners.delete(l); }; },
    getTripPack,
    getTripPack,
  );
}

/** Online/offline state of the browser. */
export function useOnline(): boolean {
  return useSyncExternalStore(
    (l) => { window.addEventListener('online', l); window.addEventListener('offline', l); return () => { window.removeEventListener('online', l); window.removeEventListener('offline', l); }; },
    () => navigator.onLine,
    () => true,
  );
}
