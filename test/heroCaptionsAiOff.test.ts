import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { HERO_IMAGES } from '../constants';
import { aiKey, t } from '../services/i18n';

// MSJ-439: hero captions name the place in the photo, never a colour-theme style name.
// MSJ-408: with AI off, no planner or dashboard label claims AI.
const THEME_NAMES = /Sahara Gold|Marrakech Red|Blue Pearl|Atlantic Breeze/;

describe('hero captions (MSJ-439)', () => {
  it('captions every slide with a place name', () => {
    for (const s of HERO_IMAGES) {
      expect(s.title).not.toMatch(THEME_NAMES);
      expect(t(s.titleKey)).not.toMatch(THEME_NAMES);
    }
    expect(HERO_IMAGES.map((s) => t(s.titleKey))).toEqual(['Merzouga, Sahara', 'Marrakech', 'Chefchaouen', 'Essaouira']);
  });

  it('keeps theme-like captions out of the pre-rendered home and fails the SEO audit if they return', () => {
    const prerender = readFileSync('scripts/prerender.mjs', 'utf8');
    expect(prerender).not.toMatch(THEME_NAMES);
    const audit = readFileSync('scripts/seo-audit.mjs', 'utf8');
    expect(audit).toContain('MSJ-439');
  });
});

describe('AI-off wording (MSJ-408)', () => {
  it.each(['planner.title', 'profiles.user.text', 'dash.insights.label', 'dash.roadmaps.emptyText'] as const)('%s has an AI-free variant', (key) => {
    const off = t(aiKey(key, false));
    expect(off).not.toMatch(/\bAI\b/);
  });

  it('the SEO audit forbids "plan a trip with AI" while AI is off', () => {
    const audit = readFileSync('scripts/seo-audit.mjs', 'utf8');
    expect(audit).toMatch(/plan a trip with AI/i);
  });
});
