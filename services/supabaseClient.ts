import { createClient } from '@supabase/supabase-js';
import { siteStorage } from './sharedStorage';

// The URL and publishable key are public by design: access is enforced by
// Row Level Security in the database, not by hiding these values.
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(url && key);

let providers: Promise<Record<string, boolean>> | null = null;
/** Sign-in providers switched on in Supabase Auth (public endpoint, cached per page load). */
export function getAuthProviders(): Promise<Record<string, boolean>> {
  if (!isSupabaseConfigured) return Promise.resolve({});
  providers ??= fetch(`${url}/auth/v1/settings`, { headers: { apikey: key as string } })
    .then((r) => (r.ok ? r.json() : {}))
    .then((s: { external?: Record<string, boolean> }) => s.external ?? {})
    .catch(() => ({}));
  return providers;
}

export const supabase = createClient(url ?? 'http://localhost:54321', key ?? 'not-configured', {
  // ADR-019 step 2: on moroccoaitour.com the session lives in cookies the role subdomains share (one sign-in for all).
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storage: siteStorage() },
});

/** Throws a readable error for a failed Supabase call, otherwise returns its data. */
export function unwrap<T>(result: { data: T | null; error: { message: string } | null }, what: string): T {
  if (result.error) throw new Error(`${what}: ${result.error.message}`);
  return result.data as T;
}
