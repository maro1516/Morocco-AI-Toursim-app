// MSJ-258: when and how many. Chosen once, kept on this device, reused by the map and (later) booking
// requests. Dates are only ever the traveller's own choice; nothing here invents availability.
import { useCallback, useEffect, useState } from 'react';

export interface TripWhen {
  /** ISO dates (YYYY-MM-DD), both set or both empty. */
  start: string;
  end: string;
  travellers: number;
}

const KEY = 'mat:trip-when';
export const MIN_TRAVELLERS = 1;
export const MAX_TRAVELLERS = 12;
export const EMPTY_WHEN: TripWhen = { start: '', end: '', travellers: 2 };

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** Today's local date as YYYY-MM-DD. */
export const todayIso = (d = new Date()) => iso(d);
const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };

/** The coming Saturday and Sunday (today and tomorrow when today is Saturday; today alone when it is Sunday). */
export function thisWeekend(today: Date): Pick<TripWhen, 'start' | 'end'> {
  const day = today.getDay(); // 0 Sunday … 6 Saturday
  if (day === 0) return { start: iso(today), end: iso(today) };
  const sat = addDays(today, 6 - day);
  return { start: iso(sat), end: iso(addDays(sat, 1)) };
}

/** Monday to Sunday of next week. */
export function nextWeek(today: Date): Pick<TripWhen, 'start' | 'end'> {
  const day = today.getDay();
  const monday = addDays(today, day === 0 ? 1 : 8 - day);
  return { start: iso(monday), end: iso(addDays(monday, 6)) };
}

/** Keeps a stored value only if it is well formed and not in the past. */
export function sanitize(v: unknown, today: Date): TripWhen {
  const w = (v && typeof v === 'object' ? v : {}) as Partial<TripWhen>;
  const n = Math.round(Number(w.travellers));
  const travellers = Number.isFinite(n) ? Math.min(MAX_TRAVELLERS, Math.max(MIN_TRAVELLERS, n)) : EMPTY_WHEN.travellers;
  const ok = (s: unknown) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
  if (!ok(w.start) || !ok(w.end) || w.end! < w.start! || w.end! < iso(today)) return { start: '', end: '', travellers };
  return { start: w.start!, end: w.end!, travellers };
}

/** Number of nights between the two dates (0 for a day trip or no dates). */
export function nights(w: Pick<TripWhen, 'start' | 'end'>): number {
  if (!w.start || !w.end) return 0;
  return Math.max(0, Math.round((Date.parse(w.end) - Date.parse(w.start)) / 86_400_000));
}

export function useTripWhen() {
  const [when, setWhen] = useState<TripWhen>(() => {
    try { return sanitize(JSON.parse(localStorage.getItem(KEY) ?? 'null'), new Date()); } catch { return EMPTY_WHEN; }
  });
  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(when)); } catch { /* storage blocked */ }
  }, [when]);
  const update = useCallback((patch: Partial<TripWhen>) => setWhen((w) => sanitize({ ...w, ...patch }, new Date())), []);
  return { when, update };
}
