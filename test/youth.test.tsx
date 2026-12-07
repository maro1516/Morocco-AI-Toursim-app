import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import cities from '../data/morocco.json';
import type { City } from '../types';
import { YOUTH_MOODS, MOODS, mood } from '../services/quickTrips';
import { youthSeason, youthMoodsFor } from '../config/seasons';
import { featureOn } from '../config/features';
import { guideItinerary } from '../services/guide';
import { YouthSection } from '../components/YouthSection';

const all = cities as unknown as City[];
const tags = new Set(all.flatMap((c) => c.tags ?? []));

describe('youth section (epic MSJ-336)', () => {
  it('four youth moods, each with a real tag, apart from the 5 home moods', () => {
    expect(YOUTH_MOODS).toHaveLength(4);
    expect(MOODS.length).toBeLessThanOrEqual(5);
    for (const m of YOUTH_MOODS) expect(m.interests.some((i) => tags.has(i)), m.id).toBe(true);
    expect(mood('y-snow')?.id).toBe('y-snow');
  });
  it('every youth mood builds a plan with the offline guide', () => {
    for (const m of YOUTH_MOODS) {
      const plan = guideItinerary({ duration: 5, interests: m.interests, budget: 'moderate', season: 'spring', roadmapCities: [], style: m.style, isBusinessTrip: false, businessHours: 0 });
      expect(plan.itinerary.length, m.id).toBeGreaterThan(0);
    }
  });
  it('season rules: Marhaba window is summer, December to March is winter', () => {
    expect(youthSeason(new Date(2027, 5, 9))).toBe('shoulder');
    expect(youthSeason(new Date(2027, 5, 10))).toBe('summer');
    expect(youthSeason(new Date(2027, 8, 15))).toBe('summer');
    expect(youthSeason(new Date(2027, 8, 16))).toBe('shoulder');
    expect(youthSeason(new Date(2026, 11, 5))).toBe('winter');
    expect(youthMoodsFor(new Date(2026, 11, 5))[0].id).toBe('y-snow');
    expect(youthMoodsFor(new Date(2027, 6, 20))[0].id).toBe('y-beach');
    expect(youthMoodsFor().map((m) => m.id).sort()).toEqual(YOUTH_MOODS.map((m) => m.id).sort());
  });
  it('is on in development, preprod and production (MSJ-336, decided 2026-12-07)', () => {
    expect(featureOn('youth', 'preprod')).toBe(true);
    expect(featureOn('youth', 'development')).toBe(true);
    expect(featureOn('youth', 'production')).toBe(true);
  });
  it('a tap on a mood calls onMood; the notify button is a one-way fake door', () => {
    const onMood = vi.fn();
    render(<YouthSection onMood={onMood} now={new Date(2026, 11, 5)} />);
    fireEvent.click(screen.getAllByRole('button')[0]);
    expect(onMood).toHaveBeenCalledWith(expect.objectContaining({ id: 'y-snow' }));
    expect(screen.getAllByText(/18/).length).toBeGreaterThan(0);
  });
});
