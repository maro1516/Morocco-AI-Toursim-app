// MSJ-266: rate-limit rules for the `ai` function, kept free of Deno and Supabase imports so the
// web test suite (Vitest, run in CI) covers them.

/** Calls per rolling hour. `allGuests` caps every guest together, so spoofed IPs cannot spend paid quota. */
export const LIMIT_PER_HOUR = { user: 60, guest: 20, allGuests: 300 } as const;

/**
 * Client address used to key guest limits. The left-most X-Forwarded-For entry is whatever the
 * client sent, so it is never used; each proxy appends the address it saw, so the right-most hop
 * is the one added by the platform in front of the function.
 */
export function clientIp(headers: Headers): string {
  const hops = (headers.get('x-forwarded-for') ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  return hops[hops.length - 1] ?? 'unknown';
}

export interface CountResult { count: number | null; error: unknown }
export type Decision = { ok: true } | { ok: false; status: 429 | 503; error: 'rate_limited' | 'rate_limit_unavailable' };

/**
 * Allow or refuse a call. Fails closed: if a count cannot be read, the call is refused with 503
 * rather than let through unmetered. `allGuests` is required for guests and ignored for users.
 */
export function decide(signedIn: boolean, own: CountResult, allGuests?: CountResult): Decision {
  const unavailable: Decision = { ok: false, status: 503, error: 'rate_limit_unavailable' };
  if (own.error || own.count === null) return unavailable;
  if (own.count >= (signedIn ? LIMIT_PER_HOUR.user : LIMIT_PER_HOUR.guest)) return { ok: false, status: 429, error: 'rate_limited' };
  if (signedIn) return { ok: true };
  if (!allGuests || allGuests.error || allGuests.count === null) return unavailable;
  if (allGuests.count >= LIMIT_PER_HOUR.allGuests) return { ok: false, status: 429, error: 'rate_limited' };
  return { ok: true };
}
