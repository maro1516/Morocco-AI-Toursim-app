// MSJ-238/239/241 (epic MSJ-237): get a visitor to a full itinerary in one or two taps.
// Ready-made trips, moods and "Surprise me" only use real destinations from data/morocco.json;
// the planner then builds the days with the offline guide (or the AI when it is on), so nothing
// here invents durations, prices or places. Unit tests check every city name against the data.
import type { City } from '../types';

export type Style = 'adventure' | 'relaxation' | 'culture' | 'business' | 'history' | 'art' | 'coastal' | 'culinary';

export interface ReadyTrip {
  id: string;
  days: number;
  /** Cities in travel order (names exactly as in data/morocco.json). */
  cities: string[];
  style: Style;
  interests: string[];
  /** i18n keys: title and one-line pitch. */
  titleKey: string;
  pitchKey: string;
  /** Destination whose photo illustrates the card. */
  cover: string;
}

export const READY_TRIPS: ReadyTrip[] = [
  {
    id: 'marrakech-atlas-4', days: 4, cities: ['Marrakech', 'Imlil & Toubkal'], style: 'adventure',
    interests: ['Culture', 'Hiking'], titleKey: 'quick.trip.atlas.title', pitchKey: 'quick.trip.atlas.pitch', cover: 'Imlil & Toubkal',
  },
  {
    id: 'imperial-7', days: 7, cities: ['Rabat', 'Meknès', 'Volubilis & Moulay Idriss', 'Fès'], style: 'history',
    interests: ['History', 'Architecture', 'Artisans'], titleKey: 'quick.trip.imperial.title', pitchKey: 'quick.trip.imperial.pitch', cover: 'Fès',
  },
  {
    id: 'desert-coast-10', days: 10, cities: ['Marrakech', 'Aït Ben Haddou', 'Dadès Valley', 'Merzouga', 'Essaouira'], style: 'adventure',
    interests: ['Desert', 'Adventure', 'Beach'], titleKey: 'quick.trip.desert.title', pitchKey: 'quick.trip.desert.pitch', cover: 'Merzouga',
  },
];

export type MoodId = 'dunes' | 'medinas' | 'ocean' | 'mountains' | 'food' | 'y-beach' | 'y-nights' | 'y-snow' | 'y-adrenaline';

export interface Mood {
  id: MoodId;
  labelKey: string;
  style: Style;
  /** Tags used in data/morocco.json; the guide ranks destinations by them. */
  interests: string[];
}

export const MOODS: Mood[] = [
  { id: 'dunes', labelKey: 'quick.mood.dunes', style: 'adventure', interests: ['Desert', 'Stargazing', 'Camping'] },
  { id: 'medinas', labelKey: 'quick.mood.medinas', style: 'culture', interests: ['History', 'Artisans', 'Architecture', 'Culture'] },
  { id: 'ocean', labelKey: 'quick.mood.ocean', style: 'coastal', interests: ['Beach', 'Surf', 'Seafood'] },
  { id: 'mountains', labelKey: 'quick.mood.mountains', style: 'adventure', interests: ['Hiking', 'Mountains', 'Nature'] },
  { id: 'food', labelKey: 'quick.mood.food', style: 'culinary', interests: ['Shopping', 'Seafood', 'Culture'] },
];

/**
 * Youth section moods (epic MSJ-336, MSJ-340). Kept apart from MOODS so the home quick start stays at 5.
 * Tags are real tags in data/morocco.json (a test checks it). Nothing here claims an event, a venue or a price.
 */
export const YOUTH_MOODS: Mood[] = [
  { id: 'y-beach', labelKey: 'youth.mood.beach', style: 'coastal', interests: ['Beach', 'Surf', 'Sun'] },
  { id: 'y-nights', labelKey: 'youth.mood.nights', style: 'culture', interests: ['Nightlife', 'Culture', 'Beach'] },
  { id: 'y-snow', labelKey: 'youth.mood.snow', style: 'adventure', interests: ['Mountains', 'Nature', 'Hiking'] },
  { id: 'y-adrenaline', labelKey: 'youth.mood.adrenaline', style: 'adventure', interests: ['Surf', 'Kitesurf', 'Hiking', 'Adventure'] },
];

export const DEFAULT_DAYS = 7;

/**
 * MSJ-440: the sample trip previewed under the home hero (components/SampleItineraryPreview.tsx).
 * Kept out of READY_TRIPS so the quick start still offers three choices; readyTrip() finds it, so
 * "Customize this trip" opens /planner?trip=<id> and the planner pre-fills and builds it like a ready trip.
 * scripts/prerender.mjs repeats the id and cities for the static home (test/sampleItinerary.test.tsx keeps them in step).
 */
export const SAMPLE_TRIP: ReadyTrip = {
  id: 'marrakech-merzouga-3', days: 3, cities: ['Marrakech', 'Aït Ben Haddou', 'Merzouga'], style: 'adventure',
  interests: ['Adventure', 'History', 'Culture'], titleKey: 'sample.title', pitchKey: 'sample.pitch', cover: 'Merzouga',
};

export const readyTrip = (id: string | null | undefined) => [...READY_TRIPS, SAMPLE_TRIP].find((t) => t.id === id);
export const mood = (id: string | null | undefined) => [...MOODS, ...YOUTH_MOODS].find((m) => m.id === id);

// ---------- Surprise me ----------
const RECENT_KEY = 'mat_surprise_recent_v1';
const RECENT_MAX = 5;

function readRecent(): string[] {
  try {
    const v = JSON.parse(sessionStorage.getItem(RECENT_KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}
function writeRecent(ids: string[]) {
  try { sessionStorage.setItem(RECENT_KEY, JSON.stringify(ids.slice(-RECENT_MAX))); } catch { /* storage blocked */ }
}

/**
 * A random destination with a photo, never one of the last 5 shown in this session.
 * Every destination has the same chance: no sponsored or paid weighting.
 */
export function pickSurprise(cities: City[], random: () => number = Math.random, recent: string[] = readRecent()): City | undefined {
  const withPhoto = cities.filter((c) => c.image && c.id);
  if (!withPhoto.length) return undefined;
  const fresh = withPhoto.filter((c) => !recent.includes(c.id));
  const pool = fresh.length ? fresh : withPhoto;
  const pick = pool[Math.floor(random() * pool.length) % pool.length];
  writeRecent([...recent, pick.id]);
  return pick;
}

/** Short teaser for the reveal card: the first sentence of the destination description, at most 140 characters. */
export function teaser(city: City): string {
  const text = String(city.description ?? '').trim();
  // No regex lookbehind: it is a syntax error on iOS Safari before 16.4 and would stop the whole bundle loading.
  const m = /^.*?[.!?](?=\s|$)/.exec(text);
  const first = m ? m[0] : text;
  if (first.length <= 140) return first;
  return first.slice(0, 139).replace(/\s+\S*$/, '') + '…';
}

export type Season = 'spring' | 'summer' | 'autumn' | 'winter';

/**
 * Best season from the destination's own climate data: the season whose daytime high is closest
 * to a comfortable 25 °C, with rainy days as a tie-breaker. Undefined when there is no climate data.
 */
export function bestSeason(city: City): Season | undefined {
  const c = city.climate as Record<Season, { high: number; rain_days: number }> | undefined;
  if (!c) return undefined;
  const seasons = (['spring', 'summer', 'autumn', 'winter'] as const).filter((s) => c[s] && typeof c[s].high === 'number');
  if (!seasons.length) return undefined;
  const cost = (s: Season) => Math.abs(c[s].high - 25) + c[s].rain_days * 0.3;
  return seasons.reduce((a, b) => (cost(b) < cost(a) ? b : a));
}
