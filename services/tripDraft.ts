// Shared trip draft (localStorage key mat_trip_draft): cities, dates, guests and saved items.
// Used by the Trip Planner handoff links (MSJ-418) and the My Trip Draft drawer (MSJ-417).
// `cities` holds city ids and is owned by the roadmap (hooks/useRoadmap, MSJ-414): city changes go through it.
import { setRoadmapState } from '../hooks/useRoadmap';
import { getCities } from './cityService';
import { slugify } from './slug';
import { confirmedPrice } from './pricing';
export type TripItemType = 'riad' | 'experience' | 'destination';

export interface TripItem {
  id: string;
  type: TripItemType;
  name: string;
  city?: string;
  price?: number; // per night for riads, per booking otherwise
  priceVerified?: boolean; // MSJ-297: only partner-confirmed prices count
}

export interface TripDraft {
  cities: string[];
  startDate?: string; // YYYY-MM-DD
  endDate?: string; // YYYY-MM-DD
  guests?: number;
  items?: TripItem[];
}

export interface ResolvedTripDraft extends TripDraft {
  guests: number;
  items: TripItem[];
}

export const TRIP_DRAFT_KEY = 'mat_trip_draft';
export const TRIP_DRAFT_EVENT = 'mat_trip_draft_change';

const hasStorage = (): boolean => typeof window !== 'undefined' && !!window.localStorage;
const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;
const isItem = (v: any): v is TripItem =>
  v && typeof v.id === 'string' && typeof v.name === 'string' && ['riad', 'experience', 'destination'].includes(v.type);

export const readTripDraft = (): ResolvedTripDraft => {
  const empty: ResolvedTripDraft = { cities: [], guests: 2, items: [] };
  if (!hasStorage()) return empty;
  try {
    const raw = window.localStorage.getItem(TRIP_DRAFT_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw);
    const guests = Number(parsed?.guests);
    return {
      cities: Array.isArray(parsed?.cities) ? parsed.cities.filter((c: unknown) => typeof c === 'string') : [],
      startDate: typeof parsed?.startDate === 'string' ? parsed.startDate : undefined,
      endDate: typeof parsed?.endDate === 'string' ? parsed.endDate : undefined,
      guests: Number.isInteger(guests) && guests >= 1 ? Math.min(guests, 20) : 2,
      items: Array.isArray(parsed?.items) ? parsed.items.filter(isItem) : [],
    };
  } catch {
    return empty;
  }
};

export const writeTripDraft = (draft: TripDraft): void => {
  if (!hasStorage()) return;
  window.localStorage.setItem(TRIP_DRAFT_KEY, JSON.stringify(draft));
  window.dispatchEvent(new Event(TRIP_DRAFT_EVENT));
};

// City id for a name or id ("Fès", "fes"); undefined when the city is not in the catalogue.
export const tripCityId = (city: string): string | undefined => {
  const key = slugify(city);
  return getCities().find(c => c.id === city || slugify(c.name) === key || c.slug === key)?.id;
};

/** City name for a stored id (falls back to the id). */
export const tripCityName = (id: string): string => getCities().find(c => c.id === id)?.name ?? id;

export const addTripCity = (city: string): void => {
  const id = tripCityId(city);
  if (id) setRoadmapState(prev => (prev.includes(id) ? prev : [...prev, id]));
  window.dispatchEvent(new Event(TRIP_DRAFT_EVENT));
};

export const setTripStartDate = (startDate: string | undefined): void => {
  writeTripDraft({ ...readTripDraft(), startDate: startDate || undefined });
};

// Sets both dates; an end date before the start date is dropped.
export const setTripDates = (startDate: string | undefined, endDate: string | undefined): void => {
  const end = startDate && endDate && endDate < startDate ? undefined : endDate;
  writeTripDraft({ ...readTripDraft(), startDate: startDate || undefined, endDate: end || undefined });
};

export const setTripGuests = (guests: number): void => {
  const g = Math.min(20, Math.max(1, Math.floor(Number(guests)) || 1));
  writeTripDraft({ ...readTripDraft(), guests: g });
};

export const clearTripCities = (): void => {
  setRoadmapState([]);
  window.dispatchEvent(new Event(TRIP_DRAFT_EVENT));
};

export const isTripItemSaved = (id: string): boolean => readTripDraft().items.some(i => i.id === id);

// Adds the item (and its city) when absent, removes it when present.
export const toggleTripItem = (item: TripItem): boolean => {
  const draft = readTripDraft();
  if (draft.items.some(i => i.id === item.id)) {
    writeTripDraft({ ...draft, items: draft.items.filter(i => i.id !== item.id) });
    return false;
  }
  writeTripDraft({ ...draft, items: [...draft.items, item] });
  if (item.city) addTripCity(item.city);
  return true;
};

export const removeTripItem = (id: string): void => {
  const draft = readTripDraft();
  writeTripDraft({ ...draft, items: draft.items.filter(i => i.id !== id) });
};

// MSJ-418: the planner hands off to the one catalogue page, /experiences (MSJ-409), filtered on the city.
export const buildExploreUrl = (city: string, day?: number): string => {
  const params = new URLSearchParams();
  if (!day) params.set('category', 'riads');
  params.set('city', slugify(city));
  if (day) params.set('day', String(day));
  return `/experiences?${params.toString()}`;
};

// Date for a given itinerary day, counting from the trip start. Undefined when no valid start date.
export const dayToDate = (startDate: string | undefined, day: number): string | undefined => {
  if (!startDate) return undefined;
  const m = ISO.exec(startDate);
  if (!m) return undefined;
  const base = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return new Date(base + (day - 1) * 86400000).toISOString().slice(0, 10);
};

// Nights between the two dates; 1 when either is missing, invalid or not after the start.
export const tripNights = (draft: TripDraft): number => {
  const a = draft.startDate && ISO.exec(draft.startDate);
  const b = draft.endDate && ISO.exec(draft.endDate);
  if (!a || !b) return 1;
  const diff = (Date.UTC(+b[1], +b[2] - 1, +b[3]) - Date.UTC(+a[1], +a[2] - 1, +a[3])) / 86400000;
  return diff >= 1 ? diff : 1;
};

// Non-binding estimate: riads are priced per night, other items once. MSJ-297: unconfirmed prices count as 0.
export const tripSubtotal = (draft: TripDraft): number => {
  const nights = tripNights(draft);
  return (draft.items ?? []).reduce((sum, i) => sum + (confirmedPrice(i) ?? 0) * (i.type === 'riad' ? nights : 1), 0);
};
