// MSJ-250 / MSJ-253: the map's offline brain. Plain keyword and tag matching over data/morocco.json,
// so asking the map, the filters and the route work with the AI off. Every city, distance and
// route comes from the dataset; nothing is invented. The AI answer (MSJ-255) is validated against
// the same names and shown with its own label.
import type { City } from '../types';
import { getDistance } from './routeUtils';
import { MOODS, bestSeason, type MoodId, type Season } from './quickTrips';

export type MapSource = 'guide' | 'ai';

export interface MapAnswer {
  /** Cities to highlight on the map. */
  cities: City[];
  /** Cities in travel order, drawn as a route (empty when the question asks no trip). */
  route: City[];
  /** One short sentence explaining the match. */
  reason: string;
  source: MapSource;
}

export const EMPTY_ANSWER: MapAnswer = { cities: [], route: [], reason: '', source: 'guide' };

/** Accent-insensitive, lower-case text. (No regex lookbehind: iOS Safari < 16.4.) */
export const normText = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Words that map onto dataset tags (English and French words people type on a map). */
const INTENTS: { words: string[]; tags: string[]; label: string }[] = [
  { words: ['beach', 'beaches', 'plage', 'plages', 'sea', 'ocean', 'coast', 'surf', 'kite'], tags: ['Beach', 'Surf', 'Kitesurf'], label: 'beaches' },
  { words: ['desert', 'sahara', 'dune', 'dunes', 'camel'], tags: ['Desert', 'Camping', 'Stargazing'], label: 'desert' },
  { words: ['mountain', 'mountains', 'hike', 'hiking', 'trek', 'atlas', 'montagne', 'montagnes', 'randonnee'], tags: ['Hiking', 'Mountains', 'Nature'], label: 'mountains' },
  { words: ['food', 'eat', 'cuisine', 'seafood', 'manger'], tags: ['Food', 'Seafood'], label: 'food' },
  { words: ['medina', 'medinas', 'history', 'historic', 'culture', 'art', 'artisans', 'souk', 'souks'], tags: ['History', 'Culture', 'Architecture', 'Artisans'], label: 'culture' },
];

const DAYS_RE = /(\d{1,2})\s*(?:days?|jours?|nights?|nuits?)/;

/** Cities whose name (or a part of a double name, e.g. "Imlil & Toubkal") appears in the text. */
export function citiesNamedIn(text: string, cities: City[]): City[] {
  const t = normText(text);
  return cities.filter((c) => normText(c.name).split(/\s*&\s*/).some((part) => part.length > 2 && t.includes(part)));
}

/** Nearest-neighbour route from `start`, through `count` cities, each with coordinates. */
export function routeFrom(start: City, cities: City[], count: number): City[] {
  const route: City[] = [start];
  const pool = cities.filter((c) => c.coordinates && c.id !== start.id);
  while (route.length < count && pool.length) {
    const last = route[route.length - 1];
    let best = 0;
    let bestKm = Infinity;
    pool.forEach((c, i) => {
      const km = getDistance(last.coordinates!.lat, last.coordinates!.lng, c.coordinates!.lat, c.coordinates!.lng);
      if (km < bestKm) { bestKm = km; best = i; }
    });
    route.push(pool.splice(best, 1)[0]);
  }
  return route;
}

/**
 * Answers a question typed on the map from the guide.
 * Examples: "beaches near Agadir" (cities tagged beach, closest to Agadir first),
 * "3 days from Fes" (a three-day route starting in Fes), "mountains" (hiking cities).
 */
export function parseMapQuery(text: string, cities: City[]): MapAnswer {
  const q = normText(text).trim();
  if (!q) return EMPTY_ANSWER;

  const origin = citiesNamedIn(q, cities)[0];
  const intents = INTENTS.filter((i) => i.words.some((w) => q.split(/[^a-z]+/).includes(w)));
  const wanted = new Set(intents.flatMap((i) => i.tags));
  const dayMatch = DAYS_RE.exec(q);
  const days = dayMatch ? Math.min(Math.max(Number(dayMatch[1]), 1), 30) : 0;

  // "3 days from Fes": a route through the nearest destinations, starting at the named city.
  if (origin && days) {
    const stops = Math.max(1, Math.min(Math.ceil(days / 2), 5));
    const route = routeFrom(origin, cities, stops);
    return {
      cities: route,
      route,
      reason: `A ${days}-day route starting in ${origin.name}, through the closest destinations in our guide.`,
      source: 'guide',
    };
  }

  // "beaches near Agadir": matching cities, nearest to the named city first.
  if (wanted.size) {
    const matches = cities
      .filter((c) => c.tags?.some((tag) => wanted.has(tag)))
      .map((c) => ({
        c,
        score: (c.tags ?? []).filter((tag) => wanted.has(tag)).length,
        km: origin?.coordinates && c.coordinates
          ? getDistance(origin.coordinates.lat, origin.coordinates.lng, c.coordinates.lat, c.coordinates.lng)
          : 0,
      }))
      .filter((m) => !origin || m.km <= 300)
      .sort((a, b) => (origin ? a.km - b.km : b.score - a.score))
      .slice(0, 8)
      .map((m) => m.c);
    const label = intents.map((i) => i.label).join(', ');
    return {
      cities: matches,
      route: [],
      reason: origin
        ? `Our guide lists ${matches.length} ${label} destinations, closest to ${origin.name} first.`
        : `Our guide lists ${matches.length} destinations for ${label}.`,
      source: 'guide',
    };
  }

  if (origin) {
    return { cities: [origin], route: [], reason: `${origin.name} from our guide.`, source: 'guide' };
  }
  return EMPTY_ANSWER;
}

export interface MapFilters {
  mood?: MoodId | '';
  season?: Season | '';
  region?: string;
}

/** Cities matching every chosen filter. Empty filters match everything. */
export function filterCities(cities: City[], f: MapFilters): City[] {
  const mood = MOODS.find((m) => m.id === f.mood);
  return cities.filter((c) => {
    if (f.region && c.region !== f.region) return false;
    if (f.season && bestSeason(c) !== f.season) return false;
    if (mood && !c.tags?.some((tag) => mood.interests.includes(tag))) return false;
    return true;
  });
}

/** Regions present in the dataset, in alphabetical order. */
export function regionsOf(cities: City[]): string[] {
  return [...new Set(cities.map((c) => c.region).filter((r): r is string => Boolean(r)))].sort((a, b) => a.localeCompare(b));
}
