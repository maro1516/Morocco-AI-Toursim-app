// Consent, product analytics and client error reporting.
// - Analytics events are sent ONLY after the visitor accepts (S2-13, Law 09-08): to our own
//   `analytics_events` table and, when the build has a measurement id, to Google Analytics 4
//   (services/googleAnalytics.ts, Consent Mode v2, script loaded only after "Accept").
// - Error reports carry no personal content (message, stack, page, release) and are
//   used to keep the service working; they are described in the privacy policy (S2-02).
import { useSyncExternalStore } from 'react';
import { supabase } from './supabaseClient';
import { gaEvent, gaGrant, gaRevoke } from './googleAnalytics';
import { siteStorage } from './sharedStorage';

export type AnalyticsEvent =
  | 'page_view' | 'sign_up' | 'sign_in' | 'chat_question' | 'itinerary_generated' | 'itinerary_saved'
  | 'destination_opened' | 'booking_requested' | 'expense_submitted' | 'seller_applied'
  | 'plan_from_destination' | 'experiment_view'
  // Youth section (epic MSJ-336, MSJ-342)
  | 'youth_section_view' | 'youth_mood_pick' | 'youth_share' | 'youth_notify';

export type Consent = 'granted' | 'denied' | null; // null = not decided yet

const CONSENT_KEY = 'mat_consent_v1';
const RELEASE = (import.meta.env.VITE_RELEASE as string | undefined) ?? 'dev';
const MAX_ERRORS_PER_PAGE = 5;

// ADR-019 step 2: on moroccoaitour.com the privacy choice is shared with the role subdomains, so the banner asks once.
const shared = siteStorage();
const safeGet = (k: string) => { try { return shared ? shared.getItem(k) : localStorage.getItem(k); } catch { return null; } };
const safeSet = (k: string, v: string) => { try { if (shared) shared.setItem(k, v); else localStorage.setItem(k, v); } catch { /* storage blocked */ } };

let consent: Consent = (safeGet(CONSENT_KEY) as Consent) ?? null;
const listeners = new Set<() => void>();
if (consent === 'granted') gaGrant(); // returning visitor who already accepted

export const getConsent = () => consent;
export function setConsent(value: 'granted' | 'denied') {
  consent = value;
  safeSet(CONSENT_KEY, value);
  if (value === 'granted') gaGrant(); else gaRevoke();
  listeners.forEach((l) => l());
  if (value === 'granted') track('page_view', {}, window.location.pathname);
}
/** Re-opens the consent banner (footer "Privacy choices"). */
export function resetConsent() {
  consent = null;
  try { if (shared) shared.removeItem(CONSENT_KEY); else localStorage.removeItem(CONSENT_KEY); } catch { /* storage blocked */ }
  gaRevoke(); // no collection while the choice is open again
  listeners.forEach((l) => l());
}

export function useConsent(): Consent {
  return useSyncExternalStore(
    (l) => { listeners.add(l); return () => { listeners.delete(l); }; },
    getConsent,
    getConsent,
  );
}

function sessionId(): string {
  try {
    let id = sessionStorage.getItem('mat_session');
    if (!id) { id = crypto.randomUUID(); sessionStorage.setItem('mat_session', id); }
    return id;
  } catch {
    return crypto.randomUUID();
  }
}

/** Records a product event if, and only if, the visitor consented. Never throws. */
export function track(name: AnalyticsEvent, props: Record<string, string | number | boolean> = {}, path?: string) {
  if (consent !== 'granted') return;
  gaEvent(name, props, path);
  supabase.from('analytics_events')
    .insert({ session_id: sessionId(), name, props, path: (path ?? window.location.pathname).slice(0, 200) })
    .then(({ error }) => { if (error) console.warn('analytics:', error.message); });
}

let errorsSent = 0;
const seen = new Set<string>();

/** Sends an error report (deduplicated, at most a few per page load). Never throws. */
export function reportError(err: unknown, context = '') {
  const e = err instanceof Error ? err : new Error(String(err));
  const message = `${context ? `${context}: ` : ''}${e.message}`.slice(0, 500) || 'Unknown error';
  if (errorsSent >= MAX_ERRORS_PER_PAGE || seen.has(message)) return;
  seen.add(message);
  errorsSent += 1;
  supabase.from('client_errors').insert({
    message, stack: e.stack?.slice(0, 4000) ?? null, url: window.location.href.split('?')[0].slice(0, 500),
    release: RELEASE.slice(0, 40), user_agent: navigator.userAgent.slice(0, 300),
  }).then(({ error }) => { if (error) console.warn('error report failed:', error.message); });
}

let installed = false;
/** Captures uncaught errors and promise rejections once per page. */
export function installErrorReporting() {
  if (installed) return;
  installed = true;
  window.addEventListener('error', (ev) => reportError(ev.error ?? ev.message, 'uncaught'));
  window.addEventListener('unhandledrejection', (ev) => reportError(ev.reason, 'unhandled promise'));
}
