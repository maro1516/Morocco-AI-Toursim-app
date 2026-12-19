// Offline Morocco guide: deterministic answers built from the destination
// dataset. Used when the AI is unavailable (no key, offline, rate limited),
// so chat, itineraries and maps always return something accurate.
import { City, Expense, ItineraryItem, ItineraryResponse, Place, type TravelParty, type TripReason } from '../types';
import { findCity, getCities } from './cityService';
import { cityNameVariants } from './cityNames';
import { getDistance, optimizeRoute } from './routeUtils';
import type { Lang } from './i18n';
import { pt, type PlannerKey } from './plannerText';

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

/** Who is travelling. Changes pace, day-trip range and what fits a day. Values: types.ts TRAVEL_PARTIES. */
export type Travellers = TravelParty;
/** Why they travel, besides a holiday: visiting family (Moroccans living abroad) or a spiritual trip (ziyara). Values: types.ts TRIP_REASONS. */
export type TripPurpose = TripReason;

export interface ItineraryParams {
  duration: number; interests: string[]; budget: string; season: string;
  roadmapCities: string[]; style: string; isBusinessTrip: boolean; businessHours: number;
  /** UI language: the AI and the offline guide write the plan in it (place names and descriptions stay as in the data). */
  language?: Lang;
  travellers?: Travellers;
  purpose?: TripPurpose;
}

// Places of devotion and pilgrimage (moussems, zaouias, mausoleums) the guide favours on a spiritual trip.
const SPIRITUAL = new Set(['Volubilis & Moulay Idriss', 'Fès', 'Meknès', 'Marrakech', 'Rabat', 'Casablanca', 'Zagora']);
// Very hot in July and August (≥ 37 °C highs) where the dataset has no climate figures.
const HOT_SUMMER = new Set(['Merzouga', 'Zagora', 'Errachidia', 'Ouarzazate', 'Tinghir & Todra Gorge', 'Dadès Valley', 'Aït Ben Haddou', 'Guelmim', 'Taroudant']);
// Snow and frost from December to March.
const SNOW_WINTER = new Set(['Imlil & Toubkal', 'Ifrane', 'Azrou', 'Midelt']);
// Mediterranean beaches: the swimming season is June to September.
const MED_BEACH = new Set(['Al Hoceima', 'Saïdia', 'Nador']);
// ONCF rail network (Al Boraq and classic lines).
const RAIL = new Set(['Tangier', 'Asilah', 'Kénitra', 'Rabat', 'Casablanca', 'El Jadida', 'Safi', 'Marrakech', 'Meknès', 'Fès', 'Oujda', 'Nador']);
/** Road distance is about 1.3 × the straight line in Morocco; above this a flight is usually quicker. */
const ROAD_FACTOR = 1.3;
const FLIGHT_KM = 600;

const hot = (c: City, season: string) =>
  season === 'summer' && ((c.climate?.summer?.high ?? 0) >= 37 || HOT_SUMMER.has(c.name));
const snowy = (c: City, season: string) => season === 'winter' && SNOW_WINTER.has(c.name);
const km = (a: City, b: City) => getDistance(a.coordinates!.lat, a.coordinates!.lng, b.coordinates!.lat, b.coordinates!.lng);
const roadKm = (a: City, b: City) => Math.round((km(a, b) * ROAD_FACTOR) / 10) * 10;

/** Things that do not suit the traveller or the season (a summit in winter, nightlife with children…). */
function unsuitable(text: string, p: ItineraryParams): boolean {
  if (p.season === 'winter' && /ascent|summit/i.test(text)) return true;
  if ((p.travellers === 'family' || p.purpose === 'spiritual') && /nightlife|\bbar\b|rick's|casino/i.test(text)) return true;
  if (p.travellers === 'family' && /ascent|summit/i.test(text)) return true;
  return false;
}

// Slower days for a long stay once a city and its day trips are covered (three per kind, used in turn; text in
// services/plannerText.ts under slow.<kind>.<n>).
const SLOW_KINDS = new Set(['adventure', 'relaxation', 'coastal', 'culinary', 'family', 'family_visit', 'spiritual']);
// A small town off the main circuits: not a UNESCO site and at most one documented place in the guide.
const lesserKnown = (c: City) => !c.unesco && (c.places?.length ?? 0) <= 1 && c.highlights.length > 0;

export function guideItinerary(p: ItineraryParams): ItineraryResponse {
  const lang: Lang = p.language ?? 'en';
  const tx = (key: PlannerKey, vars?: Record<string, string | number>) => pt(key, vars, lang);
  const family = p.travellers === 'family';
  const pool = getCities().filter((c) => c.coordinates);
  const chosen = p.roadmapCities.map((n) => findCity(n)).filter((c): c is City => Boolean(c));
  const wanted = new Set([...(STYLE_TAGS[p.style] ?? []), ...p.interests]);
  // Matching tags first; UNESCO sites and well-documented destinations break ties. The traveller's profile,
  // budget and season then move a destination up or down (a Sahara camp in August, a summit in January…).
  const score = (c: City) => {
    const tags = c.tags ?? [];
    let s = tags.filter((t) => wanted.has(t)).length + (c.unesco ? 0.5 : 0) + Math.min(c.places?.length ?? 0, 4) * 0.2;
    const asked = (t: string) => p.interests.includes(t);
    if (hot(c, p.season) && !tags.some(asked)) s -= 1.5;
    if (snowy(c, p.season) && !tags.some(asked)) s -= 1.5;
    if (p.season === 'winter' && MED_BEACH.has(c.name) && !p.roadmapCities.length) s -= 1;
    if (family) s += tags.filter((t) => ['Beach', 'Nature', 'Wildlife', 'Gardens'].includes(t)).length * 0.5 - (tags.includes('Nightlife') ? 1 : 0);
    if (p.travellers === 'friends') s += tags.filter((t) => ['Nightlife', 'Surf', 'Adventure'].includes(t)).length * 0.3;
    if (p.purpose === 'spiritual') s += SPIRITUAL.has(c.name) ? 2 : 0;
    if (p.budget === 'luxury') s += ((c.places ?? []).some((pl) => pl.category === 'Hotel' || pl.category === 'Camp') ? 1.5 : 0) + (c.budget === '$$$' ? 0.5 : 0);
    if (p.budget === 'backpacker') s += c.budget === '$' ? 0.5 : c.budget === '$$$' ? -0.5 : 0;
    return s;
  };
  // Families and visits to relatives move less; everyone else about one stop every two days.
  const daysPerStop = family || p.purpose === 'family_visit' ? 3 : 2;
  const kmPerPoint = family ? 150 : 250; // 1 point of score ≈ this many km of extra driving
  let leftOut: string[] = [];
  if (!chosen.length) {
    const stops = Math.max(1, Math.min(pool.length, Math.ceil(p.duration / daysPerStop)));
    const near = (c: City) => (chosen.length ? Math.min(...chosen.map((s) => km(s, c))) : 0);
    const pick = (cands: City[]) => cands.filter((c) => !chosen.includes(c))
      .reduce<City | null>((best, c) => (!best || score(c) - near(c) / kmPerPoint > score(best) - near(best) / kmPerPoint ? c : best), null);
    // Start at the best match. Then each interest the traveller picked gets a stop when the days allow and one is
    // within reach (a "Desert" trip reaches the desert); the best remaining matches fill the route.
    chosen.push(pool.reduce((a, b) => (score(b) > score(a) ? b : a)));
    for (const interest of p.interests) {
      if (chosen.length >= stops) break;
      if (chosen.some((c) => c.tags?.includes(interest))) continue;
      const next = pick(pool.filter((c) => c.tags?.includes(interest)));
      if (next && near(next) <= 450) chosen.push(next);
    }
    while (chosen.length < stops) {
      const next = pick(pool);
      if (!next) break;
      chosen.push(next);
    }
  }
  // The traveller's own order keeps its first stop; a suggested route may start anywhere.
  let route = optimizeRoute(chosen, { fixedStart: p.roadmapCities.length > 0 });
  if (route.length > p.duration) {
    leftOut = route.slice(p.duration).map((c) => c.name);
    route = route.slice(0, p.duration);
  }
  // Spread the days evenly: every stop gets the same base, the first stops take the remainder.
  const base = Math.floor(p.duration / route.length);
  const extra = p.duration % route.length;
  const nights = route.map((_, i) => base + (i < extra ? 1 : 0));
  // MSJ-205: a business day holds about one thing for every 2 hours the traveller has (1 to 4); a leisure day holds 4,
  // 3 with children.
  const perDay = p.isBusinessTrip ? Math.min(4, Math.max(1, Math.round((p.businessHours || 4) / 2))) : family ? 3 : 4;
  const tripKm = p.isBusinessTrip ? 60 : family ? 90 : 150;
  const slowKind = p.purpose === 'family_visit' ? 'family_visit' : p.purpose === 'spiritual' ? 'spiritual' : family ? 'family' : p.style;
  const slow = [0, 1, 2].map((n) => tx(`slow.${SLOW_KINDS.has(slowKind) ? slowKind : 'default'}.${n}` as PlannerKey));
  let slowUsed = 0;
  // MSJ-490: towns used as a day trip or a lesser-known stop, so none comes back twice in one plan.
  const used = new Set<string>();
  const gemKm = family ? 70 : 80; // straight-line km: about an hour by road, so it fits beside the day's other sights

  const days: ItineraryItem[] = [];
  let totalRoad = 0;
  let longestLeg = 0;
  route.forEach((city, i) => {
    const places = city.places ?? [];
    const priced = (pl: Place) => (Number(pl.price) || 0) > 50;
    const landmarks = places.filter((pl) => pl.category === 'Landmark');
    // Activities only: stays and restaurants go to their own cards, never into the list of things to do.
    let paid = places.filter((pl) => pl.category === 'Activity');
    if (p.budget === 'backpacker') paid = paid.filter((pl) => !priced(pl));
    if (p.budget === 'luxury') paid = [...paid.filter(priced), ...paid.filter((pl) => !priced(pl))];
    const things = [...new Set([...city.highlights, ...landmarks.map((l) => l.name), ...paid.map((a) => a.name)])]
      .filter((t) => !unsuitable(t, p));
    // A stay only where the budget fits it (the dataset's stays are high-end), never with a price.
    const stay = p.budget === 'luxury' || (p.budget !== 'backpacker' && places.some((pl) => pl.category === 'Camp'))
      ? places.find((pl) => pl.category === 'Hotel' || pl.category === 'Camp')
      : undefined;
    const eat = p.purpose === 'spiritual' ? undefined : places.find((pl) => pl.category === 'Restaurant' && !unsuitable(pl.name, p) && (p.budget !== 'backpacker' || !priced(pl)));
    // Closest destinations not already on the route, for extra days once the city is covered; each one at most once.
    const trips = pool
      .filter((c) => !route.includes(c) && !used.has(c.name))
      .map((c) => ({ c, km: km(city, c) }))
      .filter((t) => t.km <= tripKm && !(hot(t.c, p.season) || snowy(t.c, p.season)))
      .sort((x, y) => x.km - y.km);
    const prev = i > 0 ? route[i - 1] : undefined;
    const leg = prev ? roadKm(prev, city) : 0;
    totalRoad += leg;
    longestLeg = Math.max(longestLeg, leg);
    let cursor = 0;
    for (let k = 0; k < nights[i]; k++) {
      const travelDay = k === 0 && Boolean(prev);
      // A long transfer leaves room for less: one thing less, two after more than 250 km, one only after a flight.
      let room = travelDay ? (leg > FLIGHT_KM ? 1 : Math.max(1, perDay - (leg > 250 ? 2 : 1))) : perDay;
      // MSJ-490: every second day of a leisure trip, one stop off the main circuits: a small nearby town from the
      // guide (never invented), in place of one of the day's best-known sights. Not on a flight day.
      const gemCity = !p.isBusinessTrip && (days.length + 1) % 2 === 0 && !(travelDay && leg > FLIGHT_KM)
        ? pool
          .filter((c) => !route.includes(c) && !used.has(c.name) && lesserKnown(c) && !(hot(c, p.season) || snowy(c, p.season)))
          .map((c) => ({ c, km: km(city, c) }))
          .filter((g) => g.km <= gemKm)
          .sort((x, y) => x.km - y.km)[0]
        : undefined;
      if (gemCity && room > 1) room--;
      let activities: string[];
      let tips = k === 0 ? city.description ?? '' : '';
      let commuteTime = tx('g.withinCity');
      const slice = things.slice(cursor, cursor + room);
      cursor += slice.length;
      let tripDay = false;
      while (trips.length && used.has(trips[0].c.name)) trips.shift();
      if (slice.length) {
        activities = slice;
      } else if (trips.length) {
        const trip = trips.shift()!;
        used.add(trip.c.name);
        tripDay = true;
        activities = [tx('g.dayTrip', { name: trip.c.name, km: Math.round(trip.km) }), ...trip.c.highlights.slice(0, Math.max(0, room - 1))];
        tips = trip.c.description ?? '';
        commuteTime = tx('g.dayTripBy');
      } else {
        activities = [slow[slowUsed % slow.length]];
        slowUsed++;
      }
      if (gemCity && !tripDay && !used.has(gemCity.c.name)) {
        used.add(gemCity.c.name);
        activities = [...activities, tx('g.gem', { name: gemCity.c.name, km: Math.round(gemCity.km), highlight: gemCity.c.highlights[0] })];
      }
      if (travelDay && prev) {
        commuteTime = leg > FLIGHT_KM
          ? tx('g.flight', { from: prev.name, km: leg })
          : RAIL.has(prev.name) && RAIL.has(city.name)
            ? tx('g.train', { from: prev.name, km: leg })
            : tx('g.road', { from: prev.name, km: leg });
      }
      // Season and profile notes on the first day in a place.
      if (k === 0) {
        if (hot(city, p.season)) tips = `${tips} ${tx('g.hot')}`.trim();
        if (snowy(city, p.season)) tips = `${tips} ${tx('g.snow')}`.trim();
        if (p.season === 'winter' && MED_BEACH.has(city.name)) tips = `${tips} ${tx('g.medCold')}`.trim();
      }
      const monument = landmarks[k] ?? (k === 0 ? landmarks[0] : undefined);
      days.push({
        day: days.length + 1,
        location: city.name,
        coordinates: city.coordinates,
        activities,
        tips,
        commuteTime,
        monument: monument ? { name: monument.name, description: monument.description } : undefined,
        hotel: k === 0 && stay ? { name: stay.name, description: stay.description, price: '' } : undefined,
        bar: k === 0 && eat ? { name: eat.name, description: eat.description } : undefined,
      });
    }
  });

  const who = p.travellers && p.travellers in WHO ? tx(WHO[p.travellers]) : '';
  const why = p.purpose === 'family_visit' ? tx('g.why.family_visit') : p.purpose === 'spiritual' ? tx('g.why.spiritual') : '';
  const warnings: string[] = [];
  if (leftOut.length) warnings.push(tx(leftOut.length > 1 ? 'w.leftOut.many' : 'w.leftOut.one', { days: p.duration, names: leftOut.join(', ') }));
  if (longestLeg > FLIGHT_KM) warnings.push(tx('w.longLeg', { km: longestLeg }));
  else if (route.length > 1 && totalRoad / p.duration > 250) warnings.push(tx('w.driving', { km: totalRoad, days: p.duration }));

  const advice: PlannerKey[] = ['a.dress', 'a.greet', 'a.photo', 'a.mosque'];
  if (family) advice.push('a.family');
  if (p.travellers === 'solo') advice.push('a.solo');
  if (p.purpose === 'family_visit') advice.push('a.familyVisit');
  if (p.purpose === 'spiritual') advice.push('a.spiritual');
  if (p.budget === 'backpacker') advice.push('a.backpacker');
  if (p.season === 'summer') advice.push('a.summer');
  if (p.season === 'winter') advice.push('a.winter');

  const routeKey = (ROUTE_STYLES.has(p.style) ? `g.route.${p.style}` : 'g.route.culture') as PlannerKey;
  return {
    title: tx('g.title', { n: p.duration, route: route.map((c) => c.name).join(', ') }),
    summary: [
      tx(route.length > 1 ? 'g.summary.many' : 'g.summary.one', { route: tx(routeKey), who, why, n: route.length }),
      ...warnings,
    ].join(' '),
    itinerary: days,
    culturalAdvice: advice.map((k) => tx(k)),
  };
}

const WHO: Record<Travellers, PlannerKey> = { family: 'g.who.family', solo: 'g.who.solo', couple: 'g.who.couple', friends: 'g.who.friends' };
const ROUTE_STYLES = new Set(['adventure', 'relaxation', 'culture', 'business', 'history', 'art', 'coastal', 'culinary']);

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
