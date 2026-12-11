import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { scanAll, scanSource } from '../scripts/hardcoded-strings.mjs';
import baseline from './fixtures/hardcoded-strings-baseline.json';

// MSJ-205 ratchet. Files already translated must stay at zero; every other file may only go down.
// After translating a file: `node scripts/hardcoded-strings.mjs --baseline` and add it to DONE.
const DONE = [
  'App.tsx', 'components/Destinations.tsx', 'components/SaharaMode.tsx', 'components/NotificationProvider.tsx',
  'components/ReservationBasket.tsx', 'components/molecules/CityFilterBar.tsx', 'components/molecules/TripBar.tsx',
  'components/molecules/ScrollStrip.tsx', 'components/HeroCarousel.tsx', 'components/BookingModal.tsx',
  'components/Footer.tsx', 'components/BrowseStalls.tsx', 'components/ExploreMapPage.tsx',
  'components/ItineraryGenerator.tsx', 'components/organisms/RoadmapVisual.tsx',
];

describe('hard-coded English in components (MSJ-205)', () => {
  const counts: Record<string, number> = scanAll();

  it.each(DONE)('%s has no hard-coded user-visible English', (file) => {
    expect(scanSource(fs.readFileSync(file, 'utf8'))).toEqual([]);
  });

  it('no file gains hard-coded strings (ratchet)', () => {
    const grew = Object.entries(counts)
      .filter(([f, n]) => n > ((baseline as Record<string, number>)[f] ?? 0))
      .map(([f, n]) => `${f}: ${n} > ${(baseline as Record<string, number>)[f] ?? 0}`);
    expect(grew).toEqual([]);
  });

  it('the scanner catches the cases it is meant for', () => {
    expect(scanSource('<h4>About the City</h4>')).toEqual(['About the City']);
    expect(scanSource('<input placeholder="Describe this place" />')).toEqual(['Describe this place']);
    expect(scanSource("showNotification('Saved to your trip')")).toEqual(['Saved to your trip']);
    expect(scanSource("<h4>{t('dest.about')}</h4>")).toEqual([]);
  });
});

describe('Arabic strings use no Latin letters (MSJ-205)', () => {
  // Names a licence or a sign-in button requires. The brand is جول in Arabic (owner choice, MSJ-335).
  const ALLOWED = /OpenStreetMap|CARTO|Google|\{[a-z]+\}/g;
  const src = fs.readFileSync('services/i18n.ar.ts', 'utf8');
  const ar = src.slice(src.indexOf('const ar'));
  const block = ar.slice(0, ar.indexOf('\n};'));
  const values = [...block.matchAll(/'([a-zA-Z0-9_.]+)':\s*'((?:[^'\\]|\\.)*)'/g)];

  it('uses the Arabic brand name جول, never the Latin one (MSJ-335)', () => {
    expect(block).not.toContain('Morocco AI Tour');
    expect(values.filter(([, , v]) => v.includes('جول')).length).toBeGreaterThanOrEqual(10);
  });

  it('every Arabic string is free of Latin letters outside the allow-list', () => {
    expect(values.length).toBeGreaterThan(500);
    const latin = values.filter(([, , v]) => /[A-Za-z]/.test(v.replace(ALLOWED, ''))).map(([, k, v]) => `${k}: ${v}`);
    expect(latin).toEqual([]);
  });
});

describe('footer and bazaar promise only what exists (MSJ-205)', () => {
  // These claims had no feature or data behind them: payouts, tree planting, seller analytics, payments.
  const UNBACKED = /zero[- ]leakage|trees? (?:needed|are directly planted)|\$3 per tree|analytics dashboard|direct booking tools|micro-transactions|verified artisan|ancestral techniques passed down/i;
  it.each(['components/Footer.tsx', 'components/BrowseStalls.tsx', 'services/i18n.ts', 'services/i18n.fr.ts', 'services/i18n.ar.ts'])('%s has no unbacked claim', (file) => {
    expect(fs.readFileSync(file, 'utf8').match(UNBACKED)).toBeNull();
  });
});
