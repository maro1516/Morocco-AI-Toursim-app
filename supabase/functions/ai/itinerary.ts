// Itinerary task helpers, kept free of Deno and Supabase imports so the web test suite (Vitest, run in CI)
// covers them: the traveller brief that goes into the prompt, and the check of what the model sends back.

const TRAVELLERS: Record<string, string> = {
  solo: 'one person travelling alone: safe, sociable options, licensed guides in big medinas',
  couple: 'a couple: a mix of highlights and slower, romantic moments',
  family: 'a family with children: short road legs (under about 3 hours), a midday rest, child-friendly activities, no nightlife or summit climbs',
  friends: 'a group of friends: lively evenings and shared activities are welcome',
};
const PURPOSE: Record<string, string> = {
  family_visit: 'Moroccans living abroad visiting relatives: fewer stops, at least one free day in three kept for family, practical tips for busy ports and airports in summer and holidays',
  spiritual: 'a spiritual trip (ziyara): places of devotion and pilgrimage such as Moulay Idriss, Fès and zaouias, prayer times respected, no bars or nightlife; say which sites are open to Muslims only',
};
const BUDGET: Record<string, string> = {
  backpacker: 'tight budget: free sights, hostels and medina riads, local cafés, buses and shared taxis; no luxury hotels or costly excursions',
  moderate: 'mid-range: comfortable riads and good local restaurants',
  luxury: 'luxury: palace hotels, desert luxury camps, private drivers and guides, fine dining',
};
const SEASON: Record<string, string> = {
  summer: 'summer: inland cities and the desert are very hot (40 °C and more), so plan early mornings and evenings there, and favour the coast',
  winter: 'winter: snow in the High Atlas (summits need crampons and a licensed guide), cold desert nights, the Mediterranean is too cold to swim',
  spring: 'spring: mild almost everywhere, a good time for the desert and the mountains',
  autumn: 'autumn: mild, a good time for the desert and the mountains',
};

const pickText = (map: Record<string, string>, key: unknown, fallback = '') => map[String(key)] ?? fallback;

/** Lines describing who travels and how, for the itinerary prompt. Unknown values are ignored. */
export function travellerBrief(p: Record<string, unknown>): string[] {
  return [
    pickText(TRAVELLERS, p.travellers) && `Travellers: ${pickText(TRAVELLERS, p.travellers)}.`,
    pickText(PURPOSE, p.purpose) && `Purpose: ${pickText(PURPOSE, p.purpose)}.`,
    `Budget: ${pickText(BUDGET, p.budget, BUDGET.moderate)}.`,
    `Season: ${pickText(SEASON, p.season, 'any season')}.`,
  ].filter((l): l is string => Boolean(l));
}

/** Mainland Morocco and its southern provinces; anything outside is a model error. */
export const inMorocco = (c: unknown): c is { lat: number; lng: number } => {
  const { lat, lng } = (c ?? {}) as { lat?: unknown; lng?: unknown };
  return typeof lat === 'number' && typeof lng === 'number' && lat > 20.5 && lat < 36.1 && lng > -17.3 && lng < -0.9;
};

export interface KnownCity { name?: unknown; coordinates?: unknown }

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const named = (v: unknown, max: number) => {
  const o = (v ?? {}) as Record<string, unknown>;
  const name = text(o.name, 120);
  return name ? { name, description: text(o.description, 400) } : undefined;
};

/**
 * Checks and cleans the model's itinerary: exactly `duration` days numbered 1..n, 1 to 6 activities each,
 * coordinates inside Morocco (a known destination's coordinates replace wrong ones, otherwise they are dropped),
 * and no hotel price (a model's price is a guess, never a quote: CLAUDE.md rule, MSJ-297).
 * Throws when the plan is too short to use, so the client falls back to the offline guide and says so.
 */
export function normalizeItinerary(raw: unknown, duration: number, known: KnownCity[] = []) {
  const data = (raw ?? {}) as Record<string, unknown>;
  const days = Array.isArray(data.itinerary) ? data.itinerary : [];
  const coords = new Map<string, { lat: number; lng: number }>();
  for (const k of known) if (typeof k?.name === 'string' && inMorocco(k.coordinates)) coords.set(fold(k.name), k.coordinates);
  const lookup = (location: string) => {
    const f = fold(location);
    for (const [name, c] of coords) if (f === name || f.includes(name) || name.includes(f)) return c;
    return undefined;
  };

  const clean = days
    .filter((d): d is Record<string, unknown> => Boolean(d) && typeof d === 'object')
    .map((d) => {
      const location = text(d.location, 120);
      const activities = (Array.isArray(d.activities) ? d.activities : [])
        .map((a) => text(a, 200)).filter(Boolean).slice(0, 6);
      if (!location || !activities.length) return null;
      const coordinates = lookup(location) ?? (inMorocco(d.coordinates) ? d.coordinates : undefined);
      const hotel = named(d.hotel, 400);
      const event = named(d.event, 400);
      return {
        location,
        activities,
        tips: text(d.tips, 600),
        ...(text(d.commuteTime, 200) ? { commuteTime: text(d.commuteTime, 200) } : {}),
        ...(coordinates ? { coordinates: { lat: coordinates.lat, lng: coordinates.lng } } : {}),
        ...(hotel ? { hotel: { ...hotel, price: '' } } : {}),
        ...(named(d.bar, 400) ? { bar: named(d.bar, 400) } : {}),
        ...(named(d.monument, 400) ? { monument: named(d.monument, 400) } : {}),
        ...(event ? { event: { ...event, time: text((d.event as Record<string, unknown>).time, 60) } } : {}),
      };
    })
    .filter((d): d is NonNullable<typeof d> => d !== null)
    .slice(0, duration)
    .map((d, i) => ({ day: i + 1, ...d }));

  if (clean.length < duration) throw new Error(`short_itinerary: ${clean.length}/${duration} days`);
  return {
    title: text(data.title, 200) || `${duration} days in Morocco`,
    summary: text(data.summary, 1000),
    itinerary: clean,
    culturalAdvice: (Array.isArray(data.culturalAdvice) ? data.culturalAdvice : []).map((a) => text(a, 300)).filter(Boolean).slice(0, 8),
  };
}
