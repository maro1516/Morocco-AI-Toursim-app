import { describe, it, expect } from 'vitest';
import { STORY_SIZE, STORY_MAX_LINES, storyThemeFor, stopLines } from '../services/storyCard';
import { project } from '../services/postcard';
import type { Stop } from '../components/map/RouteAnimation';

const stop = (location: string, lat: number, lng: number, days: number[]): Stop => ({ location, lat, lng, days } as Stop);
const stops = [
  stop('Marrakech', 31.63, -8.0, [1, 2]), stop('Imlil & Toubkal', 31.14, -7.92, [3]),
  stop('Ifrane', 33.52, -5.11, [4]), stop('Essaouira', 31.51, -9.77, [5]),
  stop('Merzouga', 31.1, -4.0, [6]), stop('Agadir', 30.42, -9.6, [7]),
];

describe('story card (MSJ-343)', () => {
  it('is a 9:16 story, 1080×1920', () => {
    expect(STORY_SIZE).toEqual({ w: 1080, h: 1920 });
    expect(STORY_SIZE.w / STORY_SIZE.h).toBeCloseTo(9 / 16, 3);
  });
  it('mood decides the look first, then the route', () => {
    const snow = storyThemeFor('y-snow', stops);
    const night = storyThemeFor('y-nights', stops);
    expect(snow.from).not.toBe(night.from);
    expect(storyThemeFor('y-beach', stops).to).toBe('#2F7C9A');
    expect(storyThemeFor(null, [stop('Merzouga', 31.1, -4, [1])]).to).toBe('#C65B39');
  });
  it('lists at most 5 real stops with their days', () => {
    const lines = stopLines(stops, 'Day');
    expect(lines).toHaveLength(STORY_MAX_LINES);
    expect(lines[0]).toBe('1. Marrakech · Day 1–2');
    expect(lines[1]).toBe('2. Imlil & Toubkal · Day 3');
  });
  it('the route sketch stays inside the story safe zone (250 px clear top and bottom)', () => {
    const box = { x: 130, y: 640, w: STORY_SIZE.w - 260, h: 640 };
    for (const p of project(stops, box)) {
      expect(p.y).toBeGreaterThanOrEqual(250);
      expect(p.y).toBeLessThanOrEqual(STORY_SIZE.h - 250);
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThanOrEqual(STORY_SIZE.w);
    }
  });
});
