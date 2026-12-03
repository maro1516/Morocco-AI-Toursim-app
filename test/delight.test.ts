import { describe, it, expect, beforeEach } from 'vitest';
import cities from '../data/morocco.json';
import type { City } from '../types';
import { computeStamps, formatMoroccoTime, moroccoTime, newlyUnlocked, periodOf } from '../services/delight';
import { project, themeFor } from '../services/postcard';

const all = cities as unknown as City[];
const label = (k: string) => k;

describe('live Morocco clock (MSJ-247)', () => {
  it('reads the time in Morocco, not the device zone', () => {
    // 2026-12-03 18:40 UTC = 18:40 in Casablanca (UTC+0 in winter outside Ramadan rules).
    const t = moroccoTime(new Date('2026-12-03T18:40:00Z'))!;
    expect(t).toEqual({ hour: 18, minute: 40 });
  });
  it('maps hours to parts of the day', () => {
    expect([6, 11, 12, 16, 17, 21, 22, 3].map(periodOf)).toEqual(['morning', 'morning', 'afternoon', 'afternoon', 'evening', 'evening', 'night', 'night']);
  });
  it('formats the time per language', () => {
    const d = new Date('2026-12-03T18:40:00Z');
    expect(formatMoroccoTime(d, 'en')).toMatch(/6:40\s?(PM|pm)/);
    expect(formatMoroccoTime(d, 'fr')).toMatch(/18[:h]40/);
  });
});

describe('passport stamps (MSJ-245)', () => {
  beforeEach(() => localStorage.clear());
  const none = { roadmapIds: [], savedTripLocations: [], hasPlanned: false, hasSaharaPack: false, hasSavedTrip: false };
  it('one stamp per region in the data plus 3 specials, all locked at first', () => {
    const regions = new Set(all.map((c) => c.region)).size;
    const s = computeStamps(none, all, label);
    expect(s).toHaveLength(regions + 3);
    expect(s.every((x) => !x.unlocked)).toBe(true);
  });
  it('unlocks regions only from the traveller\'s own saves and trips', () => {
    const fes = all.find((c) => c.name === 'Fès')!;
    const s = computeStamps({ ...none, roadmapIds: [fes.id], savedTripLocations: ['Essaouira'], hasPlanned: true }, all, label);
    const on = s.filter((x) => x.unlocked).map((x) => x.id);
    expect(on).toEqual(expect.arrayContaining(['region:Fès-Meknès', 'region:Marrakech-Safi', 'first-plan']));
    expect(on).toHaveLength(3);
  });
  it('celebrates only stamps that are new since last time', () => {
    const fes = all.find((c) => c.name === 'Fès')!;
    const s1 = computeStamps({ ...none, roadmapIds: [fes.id] }, all, label);
    expect(newlyUnlocked(s1)).toEqual(['region:Fès-Meknès']);
    expect(newlyUnlocked(s1)).toEqual([]);
  });
});

describe('postcard (MSJ-244)', () => {
  const stop = (location: string, lat: number, lng: number) => ({ location, lat, lng, days: [1] });
  it('picks a style from where the trip goes', () => {
    expect(themeFor([stop('Marrakech', 31.6, -8), stop('Merzouga', 31.1, -4)])).toBe('desert');
    expect(themeFor([stop('Marrakech', 31.6, -8), stop('Essaouira', 31.5, -9.8)])).toBe('ocean');
    expect(themeFor([stop('Fès', 34, -5), stop('Meknès', 33.9, -5.5)])).toBe('medina');
  });
  it('projects stops inside the box with north up', () => {
    const box = { x: 100, y: 100, w: 800, h: 600 };
    const pts = project([stop('Tangier', 35.77, -5.8), stop('Marrakech', 31.63, -8.0)], box);
    for (const p of pts) {
      expect(p.x).toBeGreaterThanOrEqual(box.x); expect(p.x).toBeLessThanOrEqual(box.x + box.w);
      expect(p.y).toBeGreaterThanOrEqual(box.y); expect(p.y).toBeLessThanOrEqual(box.y + box.h);
    }
    expect(pts[0].y).toBeLessThan(pts[1].y); // Tangier is north of Marrakech
    expect(pts[0].x).toBeGreaterThan(pts[1].x); // and east of it
  });
});
