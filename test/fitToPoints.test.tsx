import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';

// Fake Leaflet map: records how FitToPoints moves it.
const fake = {
  setView: vi.fn((..._args: unknown[]) => {}),
  fitBounds: vi.fn((..._args: unknown[]) => {}),
};
vi.mock('react-leaflet', () => ({ useMap: () => fake, TileLayer: () => null }));

import { FitToPoints } from '../components/map/MapKit';

describe('FitToPoints (MSJ-505)', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('jumps on the first fit, so leaving the page right away never leaves a zoom animation on a removed map', () => {
    render(<FitToPoints points={[[34.03, -5.0], [31.1, -4.0]]} />);
    expect(fake.fitBounds).toHaveBeenCalledTimes(1);
    expect(fake.fitBounds.mock.calls[0][1]).toMatchObject({ animate: false });
  });

  it('animates later fits when the points change', () => {
    const { rerender } = render(<FitToPoints points={[[34.03, -5.0]]} />);
    expect(fake.setView.mock.calls[0][2]).toEqual({ animate: false });
    rerender(<FitToPoints points={[[31.63, -8.0]]} />);
    expect(fake.setView.mock.calls[1][2]).toEqual({ animate: true });
  });
});
