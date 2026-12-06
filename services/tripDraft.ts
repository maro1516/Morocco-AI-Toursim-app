// Shared trip draft (localStorage key mat_trip_draft) used by the Trip Planner handoff links.
export interface TripDraft {
  cities: string[];
  startDate?: string; // YYYY-MM-DD
}

export const TRIP_DRAFT_KEY = 'mat_trip_draft';

const hasStorage = (): boolean => typeof window !== 'undefined' && !!window.localStorage;

export const readTripDraft = (): TripDraft => {
  if (!hasStorage()) return { cities: [] };
  try {
    const raw = window.localStorage.getItem(TRIP_DRAFT_KEY);
    if (!raw) return { cities: [] };
    const parsed = JSON.parse(raw);
    return {
      cities: Array.isArray(parsed?.cities) ? parsed.cities.filter((c: unknown) => typeof c === 'string') : [],
      startDate: typeof parsed?.startDate === 'string' ? parsed.startDate : undefined,
    };
  } catch {
    return { cities: [] };
  }
};

export const writeTripDraft = (draft: TripDraft): void => {
  if (hasStorage()) window.localStorage.setItem(TRIP_DRAFT_KEY, JSON.stringify(draft));
};

export const addTripCity = (city: string): void => {
  const draft = readTripDraft();
  if (!draft.cities.includes(city)) writeTripDraft({ ...draft, cities: [...draft.cities, city] });
};

export const setTripStartDate = (startDate: string | undefined): void => {
  writeTripDraft({ ...readTripDraft(), startDate: startDate || undefined });
};

export const clearTripCities = (): void => {
  writeTripDraft({ ...readTripDraft(), cities: [] });
};

export const buildExploreUrl = (city: string, day?: number): string => {
  const params = new URLSearchParams({ explore: 'riads', city });
  if (day) params.set('day', String(day));
  return `/?${params.toString()}`;
};

// Date for a given itinerary day, counting from the trip start. Undefined when no valid start date.
export const dayToDate = (startDate: string | undefined, day: number): string | undefined => {
  if (!startDate) return undefined;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(startDate);
  if (!m) return undefined;
  const base = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return new Date(base + (day - 1) * 86400000).toISOString().slice(0, 10);
};
