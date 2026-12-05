// MSJ-245 (passport stamps) and MSJ-247 (live Morocco clock), epic MSJ-237.
// Pure helpers, unit-tested. Stamps come only from the visitor's own real actions; the clock uses the
// device clock in Morocco's time zone. No invented numbers, no other users' data.
import type { City } from '../types';

// ---------- Live clock (MSJ-247) ----------
export type DayPeriod = 'morning' | 'afternoon' | 'evening' | 'night';

/** Current hour and minute in Morocco (Africa/Casablanca), from the device clock. */
export function moroccoTime(now = new Date()): { hour: number; minute: number } | null {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Casablanca', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now);
    const hour = Number(parts.find((p) => p.type === 'hour')?.value);
    const minute = Number(parts.find((p) => p.type === 'minute')?.value);
    if (!Number.isFinite(hour) || !Number.isFinite(minute)) return null;
    return { hour, minute };
  } catch {
    return null;
  }
}

export function periodOf(hour: number): DayPeriod {
  if (hour >= 6 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 22) return 'evening';
  return 'night';
}

/** Time as the reader's language writes it (e.g. "7:40 PM", "19:40"). */
export function formatMoroccoTime(now: Date, lang: 'en' | 'fr' | 'ar'): string {
  const locale = lang === 'ar' ? 'ar-MA' : lang === 'fr' ? 'fr-MA' : 'en-GB';
  return new Intl.DateTimeFormat(locale, { timeZone: 'Africa/Casablanca', hour: 'numeric', minute: '2-digit', hour12: lang === 'en' }).format(now);
}

// ---------- Passport stamps (MSJ-245) ----------
export interface StampSources {
  /** City ids the visitor saved (roadmap, on this device). */
  roadmapIds: string[];
  /** Locations of itineraries saved to the account (signed in), as written in the itinerary. */
  savedTripLocations: string[];
  /** A plan was generated on this device. */
  hasPlanned: boolean;
  /** The offline Sahara pack is on this device. */
  hasSaharaPack: boolean;
  /** At least one itinerary is saved to the account. */
  hasSavedTrip: boolean;
}

export interface Stamp { id: string; kind: 'region' | 'special'; label: string; emoji: string; unlocked: boolean }

const REGION_EMOJI: Record<string, string> = {
  'Marrakech-Safi': '🕌', 'Fès-Meknès': '🏺', 'Tanger-Tétouan-Al Hoceïma': '💙', 'Drâa-Tafilalet': '🐪',
  'Rabat-Salé-Kénitra': '🏛️', 'Casablanca-Settat': '🌆', 'Souss-Massa': '🏄', 'Béni Mellal-Khénifra': '💧',
  'Guelmim-Oued Noun': '🌵', 'Laâyoune-Sakia El Hamra': '🏜️', 'Dakhla-Oued Ed-Dahab': '🪁', Oriental: '🌅',
};

export const SPECIAL_STAMPS = [
  { id: 'first-plan', emoji: '🗺️', labelKey: 'stamps.firstPlan' },
  { id: 'saved-trip', emoji: '⭐', labelKey: 'stamps.savedTrip' },
  { id: 'sahara-pack', emoji: '🌙', labelKey: 'stamps.saharaPack' },
] as const;

/** Cities the visitor has been to or saved: roadmap ids plus cities named in saved trips (MSJ-355 reuses this). */
export function visitedCities(src: Pick<StampSources, 'roadmapIds' | 'savedTripLocations'>, cities: City[]): City[] {
  const out = new Map<string, City>();
  for (const id of src.roadmapIds) {
    const c = cities.find((x) => x.id === id);
    if (c) out.set(c.id, c);
  }
  for (const loc of src.savedTripLocations) {
    const c = cities.find((x) => x.name === loc || loc.includes(x.name));
    if (c) out.set(c.id, c);
  }
  return [...out.values()];
}

/** All region stamps (one per region in the data) plus the special ones, each unlocked or not. */
export function computeStamps(src: StampSources, cities: City[], specialLabel: (key: string) => string): Stamp[] {
  const regions = [...new Set(cities.map((c) => c.region).filter((r): r is string => Boolean(r)))].sort();
  const visited = new Set<string>();
  for (const c of visitedCities(src, cities)) if (c.region) visited.add(c.region);
  const region: Stamp[] = regions.map((r) => ({ id: `region:${r}`, kind: 'region', label: r, emoji: REGION_EMOJI[r] ?? '📍', unlocked: visited.has(r) }));
  const unlockedSpecial: Record<string, boolean> = { 'first-plan': src.hasPlanned, 'saved-trip': src.hasSavedTrip, 'sahara-pack': src.hasSaharaPack };
  const special: Stamp[] = SPECIAL_STAMPS.map((s) => ({ id: s.id, kind: 'special', label: specialLabel(s.labelKey), emoji: s.emoji, unlocked: unlockedSpecial[s.id] }));
  return [...region, ...special];
}

const SEEN_KEY = 'mat_stamps_seen_v1';
/** Stamps unlocked since the visitor last looked (for the celebration), then remembers them as seen. */
export function newlyUnlocked(stamps: Stamp[], opts: { silentFirst?: boolean } = {}): string[] {
  let seen: string[] = [];
  let first = false;
  try {
    const raw = localStorage.getItem(SEEN_KEY);
    first = raw === null;
    seen = JSON.parse(raw ?? '[]');
  } catch { /* ignore */ }
  const now = stamps.filter((s) => s.unlocked).map((s) => s.id);
  // MSJ-358: the very first look on this device records what is already there (no burst of celebrations).
  if (opts.silentFirst && first && now.length > 0) {
    try { localStorage.setItem(SEEN_KEY, JSON.stringify(now)); } catch { /* storage blocked */ }
    return [];
  }
  const fresh = now.filter((id) => !seen.includes(id));
  try { localStorage.setItem(SEEN_KEY, JSON.stringify(now)); } catch { /* storage blocked */ }
  return fresh;
}
