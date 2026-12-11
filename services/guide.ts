// Offline Morocco guide: deterministic answers built from the destination
// dataset. Used when the AI is unavailable (no key, offline, rate limited),
// so chat, itineraries and maps always return something accurate.
import { City, Expense, ItineraryItem, ItineraryResponse, Place } from '../types';
import { findCity, getCities } from './cityService';
import { cityNameVariants } from './cityNames';
import { getDistance, optimizeRoute } from './routeUtils';

const norm = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Cities named in the text (accent-insensitive). */
export function citiesIn(text: string): City[] {
  const t = norm(text);
  return getCities().filter((c) => norm(c.name).split(/\s*&\s*/).some((part) => t.includes(part)));
}

const TOPICS: { words: string[]; tags: string[]; text: string }[] = [
  { words: ['food', 'eat', 'tagine', 'couscous', 'restaurant', 'cuisine'], tags: ['Food', 'Culture'],
    text: 'Try tagine, Friday couscous, harira soup, pastilla and mint tea. Street food is best where locals queue; Jemaa el-Fnaa in Marrakech and the Fès medina are classic food walks.' },
  { words: ['souk', 'bazaar', 'shop', 'bargain', 'haggle'], tags: ['Shopping', 'Artisans'],
    text: 'Bargaining is expected in souks: ask the price, offer roughly half, and settle in between with a smile. Fixed-price artisan cooperatives are a good benchmark.' },
  { words: ['desert', 'sahara', 'dune', 'camel'], tags: ['Desert'],
    text: 'For the Sahara, Erg Chebbi near Merzouga has the highest dunes; Zagora is closer to Marrakech. Nights are cold from November to March, so bring warm layers.' },
  { words: ['beach', 'surf', 'kite', 'coast', 'sea'], tags: ['Beach', 'Surf', 'Kitesurf'],
    text: 'Surf around Taghazout and Essaouira, kitesurf in Dakhla or Essaouira, and swim in the Mediterranean at Al Hoceima or Saïdia in summer.' },
  { words: ['hike', 'trek', 'mountain', 'atlas', 'toubkal'], tags: ['Hiking', 'Mountains', 'Adventure'],
    text: 'Jebel Toubkal (4,167 m) is climbed from Imlil in two days, best from May to October. For easier walks try Chefchaouen, Akchour or the Todra and Dadès gorges.' },
  { words: ['weather', 'when', 'season', 'month', 'climate', 'hot'], tags: [],
    text: 'Spring (March to May) and autumn (September to November) are best almost everywhere. Summer is very hot inland but pleasant on the Atlantic coast; winter brings snow to the Atlas.' },
  { words: ['train', 'transport', 'bus', 'taxi', 'drive', 'get around'], tags: [],
    text: 'Al Boraq high-speed trains link Tangier, Rabat and Casablanca; ONCF trains reach Marrakech and Fès. CTM and Supratours buses cover the rest. Agree taxi fares or insist on the meter.' },
  { words: ['riad', 'hotel', 'stay', 'sleep'], tags: [],
    text: 'Riads are traditional houses built around a courtyard, ideal inside the medinas of Marrakech, Fès and Essaouira. Book a riad close to a gate if you have heavy luggage.' },
];

function describe(c: City): string {
  const landmarks = (c.places ?? []).filter((p) => p.category === 'Landmark').map((p) => p.name);
  return [
    `**${c.name}**${c.region ? ` (${c.region})` : ''}: ${c.description ?? ''}`,
    c.highlights.length ? `Highlights: ${c.highlights.join(', ')}.` : '',
    landmarks.length ? `On the map: ${landmarks.join(', ')}.` : '',
    c.unesco ? 'Its historic site is UNESCO-listed.' : '',
  ].filter(Boolean).join('\n');
}

export function guideChat(question: string): string {
  const named = citiesIn(question);
  if (named.length) return named.slice(0, 3).map(describe).join('\n\n');

  const q = norm(question);
  const topic = TOPICS.find((t) => t.words.some((w) => q.includes(w)));
  if (topic) {
    const picks = getCities().filter((c) => c.tags?.some((tag) => topic.tags.includes(tag))).slice(0, 4);
    return picks.length ? `${topic.text}\n\nGood places for this: ${picks.map((c) => c.name).join(', ')}.` : topic.text;
  }
  const regions = new Set(getCities().map((c) => c.region).filter(Boolean)).size;
  return `Marhaba! I know ${getCities().length} destinations across ${regions} regions of Morocco. Ask me about a city (for example "What to see in Fès?"), food, souks, the desert, beaches, hiking, the best season or getting around.`;
}

export function guideCityInsights(city: City): string {
  return describe(city);
}

export function guidePlaces(city: City): Place[] {
  return city.places ?? [];
}

export function guideCityDetails(city: City): Partial<City> {
  return { description: city.description, highlights: city.highlights, tags: city.tags, budget: city.budget };
}

export function guideSearch(query: string): City[] {
  const q = norm(query.trim());
  if (!q) return [];
  return getCities().filter((c) =>
    [...cityNameVariants(c.name), c.description ?? '', c.region ?? '', c.category ?? '', ...(c.tags ?? []), ...c.highlights]
      .some((field) => norm(field).includes(q)),
  );
}

const STYLE_TAGS: Record<string, string[]> = {
  adventure: ['Adventure', 'Hiking', 'Desert', 'Surf'], relaxation: ['Beach', 'Relaxation', 'Nature'],
  culture: ['Culture', 'History', 'Artisans'], history: ['History', 'Archaeology', 'Architecture'],
  art: ['Art', 'Artisans', 'Architecture'], coastal: ['Beach', 'Surf', 'Kitesurf'],
  culinary: ['Food', 'Culture', 'Shopping'], business: ['Culture', 'Shopping'],
};

export interface ItineraryParams {
  duration: number; interests: string[]; budget: string; season: string;
  roadmapCities: string[]; style: string; isBusinessTrip: boolean; businessHours: number;
  /** UI language; the AI writes the plan in it (the offline guide stays in English). */
  language?: 'en' | 'fr' | 'ar';
}

export function guideItinerary(p: ItineraryParams): ItineraryResponse {
  const chosen = p.roadmapCities.map((n) => findCity(n)).filter((c): c is City => Boolean(c));
  if (!chosen.length) {
    const wanted = new Set([...(STYLE_TAGS[p.style] ?? []), ...p.interests]);
    // Matching tags first; UNESCO sites and well-documented destinations break ties.
    const score = (c: City) =>
      (c.tags ?? []).filter((t) => wanted.has(t)).length + (c.unesco ? 0.5 : 0) + Math.min(c.places?.length ?? 0, 4) * 0.2;
    const stops = Math.max(1, Math.min(getCities().length, Math.ceil(p.duration / 2)));
    // Start at the best match, then add stops that fit the style and stay within reasonable driving
    // distance of the trip so far (1 point of score ≈ 250 km).
    const pool = getCities().filter((c) => c.coordinates);
    chosen.push(pool.reduce((a, b) => (score(b) > score(a) ? b : a)));
    while (chosen.length < stops) {
      const near = (c: City) => Math.min(...chosen.map((s) => getDistance(s.coordinates!.lat, s.coordinates!.lng, c.coordinates!.lat, c.coordinates!.lng)));
      const next = pool.filter((c) => !chosen.includes(c)).reduce<City | null>(
        (best, c) => (!best || score(c) - near(c) / 250 > score(best) - near(best) / 250 ? c : best), null);
      if (!next) break;
      chosen.push(next);
    }
  }
  // The traveller's own order keeps its first stop; a suggested route may start anywhere.
  const route = optimizeRoute(chosen, { fixedStart: p.roadmapCities.length > 0 });
  // Spread the days evenly: every stop gets the same base, the first stops take the remainder.
  const base = Math.floor(p.duration / route.length);
  const extra = p.duration % route.length;
  const nights = route.map((_, i) => base + (i < extra ? 1 : 0));
  // MSJ-205: a business day holds about one thing for every 2 hours the traveller has (1 to 4); a leisure day holds 4.
  const perDay = p.isBusinessTrip ? Math.min(4, Math.max(1, Math.round((p.businessHours || 4) / 2))) : 4;
  const pool = getCities().filter((c) => c.coordinates);

  const days: ItineraryItem[] = [];
  route.forEach((city, i) => {
    const landmarks = (city.places ?? []).filter((pl) => pl.category === 'Landmark');
    const others = (city.places ?? []).filter((pl) => pl.category !== 'Landmark').map((pl) => pl.name);
    const things = [...new Set([...city.highlights, ...landmarks.map((l) => l.name), ...others])];
    // Closest destinations not already on the route, for extra days once the city is covered.
    const trips = pool
      .filter((c) => !route.includes(c))
      .map((c) => ({ c, km: getDistance(city.coordinates!.lat, city.coordinates!.lng, c.coordinates!.lat, c.coordinates!.lng) }))
      .filter((t) => t.km <= 150)
      .sort((x, y) => x.km - y.km);
    for (let k = 0; k < nights[i]; k++) {
      const slice = things.slice(k * perDay, (k + 1) * perDay);
      const trip = slice.length === 0 ? trips[(k - Math.ceil(things.length / perDay)) % Math.max(trips.length, 1)] : undefined;
      const activities = slice.length
        ? slice
        : trip
          ? [`Day trip to ${trip.c.name} (${Math.round(trip.km)} km)`, ...trip.c.highlights.slice(0, perDay - 1)]
          : ['Free day: wander the medina, a hammam, or a cooking class'];
      const monument = landmarks[k] ?? (k === 0 ? landmarks[0] : undefined);
      days.push({
        day: days.length + 1,
        location: city.name,
        coordinates: city.coordinates,
        activities,
        tips: k === 0 ? city.description ?? '' : trip ? trip.c.description ?? '' : '',
        commuteTime: k === 0 && days.length > 0 ? 'Travel day: check ONCF trains or CTM buses' : trip ? 'Day trip by grand taxi or with a driver' : 'Within the city',
        monument: monument ? { name: monument.name, description: monument.description } : undefined,
      });
    }
  });
  return {
    title: `${p.duration} days in Morocco: ${route.map((c) => c.name).join(', ')}`,
    summary: `A ${p.style} route through ${route.length} destination${route.length > 1 ? 's' : ''}, ordered to keep driving short. Built from our Morocco guide.`,
    itinerary: days,
    culturalAdvice: [
      'Dress modestly in medinas and religious sites; cover shoulders and knees.',
      'Greet with "Salam alaikum"; use your right hand to eat and to pass things.',
      'Ask before photographing people, and agree taxi fares before you set off.',
      'Most mosques are closed to non-Muslims; the Hassan II Mosque in Casablanca offers tours.',
    ],
  };
}

export interface SpendingAnalysis {
  summary: string;
  byCategory: Record<string, number>;
  violations: string[];
  suggestions: string[];
  vatEstimate: number;
}

export function guideSpending(expenses: Expense[]): SpendingAnalysis {
  const byCategory: Record<string, number> = {};
  for (const e of expenses) byCategory[e.category] = (byCategory[e.category] ?? 0) + e.amount;
  const total = expenses.reduce((s, e) => s + e.amount, 0);
  const flagged = expenses.filter((e) => !e.isCompliant);
  return {
    summary: `${expenses.length} expenses totalling ${total.toFixed(2)} MAD.`,
    byCategory,
    violations: flagged.map((e) => `${e.merchant} (${e.amount} ${e.currency}) is outside policy`),
    suggestions: ['Keep every receipt: Moroccan VAT (TVA, usually 20%, 10% for hotels) can often be recovered for business travel.'],
    vatEstimate: Math.round(expenses.reduce((s, e) => s + (e.taxAmount || 0), 0) * 100) / 100,
  };
}
