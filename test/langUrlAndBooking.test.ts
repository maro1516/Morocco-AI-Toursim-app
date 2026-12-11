// MSJ-444 review follow-ups: the address follows the chosen language, and the booking request drawer has Spanish copy.
import { describe, it, expect, afterEach } from 'vitest';
import { setLang } from '../services/i18n';
import { REQUEST_COPY, getStoredLang, setStoredLang, LANGS, copyLang } from '../services/bookingRequest';

afterEach(() => { window.history.replaceState(null, '', '/'); setStoredLang('en'); setLang('en'); });

describe('language in the address (MSJ-444)', () => {
  it('switching to Spanish adds /es and keeps the screen and query', () => {
    window.history.replaceState(null, '', '/destinations?x=1');
    setLang('es');
    expect(window.location.pathname + window.location.search).toBe('/es/destinations?x=1');
  });
  it('switching back to English removes the prefix', () => {
    window.history.replaceState(null, '', '/es/guides/sahara-desert-trip');
    setLang('en');
    expect(window.location.pathname).toBe('/guides/sahara-desert-trip');
  });
  it('switching between French and Spanish changes the prefix only', () => {
    window.history.replaceState(null, '', '/fr/');
    setLang('es');
    expect(window.location.pathname).toBe('/es/');
  });
});

describe('booking request in Spanish (MSJ-444)', () => {
  it('has the same text keys as English and offers Spanish', () => {
    expect(Object.keys(REQUEST_COPY.es).sort()).toEqual(Object.keys(REQUEST_COPY.en).sort());
    expect(LANGS.map((l) => l.id)).toContain('es');
  });
  it('a stored Spanish choice is read as Spanish, not English', () => {
    setStoredLang('es');
    expect(getStoredLang()).toBe('es');
  });
  it('components without Spanish copy show English', () => {
    expect(copyLang('es')).toBe('en');
    expect(copyLang('fr')).toBe('fr');
  });
});
