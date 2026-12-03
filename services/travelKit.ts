// Travel kit: vaccination records and eSIM plans. Health data stays on this device only
// (localStorage): it is never sent to our servers, so it is not synced between devices.
export interface Vaccination { id: string; name: string; date: string; nextDue?: string; note?: string }
export interface Esim { id: string; provider: string; plan: string; dataGb: number; usedGb: number; start: string; end: string }
export interface TravelKit { vaccinations: Vaccination[]; esims: Esim[] }

const KEY = 'mat_travel_kit_v1';
const EMPTY: TravelKit = { vaccinations: [], esims: [] };

export function loadKit(): TravelKit {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (!raw || typeof raw !== 'object') return EMPTY;
    return { vaccinations: Array.isArray(raw.vaccinations) ? raw.vaccinations : [], esims: Array.isArray(raw.esims) ? raw.esims : [] };
  } catch { return EMPTY; }
}

/** Returns false when the browser blocks storage (private mode): the kit then lasts this page only. */
export function saveKit(kit: TravelKit): boolean {
  try { localStorage.setItem(KEY, JSON.stringify(kit)); return true; } catch { return false; }
}

export function clearKit(): void {
  try { localStorage.removeItem(KEY); } catch { /* nothing stored */ }
}

const DAY = 86_400_000;
const days = (from: Date, to: string) => Math.ceil((new Date(`${to}T00:00:00`).getTime() - new Date(from.toDateString()).getTime()) / DAY);

/** "overdue", "soon" (within `soonDays`), "ok", or "none" when no next dose is recorded. */
export function doseStatus(v: Vaccination, today = new Date(), soonDays = 30): 'overdue' | 'soon' | 'ok' | 'none' {
  if (!v.nextDue) return 'none';
  const d = days(today, v.nextDue);
  return d < 0 ? 'overdue' : d <= soonDays ? 'soon' : 'ok';
}

/** Remaining data and days for an eSIM plan. */
export function esimStatus(e: Esim, today = new Date()) {
  const leftGb = Math.max(0, Math.round((e.dataGb - e.usedGb) * 100) / 100);
  const usedPct = e.dataGb > 0 ? Math.min(100, Math.round((e.usedGb / e.dataGb) * 100)) : 100;
  const daysLeft = days(today, e.end);
  const notStarted = days(today, e.start) > 0;
  return { leftGb, usedPct, daysLeft: Math.max(0, daysLeft), expired: daysLeft < 0, notStarted, low: usedPct >= 80 };
}

export const newId = () => (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`);
