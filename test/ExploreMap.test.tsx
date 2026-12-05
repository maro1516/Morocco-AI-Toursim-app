import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import React from 'react';

// Leaflet needs a real layout; the map shell is replaced by a plain box. The logic under test is ours.
vi.mock('../components/map/MapKit', () => ({
  BaseTiles: () => null,
  FitToPoints: () => null,
  MOROCCO_CENTER: [29.5, -8.5],
  MOROCCO_ZOOM: 5,
}));
vi.mock('../components/map/RouteAnimation', () => ({
  DrawnRoute: () => null,
  StopPins: () => null,
  stopsFrom: (items: { location: string; coordinates?: { lat: number; lng: number } }[]) =>
    items.filter((i) => i.coordinates).map((i) => ({ location: i.location, lat: i.coordinates!.lat, lng: i.coordinates!.lng, days: [1] })),
}));
vi.mock('../components/map/TripFlyover', () => ({ TripFlyover: () => null }));
vi.mock('react-leaflet', () => ({
  MapContainer: ({ children }: { children: React.ReactNode }) => <div data-testid="map">{children}</div>,
  Marker: () => null,
}));

import ExploreMap from '../components/organisms/ExploreMap';

describe('ExploreMap (offline guide, AI off)', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('answers a question from our guide and labels it', () => {
    render(<ExploreMap />);
    fireEvent.change(screen.getByLabelText('Ask the map'), { target: { value: 'beaches near Agadir' } });
    fireEvent.click(screen.getByRole('button', { name: 'Show on map' }));
    expect(screen.getByText(/From our guide/)).toBeTruthy();
    const list = screen.getByRole('list', { name: 'Interactive map of Morocco' });
    expect(within(list).getAllByRole('button').length).toBeGreaterThan(0);
  });

  it('shows the empty state for a question with no match', () => {
    render(<ExploreMap />);
    fireEvent.change(screen.getByLabelText('Ask the map'), { target: { value: 'moon base' } });
    fireEvent.click(screen.getByRole('button', { name: 'Show on map' }));
    expect(screen.getByText('No destinations match. Try another filter or question.')).toBeTruthy();
  });

  it('tap a city → guide card → add to my trip', () => {
    render(<ExploreMap />);
    fireEvent.click(screen.getByRole('button', { name: 'Surprise me' }));
    const card = screen.getByRole('article');
    fireEvent.click(within(card).getByRole('button', { name: 'Add to my trip' }));
    expect(within(card).getByRole('button', { name: 'In my trip' })).toBeTruthy();
    expect(JSON.parse(localStorage.getItem('mat_roadmap_v1') ?? '[]').length).toBe(1);
  });

  it('filters by region: the list narrows to that region only', () => {
    render(<ExploreMap />);
    const list = () => screen.getByRole('list', { name: 'Interactive map of Morocco' });
    const total = within(list()).getAllByRole('button').length;
    const select = screen.getByLabelText('Region') as HTMLSelectElement;
    const region = Array.from(select.options).map((o) => o.value).find((v) => v);
    fireEvent.change(select, { target: { value: region } });
    const narrowed = within(list()).getAllByRole('button').length;
    expect(narrowed).toBeGreaterThan(0);
    expect(narrowed).toBeLessThan(total);
  });
  it('runs a starter chip in one tap (MSJ-258)', () => {
    render(<ExploreMap />);
    fireEvent.click(screen.getByRole('button', { name: 'Desert' }));
    expect(screen.getByText(/From our guide/)).toBeTruthy();
    const list = screen.getByRole('list', { name: 'Interactive map of Morocco' });
    expect(within(list).getByRole('button', { name: 'Merzouga' })).toBeTruthy();
  });
});
