import { useCallback, useSyncExternalStore } from 'react';

const KEY = 'mat_roadmap_v1';
export const DRAFT_KEY = 'mat_trip_draft';

function load(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
  } catch { return []; }
}

// MSJ-307: one trip for the whole page. Before, each component that called useRoadmap() kept its own copy,
// so a city added from a card did not reach the map's "Your trip route" until a reload.
let state: string[] | null = null;
const listeners = new Set<() => void>();
const current = () => (state ??= load());

function write(next: string[]) {
  if (next === state) return;
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
    // MSJ-414: the shared trip state other pages read (`mat_trip_draft`); MSJ-417 adds dates, guests and items.
    const draft = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? '{}') ?? {};
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ ...draft, cities: next }));
  } catch { /* storage blocked */ }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Another tab changed the trip: follow it.
  const onStorage = (e: StorageEvent) => { if (e.key === KEY) { state = load(); listener(); } };
  if (typeof window !== 'undefined') window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    if (typeof window !== 'undefined') window.removeEventListener('storage', onStorage);
  };
}

/** Replaces the trip (also used by tests to start from an empty trip). */
export function setRoadmapState(next: string[] | ((prev: string[]) => string[])) {
  write(typeof next === 'function' ? next(current()) : next);
}

/** Cities the traveller picked, shared by every component and kept on this device so a reload (or no signal) does not lose them. */
export const useRoadmap = () => {
  const roadmap = useSyncExternalStore(subscribe, current, current);

  const addToRoadmap = useCallback((cityId: string) => {
    setRoadmapState((prev) => (prev.includes(cityId) ? prev : [...prev, cityId]));
  }, []);

  const removeFromRoadmap = useCallback((cityId: string) => {
    setRoadmapState((prev) => (prev.includes(cityId) ? prev.filter((id) => id !== cityId) : prev));
  }, []);

  const isInRoadmap = useCallback((cityId: string) => roadmap.includes(cityId), [roadmap]);

  return { roadmap, setRoadmap: setRoadmapState, addToRoadmap, removeFromRoadmap, isInRoadmap };
};
