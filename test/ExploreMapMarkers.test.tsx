// MSJ-267: when the live city list replaces the bundled one, an answer computed earlier holds the old
// city objects. Markers must be matched by id, so each city is drawn once.
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';

vi.mock('../components/map/MapKit', () => ({
  BaseTiles: () => null, FitToPoints: () => null, MOROCCO_CENTER: [29.5, -8.5], MOROCCO_ZOOM: 5,
}));
vi.mock('../components/map/RouteAnimation', () => ({ DrawnRoute: () => null, StopPins: () => null, stopsFrom: () => [] }));
vi.mock('react-leaflet', () => ({
  MapContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  Marker: ({ title }: { title: string }) => <span data-testid="marker">{title}</span>,
}));
// Every render gets fresh copies of the cities, as after the live Supabase list loads.
vi.mock('../services/cityService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/cityService')>();
  return { ...actual, useCities: () => actual.getCities().map((c) => ({ ...c })) };
});

import ExploreMap from '../components/organisms/ExploreMap';

describe('ExploreMap markers (MSJ-267)', () => {
  it('draws each answered city once after the city objects are replaced', () => {
    render(<ExploreMap />);
    fireEvent.change(screen.getByLabelText('Ask the map'), { target: { value: 'beaches near Agadir' } });
    fireEvent.click(screen.getByRole('button', { name: 'Show on map' }));
    const titles = screen.getAllByTestId('marker').map((m) => m.textContent);
    expect(titles.length).toBeGreaterThan(0);
    expect(new Set(titles).size).toBe(titles.length);
  });
});
