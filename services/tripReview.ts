// MSJ-515: smart review of a saved trip, with add-ons from the catalogue, the Bazaar and car-with-driver offers.
// Pure functions, no fetch and no AI: the review is computed from the saved itinerary, the bundled cities, the catalogue
// (services/catalog.ts + published chauffeur offers), the Bazaar stalls from the database and the trip draft.
// Project rules: nothing invented (distances are straight-line and labelled as such), no price unless a partner confirmed it.
import type { City, SavedItinerary, Stall } from '../types';
import type { CatalogCategory, CatalogItem } from './catalog';
import type { TripItem } from './tripDraft';
import { cityForStage } from '../components/molecules/StagePlaces';
import { km } from './geo';
import { slugify } from './slug';

/** A transfer day longer than this (straight-line km) is flagged, and a car with driver is suggested for it. */
export const LONG_LEG_KM = 250;
/** At most this many add-ons, and at most PER_CATEGORY of one kind, so the list stays short and varied. */
export const MAX_ADDONS = 6;
export const PER_CATEGORY = 2;

export type TripPace = 'relaxed' | 'balanced' | 'packed';

export interface TripStop {
  city: City;
  /** Number of itinerary days spent in the city (consecutive days in the same city count as one stop). */
  days: number;
  firstDay: number;
}

export interface LongLeg { day: number; from: string; to: string; km: number }

export type AddOnReason = 'style' | 'noStay' | 'longLeg' | 'bazaar' | 'city';

export type AddOn =
  | { kind: 'catalog'; item: CatalogItem; reason: AddOnReason }
  | { kind: 'stall'; stall: Stall; city: string; reason: 'bazaar' };

export interface TripReview {
  totalDays: number;
  stops: TripStop[];
  /** Distinct cities, in trip order. */
  cities: City[];
  moves: number;
  pace: TripPace;
  longLegs: LongLeg[];
  /** Day numbers with no activity listed. */
  emptyDays: number[];
  /** Cities of the trip with no riad saved in the trip draft. */
  missingStays: string[];
  /** The trip draft has no start date. */
  noDates: boolean;
  addOns: AddOn[];
  /** True when the Bazaar has no stall in the trip's cities: the UI then offers a plain link to the Bazaar. */
  showBazaarLink: boolean;
}

export interface ReviewInput {
  trip: SavedItinerary;
  cities: City[];
  catalog: CatalogItem[];
  /** Live stalls from the database (never the bundled samples). */
  stalls: Stall[];
  draftItems: TripItem[];
  draftStartDate?: string;
  /** Items never suggested. Defaults to the draft's items; the UI passes the ones saved before it opened, so an
   *  add-on saved from the review stays on screen as "Saved" instead of disappearing. */
  excludeIds?: ReadonlySet<string>;
}

/** Catalogue kinds that suit each trip style, best first. Riads and cars with a driver are added by the checks. */
const STYLE_CATEGORIES: Record<SavedItinerary['style'], CatalogCategory[]> = {
  adventure: ['treks', 'activities', 'food'],
  relaxation: ['riads', 'food', 'activities'],
  culture: ['events', 'activities', 'food'],
  business: ['food', 'events'],
  history: ['events', 'activities', 'food'],
  art: ['events', 'activities', 'food'],
  coastal: ['activities', 'food', 'riads'],
  culinary: ['food', 'events', 'activities'],
};

/** Consecutive days in the same city, in trip order. Days whose place is not one of our cities are skipped. */
export function tripStops(trip: SavedItinerary, cities: City[]): TripStop[] {
  const stops: TripStop[] = [];
  for (const day of trip.itinerary) {
    const city = cityForStage(day.location, cities);
    if (!city) continue;
    const last = stops[stops.length - 1];
    if (last && last.city.id === city.id) last.days += 1;
    else stops.push({ city, days: 1, firstDay: day.day });
  }
  return stops;
}

/** Days per city: 3 or more is relaxed, under 2 is packed. */
export function tripPace(totalDays: number, cityCount: number): TripPace {
  if (!cityCount) return 'balanced';
  const perCity = totalDays / cityCount;
  return perCity >= 3 ? 'relaxed' : perCity < 2 ? 'packed' : 'balanced';
}

/** City changes longer than LONG_LEG_KM in a straight line, with the day of arrival. */
export function longLegs(stops: TripStop[]): LongLeg[] {
  const out: LongLeg[] = [];
  for (let i = 1; i < stops.length; i++) {
    const a = stops[i - 1].city, b = stops[i].city;
    if (!a.coordinates || !b.coordinates) continue;
    const d = km(a.coordinates, b.coordinates);
    if (d >= LONG_LEG_KM) out.push({ day: stops[i].firstDay, from: a.name, to: b.name, km: d });
  }
  return out;
}

const sameCity = (item: { city?: string }, city: City) =>
  !!item.city && (slugify(item.city) === slugify(city.name) || slugify(item.city) === (city.slug ?? city.id));

export function reviewTrip(input: ReviewInput): TripReview {
  const { trip, cities, catalog, stalls, draftItems } = input;
  const stops = tripStops(trip, cities);
  const tripCities = stops.reduce<City[]>((acc, s) => (acc.some((c) => c.id === s.city.id) ? acc : [...acc, s.city]), []);
  const totalDays = trip.itinerary.length;
  const legs = longLegs(stops);
  const saved = input.excludeIds ?? new Set(draftItems.map((i) => i.id));
  const stayGaps = (items: TripItem[]) =>
    tripCities.filter((c) => !items.some((i) => i.type === 'riad' && sameCity(i, c))).map((c) => c.name);
  const missingStays = stayGaps(draftItems);
  // Ranking uses the draft as it was when the review opened, so the list does not reshuffle while the traveller saves.
  const rankGaps = input.excludeIds ? stayGaps(draftItems.filter((i) => input.excludeIds!.has(i.id))) : missingStays;

  // Candidates: catalogue items in the trip's cities that are not saved yet, each with the reason it is suggested.
  const prefs = STYLE_CATEGORIES[trip.style] ?? ['activities', 'food', 'events'];
  const legStarts = new Set(legs.map((l) => slugify(l.from)));
  const scored: { item: CatalogItem; reason: AddOnReason; score: number; cityRank: number }[] = [];
  for (const item of catalog) {
    if (saved.has(item.id)) continue;
    const cityRank = tripCities.findIndex((c) => sameCity(item, c));
    if (cityRank < 0) continue;
    const city = tripCities[cityRank];
    let reason: AddOnReason = 'city';
    let score = 1;
    const pref = prefs.indexOf(item.category);
    if (pref >= 0) { reason = 'style'; score = 10 - pref * 2; }
    if (item.category === 'riads' && rankGaps.includes(city.name)) { reason = 'noStay'; score = 12; }
    if (item.category === 'chauffeurs') {
      if (legStarts.has(slugify(city.name))) { reason = 'longLeg'; score = 11; } else score = 0;
    }
    if (score > 0) scored.push({ item, reason, score, cityRank });
  }
  scored.sort((a, b) => b.score - a.score || a.cityRank - b.cityRank);

  const addOns: AddOn[] = [];
  const perCat = new Map<string, number>();
  const take = (key: string) => {
    const n = perCat.get(key) ?? 0;
    if (n >= PER_CATEGORY || addOns.length >= MAX_ADDONS) return false;
    perCat.set(key, n + 1);
    return true;
  };

  // Bazaar stalls in the trip's cities come early: they are the one add-on a traveller cannot find elsewhere on the trip.
  const cityStalls = stalls
    .map((s) => ({ s, rank: tripCities.findIndex((c) => c.id === s.cityId) }))
    .filter((x) => x.rank >= 0)
    .sort((a, b) => a.rank - b.rank || b.s.rating - a.s.rating);
  const catalogFirst = scored.filter((x) => x.score >= 10);
  for (const x of catalogFirst.slice(0, 2)) if (take(x.item.category)) addOns.push({ kind: 'catalog', item: x.item, reason: x.reason });
  for (const { s, rank } of cityStalls) if (take('bazaar')) addOns.push({ kind: 'stall', stall: s, city: tripCities[rank].name, reason: 'bazaar' });
  for (const x of scored) {
    if (addOns.some((a) => a.kind === 'catalog' && a.item.id === x.item.id)) continue;
    if (take(x.item.category)) addOns.push({ kind: 'catalog', item: x.item, reason: x.reason });
  }

  return {
    totalDays,
    stops,
    cities: tripCities,
    moves: Math.max(0, stops.length - 1),
    pace: tripPace(totalDays, tripCities.length),
    longLegs: legs,
    emptyDays: trip.itinerary.filter((d) => !d.activities?.some((a) => a.trim())).map((d) => d.day),
    missingStays,
    noDates: !input.draftStartDate,
    addOns,
    showBazaarLink: tripCities.length > 0 && cityStalls.length === 0,
  };
}
