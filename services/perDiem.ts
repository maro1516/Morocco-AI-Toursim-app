// MSJ-221: per diem and mileage previews. The database computes the real amount (claim_per_diem / claim_mileage,
// migration 042); these functions show the same figure before the claim is sent, from the company's own rates.

export interface PerDiemRate { id: string; country: string; city: string | null; dailyRate: number; currency: string; source: string }
export interface MileageRate { rate: number | null; currency: string; source: string | null }

/** Both the first and the last day count; an end before the start counts 0. */
export function perDiemDays(start: string, end: string): number {
  const d = Math.round((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86_400_000);
  return Number.isFinite(d) ? Math.max(0, d + 1) : 0;
}

const same = (a: string | null | undefined, b: string | null | undefined) => (a ?? '').trim().toLowerCase() === (b ?? '').trim().toLowerCase();

/** The city's rate when the company set one, else the country's; null when there is none (we never guess). */
export function rateFor(rates: PerDiemRate[], country: string, city: string): PerDiemRate | null {
  return rates.find((r) => same(r.country, country) && r.city && same(r.city, city))
    ?? rates.find((r) => same(r.country, country) && !r.city) ?? null;
}

const cents = (n: number) => Math.round(n * 100) / 100;

export function perDiemAmount(rate: PerDiemRate, start: string, end: string): number {
  return cents(perDiemDays(start, end) * rate.dailyRate);
}

/** Distance is kept to 0.1 km, like the database. */
export function mileageAmount(km: number, rate: number): number {
  return cents(Math.round(km * 10) / 10 * rate);
}

/**
 * Road distance from a self-hosted OSRM-compatible router (VITE_ROUTER_URL), or null when none is configured:
 * the person then types the distance. No commercial map service is called. See docs/runbooks/mileage-routing.md.
 */
export async function routeKm(from: [number, number], to: [number, number], base = (import.meta.env.VITE_ROUTER_URL as string | undefined)): Promise<number | null> {
  if (!base) return null;
  const url = `${base.replace(/\/$/, '')}/route/v1/driving/${from[1]},${from[0]};${to[1]},${to[0]}?overview=false`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`router ${res.status}`);
  const data = await res.json() as { routes?: { distance: number }[] };
  const m = data.routes?.[0]?.distance;
  return typeof m === 'number' ? Math.round(m / 100) / 10 : null;
}

export const routerConfigured = () => Boolean(import.meta.env.VITE_ROUTER_URL);
