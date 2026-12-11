// GA4 behind the consent banner, with Consent Mode v2 (MSJ-477).
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const insert = vi.fn(() => Promise.resolve({ error: null }));
vi.mock('../services/supabaseClient', () => ({ supabase: { from: () => ({ insert }) } }));

const gtagScript = () => document.querySelector('script[src*="googletagmanager.com/gtag/js"]');
// dataLayer holds `arguments` objects; turn them into arrays to compare.
const calls = () => (window.dataLayer ?? []).map((a) => Array.from(a as ArrayLike<unknown>));
const events = () => calls().filter((c) => c[0] === 'event').map((c) => c[1]);

const load = async (id = 'G-TEST1234') => {
  vi.resetModules();
  vi.stubEnv('VITE_GA_MEASUREMENT_ID', id);
  return import('../services/telemetry');
};

describe('Google Analytics 4', () => {
  beforeEach(() => {
    localStorage.clear();
    delete window.dataLayer;
    delete window.gtag;
    gtagScript()?.remove();
  });
  afterEach(() => vi.unstubAllEnvs());

  it('loads nothing from Google before a choice, nor after "Essential only"', async () => {
    const t = await load();
    t.track('page_view');
    expect(gtagScript()).toBeNull();
    t.setConsent('denied');
    t.track('itinerary_generated', { days: 3 });
    expect(gtagScript()).toBeNull();
    expect(events()).toEqual([]);
  });

  it('after "Accept": Consent Mode v2 defaults denied, only analytics granted, script loaded, page view sent', async () => {
    const t = await load();
    t.setConsent('granted');
    expect(gtagScript()?.getAttribute('src')).toBe('https://www.googletagmanager.com/gtag/js?id=G-TEST1234');
    const c = calls();
    expect(c[0]).toEqual(['consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'denied' }]);
    expect(c[1]).toEqual(['consent', 'update', { analytics_storage: 'granted' }]);
    expect(c.find((x) => x[0] === 'config')).toEqual(['config', 'G-TEST1234', expect.objectContaining({ send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false })]);
    expect(events()).toEqual(['page_view']);
  });

  it('maps the key events to GA names and sends page views with the path, without the query string', async () => {
    const t = await load();
    t.setConsent('granted');
    t.track('page_view', { tab: 'planner' }, '/planner');
    t.track('itinerary_generated', { days: 5 });
    t.track('booking_requested', { type: 'hotel' });
    t.track('sign_in', { method: 'magic_link' });
    t.track('destination_opened', { city: 'fes' });
    expect(events()).toEqual(['page_view', 'page_view', 'trip_planned', 'booking_request_sent', 'login', 'destination_opened']);
    const pv = calls().filter((x) => x[0] === 'event' && x[1] === 'page_view')[1][2] as Record<string, string>;
    expect(pv.page_path).toBe('/planner');
    expect(pv.page_location).toBe(`${window.location.origin}/planner`);
    expect(calls().find((x) => x[1] === 'login')?.[2]).toEqual({ method: 'magic_link' });
  });

  it('withdrawing consent denies storage again, disables GA and deletes its cookies', async () => {
    const t = await load();
    t.setConsent('granted');
    document.cookie = '_ga=GA1.1.123; path=/';
    t.resetConsent();
    expect(calls().at(-1)).toEqual(['consent', 'update', expect.objectContaining({ analytics_storage: 'denied' })]);
    expect(window['ga-disable-G-TEST1234']).toBe(true);
    expect(document.cookie).not.toMatch(/_ga=/);
    const before = events().length;
    t.track('itinerary_generated');
    expect(events().length).toBe(before);
  });

  it('stays off when the build has no valid measurement id', async () => {
    const t = await load('');
    t.setConsent('granted');
    expect(gtagScript()).toBeNull();
    expect(insert).toHaveBeenCalled(); // first-party analytics still work
  });
});
