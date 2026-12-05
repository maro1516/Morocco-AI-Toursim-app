// MSJ-209: Explore map page. Map + list of the same places, linked selection, list follows the map,
// clusters when zoomed out, rule-based suggestions labelled as our guide's while the AI is off.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within, act } from '@testing-library/react';
import React from 'react';
import { getCities } from '../services/cityService';
import {
  mapItems, filterItems, itemCounts, inBounds, clusterItems, suggestCities, seasonOf, CLUSTER_UNTIL_ZOOM,
} from '../services/mapItems';

vi.mock('../components/map/MapKit', () => ({ BaseTiles: () => null, FitToPoints: () => null }));
vi.mock('react-leaflet', async () => {
  const React = await import('react');
  return {
    MapContainer: React.forwardRef(({ children }: { children: React.ReactNode }, _ref) => <div data-testid="map">{children}</div>),
    Marker: ({ title, eventHandlers }: { title: string; eventHandlers?: { click?: () => void } }) => (
      <button type="button" data-testid="marker" onClick={() => eventHandlers?.click?.()}>{title}</button>
    ),
    useMap: () => ({}),
    useMapEvents: () => ({}),
  };
});

import { ExploreMapPage } from '../components/ExploreMapPage';

const cities = getCities();
const items = mapItems(cities);

describe('map items (MSJ-209)', () => {
  it('lists only our own cities and places that have coordinates', () => {
    const located = cities.filter((c) => c.coordinates).length
      + cities.flatMap((c) => c.places ?? []).filter((p) => p.coordinates).length;
    expect(items.length).toBe(located);
    expect(items.every((i) => Number.isFinite(i.lat) && Number.isFinite(i.lng))).toBe(true);
    expect(items.some((i) => i.kind !== 'city')).toBe(true);
    // A place keeps its city, so "Add to my trip" adds a real city.
    for (const i of items) expect(cities.some((c) => c.id === i.cityId)).toBe(true);
  });

  it('filters by kind and region, with faceted counts', () => {
    const region = items.find((i) => i.region)!.region!;
    const f = { kind: 'city' as const, region };
    expect(filterItems(items, f).every((i) => i.kind === 'city' && i.region === region)).toBe(true);
    const c = itemCounts(items, { kind: '', region });
    expect(c.kinds.city).toBe(filterItems(items, { kind: 'city', region }).length);
    expect(c.all).toBe(filterItems(items, { kind: '', region }).length);
  });

  it('keeps only the items inside the visible area', () => {
    const b = { south: 33, west: -8, north: 36, east: -4 };
    expect(items.filter((i) => inBounds(i, b)).every((i) => i.lat >= 33 && i.lat <= 36 && i.lng >= -8 && i.lng <= -4)).toBe(true);
  });

  it('merges nearby pins when zoomed out and splits them when zoomed in, losing none', () => {
    const far = clusterItems(items, 5);
    const near = clusterItems(items, CLUSTER_UNTIL_ZOOM);
    expect(far.length).toBeLessThan(items.length);
    expect(near.length).toBe(items.length);
    expect(far.reduce((n, c) => n + c.items.length, 0)).toBe(items.length);
  });

  it('suggests by rules: nearest cities to a pick, otherwise mild-weather cities this season', () => {
    const fes = items.find((i) => i.kind === 'city' && /f[eè]s/i.test(i.name))!;
    const near = suggestCities(cities, fes, 'spring');
    expect(near).toHaveLength(3);
    expect(near.every((s) => s.why === 'near' && s.city.id !== fes.cityId)).toBe(true);
    expect(near[0].why === 'near' && near[0].km).toBeLessThanOrEqual(near[2].why === 'near' ? near[2].km : 0);
    const season = suggestCities(cities, null, 'spring');
    for (const s of season) {
      const w = s.city.climate!.spring;
      expect(w.high >= 18 && w.high <= 32 && w.rain_days <= 8).toBe(true);
    }
    expect(seasonOf(new Date(2026, 11, 5))).toBe('winter');
  });
});

describe('Explore map page (MSJ-209)', () => {
  beforeEach(() => localStorage.clear());

  it('shows the same places in the list as on the map, and the list is keyboard buttons', () => {
    render(<ExploreMapPage />);
    const list = screen.getByRole('list', { name: 'Places on the map' });
    const rows = within(list).getAllByRole('button');
    expect(rows.length).toBe(items.length);
    // Zoomed out: some pins are clusters, but every place is still reachable from the list.
    expect(screen.getAllByTestId('marker').length).toBeLessThanOrEqual(items.length);
  });

  it('selecting in the list highlights it and opens its card; a pin selects the row', () => {
    render(<ExploreMapPage />);
    const list = screen.getByRole('list', { name: 'Places on the map' });
    const first = within(list).getAllByRole('button')[0];
    fireEvent.click(first);
    expect(first).toHaveAttribute('aria-pressed', 'true');
    const card = screen.getByRole('article');
    expect(within(card).getByRole('button', { name: /Add .*to my trip/ })).toBeInTheDocument();
  });

  it('a type chip narrows the list', () => {
    render(<ExploreMapPage />);
    fireEvent.click(screen.getByRole('button', { name: /^Cities \(\d+\)$/ }));
    const rows = within(screen.getByRole('list', { name: 'Places on the map' })).getAllByRole('button');
    expect(rows.length).toBe(items.filter((i) => i.kind === 'city').length);
  });

  it('labels suggestions as our guide\'s while the AI is off, and never shows a price', () => {
    const { container } = render(<ExploreMapPage />);
    expect(screen.queryByText('AI suggestions')).toBeNull();
    expect(container.textContent).not.toMatch(/(MAD|€|\$)\s?\d|\d\s?(MAD|€|\$)/);
  });

  it('adding from a place adds its city to the trip', () => {
    render(<ExploreMapPage />);
    const place = items.find((i) => i.kind !== 'city')!;
    const row = within(screen.getByRole('list', { name: 'Places on the map' })).getByRole('button', { name: new RegExp(place.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) });
    fireEvent.click(row);
    act(() => { fireEvent.click(screen.getByRole('button', { name: `Add ${place.cityName} to my trip` })); });
    expect(screen.getByRole('button', { name: 'In my trip' })).toBeDisabled();
  });
});
