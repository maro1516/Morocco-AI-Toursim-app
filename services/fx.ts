// Live exchange rates for MAD, EUR and USD (MSJ-31). Source: ExchangeRate-API open access
// (free for commercial use, attribution required, updated once a day). Rates are cached on the
// device for 24 hours; without a network the planner falls back to fixed approximate rates and says so.
import { useSyncExternalStore } from 'react';

const URL = 'https://open.er-api.com/v6/latest/MAD';
const KEY = 'mat_fx_v1';
const DAY = 24 * 3600 * 1000;

export interface FxState { live: boolean; perMad: Record<string, number>; updated: string | null }
let state: FxState = { live: false, perMad: {}, updated: null };
const listeners = new Set<() => void>();
const set = (s: FxState) => { state = s; listeners.forEach((l) => l()); };

export const getFx = () => state;
export const useFx = () => useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, getFx, getFx);

/** Applies a provider response; ignores anything without the three currencies we use. */
export function applyRates(json: unknown): boolean {
  const j = json as { result?: string; rates?: Record<string, number>; time_last_update_utc?: string };
  const r = j?.rates;
  if (j?.result !== 'success' || !r || !(r.USD > 0) || !(r.EUR > 0)) return false;
  set({ live: true, perMad: { MAD: 1, USD: r.USD, EUR: r.EUR }, updated: j.time_last_update_utc ?? null });
  return true;
}

let loading: Promise<void> | null = null;
export function loadRates(): Promise<void> {
  if (state.live) return Promise.resolve();
  if (loading) return loading;
  loading = (async () => {
    try {
      const cached = JSON.parse(localStorage.getItem(KEY) ?? 'null');
      if (cached && Date.now() - cached.at < DAY && applyRates(cached.json)) return;
    } catch { /* storage blocked or corrupt: fetch instead */ }
    try {
      const res = await fetch(URL);
      const json = await res.json();
      if (applyRates(json)) {
        try { localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), json: { result: json.result, rates: { USD: json.rates.USD, EUR: json.rates.EUR }, time_last_update_utc: json.time_last_update_utc } })); } catch { /* no cache */ }
      }
    } catch { /* offline: fixed approximate rates stay in use */ }
  })().finally(() => { loading = null; });
  return loading;
}

/** Converts with live rates; returns null when they are not loaded (caller uses its fallback). */
export function convertLive(amount: number, from: string, to: string): number | null {
  if (!state.live) return null;
  const f = state.perMad[from], t = state.perMad[to];
  if (!f || !t) return null;
  return (amount / f) * t;
}
