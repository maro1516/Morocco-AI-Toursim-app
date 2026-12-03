import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { QuickStart } from '../components/QuickStart';
import { DarijaCard, PHRASES, phraseIndexFor } from '../components/DarijaCard';
import { stopsFrom, dayLabel } from '../components/map/RouteAnimation';
import { READY_TRIPS, MOODS } from '../services/quickTrips';

describe('QuickStart (MSJ-238/239/241)', () => {
  const handlers = () => ({ onMood: vi.fn(), onTrip: vi.fn(), onBuildNow: vi.fn(), onPlanCity: vi.fn() });
  beforeEach(() => sessionStorage.clear());

  it('offers at most 5 moods, 3 ready trips and one primary action', () => {
    render(<QuickStart {...handlers()} />);
    expect(screen.getAllByRole('button', { name: /Build a 7-day trip for/ })).toHaveLength(MOODS.length);
    expect(MOODS.length).toBeLessThanOrEqual(5);
    expect(screen.getAllByRole('button', { name: /Plan this trip/ })).toHaveLength(READY_TRIPS.length);
    expect(screen.getAllByRole('button', { name: /Build my trip now/ })).toHaveLength(1);
  });

  it('one tap on a mood, a ready trip or Build now calls the right action', () => {
    const h = handlers();
    render(<QuickStart {...h} />);
    fireEvent.click(screen.getByRole('button', { name: /Build a 7-day trip for Dunes/ }));
    expect(h.onMood).toHaveBeenCalledWith(expect.objectContaining({ id: 'dunes' }));
    fireEvent.click(screen.getByRole('button', { name: /7 days: the imperial cities/ }));
    expect(h.onTrip).toHaveBeenCalledWith(expect.objectContaining({ id: 'imperial-7' }));
    fireEvent.click(screen.getByRole('button', { name: /Build my trip now/ }));
    expect(h.onBuildNow).toHaveBeenCalled();
  });

  it('Surprise me reveals a real destination and Plan it hands it over', () => {
    const h = handlers();
    render(<QuickStart {...h} />);
    fireEvent.click(screen.getByRole('button', { name: 'Surprise me' }));
    const card = screen.getByRole('status');
    expect(card.textContent).toMatch(/How about/);
    fireEvent.click(screen.getByRole('button', { name: /Plan it/ }));
    expect(h.onPlanCity).toHaveBeenCalledWith(expect.objectContaining({ name: expect.any(String), image: expect.any(String) }));
    fireEvent.click(screen.getByRole('button', { name: 'Another one' }));
    expect(screen.getByRole('status')).toBeDefined();
  });

  it('disables the build actions while a trip is being built', () => {
    render(<QuickStart {...handlers()} busy />);
    expect((screen.getByRole('button', { name: /Build my trip now/ }) as HTMLButtonElement).disabled).toBe(true);
  });
});

describe('DarijaCard (MSJ-243)', () => {
  it('every phrase has Arabic script, transliteration, pronunciation and EN/FR meanings', () => {
    expect(PHRASES.length).toBeGreaterThanOrEqual(30);
    const ids = new Set<string>();
    for (const p of PHRASES) {
      expect(p.ar).toMatch(/[؀-ۿ]/);
      for (const k of ['latin', 'sound', 'en', 'fr'] as const) expect(p[k].trim().length, `${p.id}.${k}`).toBeGreaterThan(0);
      expect(ids.has(p.id)).toBe(false);
      ids.add(p.id);
    }
  });
  it('shows the phrase of the day and moves to the next one', () => {
    render(<DarijaCard />);
    const first = PHRASES[phraseIndexFor()];
    expect(screen.getByText(first.latin)).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Next word' }));
    expect(screen.getByText(PHRASES[(phraseIndexFor() + 1) % PHRASES.length].latin)).toBeDefined();
  });
  it('the phrase of the day is stable within a day', () => {
    expect(phraseIndexFor(new Date('2026-12-03T08:00:00Z'))).toBe(phraseIndexFor(new Date('2026-12-03T20:00:00Z')));
  });
});

describe('route animation helpers (MSJ-242)', () => {
  it('groups consecutive days in the same place and keeps travel order', () => {
    const stops = stopsFrom([
      { day: 1, location: 'Rabat', coordinates: { lat: 34, lng: -6.8 } },
      { day: 2, location: 'Rabat', coordinates: { lat: 34, lng: -6.8 } },
      { day: 3, location: 'Meknès', coordinates: { lat: 33.9, lng: -5.5 } },
      { day: 4, location: 'Fès' }, // no coordinates: skipped
      { day: 5, location: 'Fès', coordinates: { lat: 34, lng: -5 } },
    ]);
    expect(stops.map((s) => [s.location, dayLabel(s.days)])).toEqual([['Rabat', '1–2'], ['Meknès', '3'], ['Fès', '5']]);
  });
});
