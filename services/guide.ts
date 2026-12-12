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

/** Who is travelling. Changes pace, day-trip range and what fits a day. */
export type Travellers = 'solo' | 'couple' | 'family' | 'friends';
/** Why they travel, besides a holiday: visiting family (Moroccans living abroad) or a spiritual trip (ziyara). */
export type TripPurpose = 'holiday' | 'family_visit' | 'spiritual';

export interface ItineraryParams {
  duration: number; interests: string[]; budget: string; season: string;
  roadmapCities: string[]; style: string; isBusinessTrip: boolean; businessHours: number;
  /** UI language; the AI writes the plan in it (the offline guide stays in English). */
  language?: 'en' | 'fr' | 'ar';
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
const article = (w: string) => (/^[aeiou]/i.test(w) ? 'An' : 'A');

/** Things that do not suit the traveller or the season (a summit in winter, nightlife with children…). */
function unsuitable(text: string, p: ItineraryParams): boolean {
  if (p.season === 'winter' && /ascent|summit/i.test(text)) return true;
  if ((p.travellers === 'family' || p.purpose === 'spiritual') && /nightlife|\bbar\b|rick's|casino/i.test(text)) return true;
  if (p.travellers === 'family' && /ascent|summit/i.test(text)) return true;
  return false;
}

// Slower days for a long stay once a city and its day trips are covered; never the same twice in a row.
const SLOW_DAYS: Record<string, string[]> = {
  adventure: ['Sunrise walk in the hills with a local guide', 'Bike or quad ride on the outskirts (book with a licensed operator)', 'Rest day: hammam and a long lunch'],
  relaxation: ['Slow morning, hammam and a rooftop lunch', 'Garden or beach afternoon at your own pace', 'Cooking class with a local family'],
  coastal: ['Beach morning and fresh fish at the port', 'Surf or bodyboard lesson for beginners', 'Sunset walk on the corniche'],
  culinary: ['Market visit and cooking class', 'Street-food walk where locals queue', 'Mint tea and pastry tasting in the medina'],
  family: ['Easy morning: park, gardens or the beach', 'Cooking class for all ages', 'Afternoon rest and an evening stroll'],
  family_visit: ['Time with family: no plans', 'Family lunch, then the souk for gifts', 'Free day with relatives'],
  spiritual: ['Friday prayer and a quiet afternoon', 'Visit to a local zaouia (open to Muslims)', 'Rest and reading in a riad courtyard'],
  default: ['Artisan workshop visit (pottery, leather or weaving)', 'Hammam and a slow morning in the medina', 'Cooking class with a local family'],
};

export function guideItinerary(p: ItineraryParams): ItineraryResponse {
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
  const slow = SLOW_DAYS[p.purpose === 'family_visit' ? 'family_visit' : p.purpose === 'spiritual' ? 'spiritual' : family ? 'family' : p.style] ?? SLOW_DAYS.default;
  let slowUsed = 0;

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
      .filter((c) => !route.includes(c))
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
      const room = travelDay ? (leg > FLIGHT_KM ? 1 : Math.max(1, perDay - (leg > 250 ? 2 : 1))) : perDay;
      let activities: string[];
      let tips = k === 0 ? city.description ?? '' : '';
      let commuteTime = 'Within the city';
      const slice = things.slice(cursor, cursor + room);
      cursor += slice.length;
      if (slice.length) {
        activities = slice;
      } else if (trips.length) {
        const trip = trips.shift()!;
        activities = [`Day trip to ${trip.c.name} (${Math.round(trip.km)} km)`, ...trip.c.highlights.slice(0, Math.max(0, room - 1))];
        tips = trip.c.description ?? '';
        commuteTime = 'Day trip by grand taxi or with a driver';
      } else {
        activities = [slow[slowUsed % slow.length]];
        slowUsed++;
      }
      if (travelDay && prev) {
        commuteTime = leg > FLIGHT_KM
          ? `Long transfer from ${prev.name} (about ${leg} km by road): a domestic flight is usually quicker`
          : RAIL.has(prev.name) && RAIL.has(city.name)
            ? `From ${prev.name} by ONCF train (about ${leg} km)`
            : `From ${prev.name}, about ${leg} km by road: CTM or Supratours bus, grand taxi or a driver`;
      }
      // Season and profile notes on the first day in a place.
      if (k === 0) {
        if (hot(city, p.season)) tips = `${tips} Very hot in summer: visit early morning and late afternoon, rest at midday.`.trim();
        if (snowy(city, p.season)) tips = `${tips} Snow and frost in winter: summits need crampons and a licensed mountain guide.`.trim();
        if (p.season === 'winter' && MED_BEACH.has(city.name)) tips = `${tips} The Mediterranean is cold in winter: walks and seafood rather than swimming.`.trim();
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

  const who = p.travellers === 'family' ? ' for a family' : p.travellers === 'solo' ? ' for a solo traveller' : p.travellers === 'couple' ? ' for two' : p.travellers === 'friends' ? ' for friends' : '';
  const why = p.purpose === 'family_visit' ? ', with free days for family visits' : p.purpose === 'spiritual' ? ', with places of devotion and pilgrimage' : '';
  const warnings: string[] = [];
  if (leftOut.length) warnings.push(`${p.duration} day${p.duration > 1 ? 's are' : ' is'} not enough for every stop: ${leftOut.join(', ')} left out. Add days to include ${leftOut.length > 1 ? 'them' : 'it'}.`);
  if (longestLeg > FLIGHT_KM) warnings.push(`One leg is about ${longestLeg} km by road: book a domestic flight or add a day.`);
  else if (route.length > 1 && totalRoad / p.duration > 250) warnings.push(`About ${totalRoad} km by road in ${p.duration} days: a lot of driving; consider fewer stops.`);

  const advice = [
    'Dress modestly in medinas and religious sites; cover shoulders and knees.',
    'Greet with "Salam alaikum"; use your right hand to eat and to pass things.',
    'Ask before photographing people, and agree taxi fares before you set off.',
    'Most mosques are closed to non-Muslims; the Hassan II Mosque in Casablanca offers tours.',
  ];
  if (family) advice.push('With children: keep road legs short, plan a midday rest, and ask riads about family rooms and stairs.');
  if (p.travellers === 'solo') advice.push('Travelling solo: share your route with someone at home and use licensed guides in big medinas.');
  if (p.purpose === 'family_visit') advice.push('Summer and holidays are the busiest times at ports, borders and airports: book ferries and flights early.');
  if (p.purpose === 'spiritual') advice.push('Check prayer times each day; Friday midday prayer is the busiest moment at mosques and shrines.');
  if (p.budget === 'backpacker') advice.push('On a tight budget: medina riads and hostels, set menus at local cafés, and CTM buses between cities.');
  if (p.season === 'summer') advice.push('In summer, carry water and plan inland visits early in the day.');
  if (p.season === 'winter') advice.push('In winter, pack warm layers: nights are cold in the mountains and the desert.');

  return {
    title: `${p.duration} days in Morocco: ${route.map((c) => c.name).join(', ')}`,
    summary: [
      `${article(p.style)} ${p.style} route${who} through ${route.length} destination${route.length > 1 ? 's' : ''}${why}, ordered to keep driving short. Built from our Morocco guide.`,
      ...warnings,
    ].join(' '),
    itinerary: days,
    culturalAdvice: advice,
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
