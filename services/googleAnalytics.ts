// Google Analytics 4 with Google Consent Mode v2.
// - Switched on only when the build has VITE_GA_MEASUREMENT_ID (a public "G-XXXXXXX" id, not a secret).
// - Nothing from Google loads before the visitor clicks "Accept analytics": the gtag script is injected
//   only then, and every consent signal starts as "denied" (ads signals stay denied for good).
// - Withdrawing consent ("Privacy choices" or the account page) stops collection and removes the GA cookies.
// Called only from services/telemetry.ts, which owns the consent state. MSJ-477, ADR-016.

type Params = Record<string, string | number | boolean>;

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    [key: `ga-disable-${string}`]: boolean | undefined;
  }
}

const ID = String(import.meta.env.VITE_GA_MEASUREMENT_ID ?? '').trim();
const VALID_ID = /^G-[A-Z0-9]{4,15}$/;

/** True when this build carries a valid GA4 measurement id. */
export const gaEnabled = () => VALID_ID.test(ID);
export const gaMeasurementId = () => (gaEnabled() ? ID : '');

let started = false;

// gtag.js reads the `arguments` object itself, so this must stay a classic function.
function gtag(..._args: unknown[]) {
  // eslint-disable-next-line prefer-rest-params
  (window.dataLayer = window.dataLayer || []).push(arguments);
}

const DENIED = {
  ad_storage: 'denied',
  ad_user_data: 'denied',
  ad_personalization: 'denied',
  analytics_storage: 'denied',
} as const;

/** Starts GA after consent. Safe to call more than once. */
export function gaGrant() {
  if (!gaEnabled() || typeof window === 'undefined') return;
  window[`ga-disable-${ID}`] = false;
  if (!started) {
    started = true;
    window.gtag = gtag;
    gtag('consent', 'default', DENIED);
    gtag('consent', 'update', { analytics_storage: 'granted' });
    gtag('js', new Date());
    // Page views are sent by the app on each route change (the site is a single-page app).
    gtag('config', ID, {
      send_page_view: false,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
    });
    const s = document.createElement('script');
    s.async = true;
    s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ID)}`;
    document.head.appendChild(s);
  } else {
    gtag('consent', 'update', { analytics_storage: 'granted' });
  }
}

/** Stops GA after consent is withdrawn and deletes its cookies. */
export function gaRevoke() {
  if (!gaEnabled() || typeof window === 'undefined') return;
  window[`ga-disable-${ID}`] = true;
  if (started) gtag('consent', 'update', DENIED);
  try {
    const host = window.location.hostname;
    const domains = ['', host, `.${host}`, `.${host.split('.').slice(-2).join('.')}`];
    document.cookie.split(';').map((c) => c.split('=')[0].trim())
      .filter((name) => name === '_ga' || name.startsWith('_ga_'))
      .forEach((name) => domains.forEach((d) => {
        document.cookie = `${name}=; Max-Age=0; path=/${d ? `; domain=${d}` : ''}`;
      }));
  } catch { /* cookies blocked */ }
}

// Our product events -> GA4 event names. Recommended GA4 names where one exists (login, sign_up);
// the three key events to mark in GA are trip_planned, booking_request_sent and login.
const GA_NAMES: Record<string, string> = {
  itinerary_generated: 'trip_planned',
  booking_requested: 'booking_request_sent',
  sign_in: 'login',
};

/** Forwards one product event to GA. Callers check consent first. Never throws. */
export function gaEvent(name: string, params: Params = {}, path?: string) {
  if (!started || !gaEnabled()) return;
  try {
    if (name === 'page_view') {
      const pagePath = (path ?? window.location.pathname).slice(0, 200);
      gtag('event', 'page_view', {
        ...params,
        page_path: pagePath,
        page_location: `${window.location.origin}${pagePath}`,
        page_title: document.title,
      });
      return;
    }
    gtag('event', GA_NAMES[name] ?? name, params);
  } catch { /* never break the app for analytics */ }
}
