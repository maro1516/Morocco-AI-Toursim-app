import { describe, it, expect } from 'vitest';
import { EXPERIENCE_CATEGORIES, getCategoryLabel, parseExploreParams, buildCategoryUrl } from '../services/experienceTaxonomy';

describe('taxonomy', () => {
  it('has EN, FR and AR labels for every category', () => {
    for (const c of EXPERIENCE_CATEGORIES) {
      expect(c.label.en).toBeTruthy();
      expect(c.label.fr).toBeTruthy();
      expect(c.label.ar).toBeTruthy();
    }
  });
  it('uses one name per category', () => {
    expect(getCategoryLabel('food')).toBe('Food & Souks');
    expect(getCategoryLabel('treks', 'fr')).toBe('Treks au Sahara');
  });
});

describe('parseExploreParams', () => {
  it('reads category, city and day', () => {
    expect(parseExploreParams('?category=food&city=Fes&day=2')).toEqual({ category: 'food', city: 'Fes', day: 2 });
  });
  it('accepts the legacy explore param', () => {
    expect(parseExploreParams('?explore=riads&city=Marrakech').category).toBe('riads');
  });
  it('ignores unknown categories and bad days', () => {
    const r = parseExploreParams('?category=nope&day=abc');
    expect(r.category).toBeUndefined();
    expect(r.day).toBeUndefined();
  });
  it('builds a category url', () => {
    expect(buildCategoryUrl('treks', 'Merzouga')).toBe('/?category=treks&city=Merzouga');
  });
});
