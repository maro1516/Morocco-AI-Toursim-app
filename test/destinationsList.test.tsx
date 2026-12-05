import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within, act } from '@testing-library/react';
import React from 'react';
import { Destinations } from '../components/Destinations';
import { useRoadmap, setRoadmapState } from '../hooks/useRoadmap';
import { applyPlaceFilters, placeFilterCounts, typeOf, CITY_TYPES } from '../services/cityFilters';
import morocco from '../data/morocco.json';

// The map is tested on its own (ExploreMap.test.tsx); here a stub keeps Leaflet out of jsdom.
vi.mock('../components/organisms/ExploreMap', () => ({
  default: () => <div id="trip-route" tabIndex={-1}>route</div>,
}));

const cities = morocco as any[];

/** Destinations wired to the shared trip, as App does. */
const Page: React.FC = () => {
  const { roadmap, addToRoadmap, removeFromRoadmap } = useRoadmap();
  return <Destinations standalone roadmap={roadmap} onAddToRoadmap={addToRoadmap} onRemoveFromRoadmap={removeFromRoadmap} onAddToReservations={() => {}} />;
};

describe('Destinations: one city list with filters (MSJ-307)', () => {
  beforeEach(() => act(() => setRoadmapState([])));

  it('shows 12 cards first, then "Show all 40 destinations" (page under 8 phone screens)', () => {
    render(<Page />);
    const grid = document.getElementById('dest-grid')!;
    expect(grid.children).toHaveLength(12);
    fireEvent.click(screen.getByRole('button', { name: `Show all ${cities.length} destinations` }));
    expect(grid.children).toHaveLength(cities.length);
  });

  it('no city appears twice: the grid is the only list of city names', () => {
    render(<Page />);
    fireEvent.click(screen.getByRole('button', { name: /Show all/ }));
    for (const name of ['Marrakech', 'Dakhla', 'Ifrane']) {
      expect(screen.getAllByRole('heading', { name })).toHaveLength(1);
    }
  });

  it('type chips show counts and filter the grid', () => {
    render(<Page />);
    const filters = screen.getByRole('group', { name: 'Type of place' });
    const desert = within(filters).getByRole('button', { name: /^Desert \d+$/ });
    const n = cities.filter((c) => c.category === 'Desert').length;
    expect(desert).toHaveTextContent(String(n));
    fireEvent.click(desert);
    expect(desert).toHaveAttribute('aria-pressed', 'true');
    expect(document.getElementById('dest-grid')!.children).toHaveLength(Math.min(n, 12));
    expect(screen.getByText(`Showing ${Math.min(n, 12)} of ${n} destinations`)).toBeInTheDocument();
  });

  it('sticky "Your trip" bar appears after the first add and counts cities; hidden when empty', () => {
    render(<Page />);
    expect(document.querySelector('[data-trip-bar]')).toBeNull();
    const grid = document.getElementById('dest-grid')!;
    fireEvent.click(within(grid).getByRole('button', { name: /Add to trip: Fès/ }));
    expect(screen.getByText('Your trip: 1 city')).toBeInTheDocument();
    fireEvent.click(within(grid).getByRole('button', { name: /Add to trip: Marrakech/ }));
    expect(screen.getByText('Your trip: 2 cities')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /See route/ })).toBeInTheDocument();
  });

  it('no empty "Budget:" label on cards without a budget (Meknès)', () => {
    render(<Page />);
    const card = screen.getByRole('heading', { name: 'Meknès' }).closest('div.group')!;
    expect(card.textContent).not.toMatch(/Budget:/);
  });
});

describe('city filters (MSJ-307, reused by MSJ-209)', () => {
  it('every destination has a type, and type counts add up to the total', () => {
    expect(cities.filter((c) => !typeOf(c)).map((c) => c.name)).toEqual([]);
    const counts = placeFilterCounts(cities, { type: '', region: '' });
    expect(CITY_TYPES.reduce((s, t) => s + counts.types[t], 0)).toBe(cities.length);
    expect(counts.all).toBe(cities.length);
  });

  it('counts are faceted: type counts follow the chosen region', () => {
    const region = 'Drâa-Tafilalet';
    const counts = placeFilterCounts(cities, { type: '', region });
    expect(CITY_TYPES.reduce((s, t) => s + counts.types[t], 0)).toBe(cities.filter((c) => c.region === region).length);
    expect(applyPlaceFilters(cities, { type: 'desert', region }).length).toBe(counts.types.desert);
  });
});
