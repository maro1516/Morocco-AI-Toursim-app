// Five UX fixes found on the live site (Dec 2026): planner season, planner header, dead-end day links,
// English toasts in the planner, and a hero slideshow that could not be paused (WCAG 2.2.2).
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, act, within } from '@testing-library/react';
import React, { useEffect } from 'react';
import fs from 'node:fs';
import { tripSeason } from '../components/ItineraryGenerator';
import { buildCatalog, cityHasListings } from '../services/catalog';
import { HeroCarousel } from '../components/HeroCarousel';
import { PlannerWorkspace } from '../components/PlannerWorkspace';
import morocco from '../data/morocco.json';

vi.mock('../components/ItineraryGenerator', async (orig) => ({
  ...(await orig<typeof import('../components/ItineraryGenerator')>()),
  ItineraryGenerator: ({ onPlanCities }: { onPlanCities?: (c: string[]) => void }) => {
    useEffect(() => { onPlanCities?.(['Tétouan', 'Fès']); }, []); // eslint-disable-line react-hooks/exhaustive-deps
    return <div>plan</div>;
  },
}));
vi.mock('../components/TourBuilder', () => ({ TourBuilder: () => <div>builder</div> }));

afterEach(() => { vi.useRealTimers(); });

describe('planner season follows the trip dates', () => {
  it('uses the start date when one is set', () => {
    expect(tripSeason('2026-12-20')).toBe('winter');
    expect(tripSeason('2027-04-02')).toBe('spring');
    expect(tripSeason('2027-07-15')).toBe('summer');
    expect(tripSeason('2027-10-01')).toBe('autumn');
  });
  it('falls back to today, never to a fixed "spring"', () => {
    expect(tripSeason('', new Date(2026, 11, 11))).toBe('winter');
    expect(tripSeason('not a date', new Date(2026, 6, 1))).toBe('summer');
  });
  it('the planner no longer hard-codes the season or shows it untranslated', () => {
    const src = fs.readFileSync('components/ItineraryGenerator.tsx', 'utf8');
    expect(src).not.toMatch(/useState<'spring'/);
    expect(src).toMatch(/map\.season\.\$\{season\}/);
  });
});

describe('day links only point at pages that list something', () => {
  const items = buildCatalog(morocco as never);
  it('knows which cities have riads and listings', () => {
    expect(cityHasListings(items, 'Fès', 'riads')).toBe(true);
    expect(cityHasListings(items, 'Fes')).toBe(true);
    expect(cityHasListings(items, 'Tétouan', 'riads')).toBe(false);
    expect(cityHasListings(items, 'Tétouan')).toBe(false);
    expect(cityHasListings(items, '')).toBe(false);
  });
  it('the planner gates both links and hides an empty local tip', () => {
    const src = fs.readFileSync('components/ItineraryGenerator.tsx', 'utf8');
    expect(src).toMatch(/cityHasListings\(catalog, item\.location, 'riads'\) && \(/);
    expect(src).toMatch(/item\.tips\?\.trim\(\) && \(/);
  });
});

describe('planner messages follow the site language', () => {
  it('adding or removing a city no longer shows English text', () => {
    const src = fs.readFileSync('components/ItineraryGenerator.tsx', 'utf8');
    expect(src).not.toMatch(/to your roadmap\./);
    expect(src).toMatch(/ft\('planner\.destAdded'/);
    expect(src).toMatch(/ft\('planner\.destRemoved'/);
    expect(src).toMatch(/planner\.style\.\$\{style\}/);
  });
});

describe('planner header shows the plan on screen', () => {
  it('lists the plan cities instead of "No cities yet"', async () => {
    window.history.replaceState(null, '', '/planner');
    render(<PlannerWorkspace roadmap={[]} onUpdateRoadmap={() => {}} />);
    await screen.findByText('plan');
    const header = document.querySelector('[data-planner-header]') as HTMLElement;
    expect(await within(header).findByText('Tétouan')).toBeDefined();
    expect(within(header).getByText('from the plan below')).toBeDefined();
    expect(within(header).queryByText(/No cities yet/)).toBeNull();
  });
  it('still says "No cities yet" in the day-by-day builder', async () => {
    window.history.replaceState(null, '', '/planner?mode=builder');
    render(<PlannerWorkspace roadmap={[]} onUpdateRoadmap={() => {}} />);
    await screen.findByText('builder');
    expect(screen.getByText(/No cities yet/)).toBeDefined();
  });
});

describe('hero slideshow can be paused (WCAG 2.2.2)', () => {
  const currentDot = () => screen.getAllByRole('button', { name: /^Show / }).findIndex((b) => b.getAttribute('aria-current') === 'true');

  it('has a pause button that stops the photos moving', () => {
    vi.useFakeTimers();
    render(<HeroCarousel setActiveTab={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Pause the slideshow' }));
    expect(screen.getByRole('button', { name: 'Play the slideshow' })).toBeDefined();
    act(() => { vi.advanceTimersByTime(20000); });
    expect(currentDot()).toBe(0);
  });
  it('keeps moving when nobody touches it, and stops once a photo is picked', () => {
    vi.useFakeTimers();
    render(<HeroCarousel setActiveTab={() => {}} />);
    act(() => { vi.advanceTimersByTime(6100); });
    expect(currentDot()).toBe(1);
    fireEvent.click(screen.getAllByRole('button', { name: /^Show / })[0]);
    act(() => { vi.advanceTimersByTime(20000); });
    expect(currentDot()).toBe(0);
    expect(screen.getByRole('button', { name: 'Play the slideshow' })).toBeDefined();
  });
  it('holds still while the pointer is on it', () => {
    vi.useFakeTimers();
    render(<HeroCarousel setActiveTab={() => {}} />);
    const section = screen.getByRole('heading', { level: 1 }).closest('section') as HTMLElement;
    fireEvent.mouseEnter(section);
    act(() => { vi.advanceTimersByTime(20000); });
    expect(currentDot()).toBe(0);
    fireEvent.mouseLeave(section);
    act(() => { vi.advanceTimersByTime(6100); });
    expect(currentDot()).toBe(1);
  });
});
