// MSJ-444: in-app links on /fr/ and /es/ keep the language prefix, so a reload shows the same language.
import { describe, it, expect, afterEach } from 'vitest';
import { pathFor, parsePath, localePrefix } from '../services/route';

afterEach(() => window.history.replaceState(null, '', '/'));

describe('localised routes (MSJ-444)', () => {
  it('keeps /es in links built on a Spanish page', () => {
    window.history.replaceState(null, '', '/es/');
    expect(pathFor('destinations')).toBe('/es/destinations');
    expect(pathFor('destinations', { city: 'fes' })).toBe('/es/destinations/fes');
    expect(pathFor('guide', { guide: 'sahara-desert-trip' })).toBe('/es/guides/sahara-desert-trip');
    expect(pathFor('sahara')).toBe('/es/sahara');
    expect(pathFor('home')).toBe('/es/');
  });
  it('keeps /fr in links built on a French page', () => {
    window.history.replaceState(null, '', '/fr/destinations');
    expect(pathFor('guides')).toBe('/fr/guides');
  });
  it('adds no prefix on English pages', () => {
    window.history.replaceState(null, '', '/destinations');
    expect(pathFor('destinations')).toBe('/destinations');
    expect(localePrefix('/guides/x')).toBe('');
  });
  it('parsePath reads the screen behind a localised URL', () => {
    expect(parsePath('/es/destinations/fes')).toEqual({ tab: 'destinations', city: 'fes' });
    expect(parsePath('/fr/')).toEqual({ tab: 'home' });
  });
});
