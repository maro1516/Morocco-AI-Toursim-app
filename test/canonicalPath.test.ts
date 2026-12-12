// SEO-06: one canonical per URL. Only the home exists as French and Spanish pages; other /fr/... and /es/... screens
// point their canonical to the English page (the raw HTML served there already does), and in-app links keep the prefix.
import { describe, it, expect, afterEach } from 'vitest';
import { canonicalPathFor, pathFor } from '../services/route';

afterEach(() => window.history.replaceState(null, '', '/'));

describe('canonical path of a screen (SEO-06)', () => {
  it('keeps /fr/ and /es/ for the home', () => {
    window.history.replaceState(null, '', '/fr/');
    expect(canonicalPathFor('home')).toBe('/fr/');
    window.history.replaceState(null, '', '/es/');
    expect(canonicalPathFor('home')).toBe('/es/');
  });
  it('points a localised app screen to the English page, while links keep the language', () => {
    window.history.replaceState(null, '', '/fr/planner');
    expect(canonicalPathFor('planner')).toBe('/planner');
    expect(pathFor('planner')).toBe('/fr/planner');
    window.history.replaceState(null, '', '/es/sahara');
    expect(canonicalPathFor('sahara')).toBe('/sahara');
    expect(canonicalPathFor('map')).toBe('/map');
  });
  it('changes nothing on English pages', () => {
    window.history.replaceState(null, '', '/experiences');
    expect(canonicalPathFor('experiences')).toBe('/experiences');
    expect(canonicalPathFor('home')).toBe('/');
  });
});
