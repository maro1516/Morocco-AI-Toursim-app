import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import type { Stop } from '../components/map/RouteAnimation';

// Fake Leaflet map: records moves and lets the test fire 'moveend' by hand.
const listeners: Record<string, (() => void)[]> = {};
const fake = {
  flyTo: vi.fn((..._args: unknown[]) => {}),
  flyToBounds: vi.fn((..._args: unknown[]) => {}),
  fitBounds: vi.fn((..._args: unknown[]) => {}),
  stop: vi.fn(),
  once: vi.fn((ev: string, fn: () => void) => { (listeners[ev] ||= []).push(fn); }),
  off: vi.fn((ev: string, fn: () => void) => { listeners[ev] = (listeners[ev] || []).filter((f) => f !== fn); }),
};
vi.mock('react-leaflet', () => ({ useMap: () => fake }));

import { TripFlyover, reducedMotion } from '../components/map/TripFlyover';

const stops: Stop[] = [
  { location: 'Fès', lat: 34.03, lng: -5.0, days: [1] },
  { location: 'Merzouga', lat: 31.1, lng: -4.0, days: [2] },
];
const fireMoveEnd = () => { const fns = listeners.moveend || []; listeners.moveend = []; fns.forEach((f) => f()); };

function setReduced(on: boolean) {
  window.matchMedia = vi.fn().mockImplementation((q: string) => ({
    matches: on && q.includes('reduce'), media: q, onchange: null,
    addListener: vi.fn(), removeListener: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn(),
  })) as unknown as typeof window.matchMedia;
}

describe('TripFlyover (MSJ-330)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    for (const k of Object.keys(listeners)) delete listeners[k];
    vi.clearAllMocks();
    setReduced(false);
  });
  afterEach(() => { vi.useRealTimers(); });

  it('does nothing while not playing', () => {
    render(<TripFlyover stops={stops} playing={false} onDone={() => {}} />);
    expect(fake.flyTo).not.toHaveBeenCalled();
  });

  it('flies to each stop in order, then back to the whole route, and reports done', () => {
    const onDone = vi.fn();
    render(<TripFlyover stops={stops} playing onDone={onDone} />);
    expect(fake.flyTo).toHaveBeenCalledTimes(1);
    expect(fake.flyTo.mock.calls[0][0]).toEqual([34.03, -5.0]);
    fireMoveEnd();
    vi.advanceTimersByTime(1200);
    expect(fake.flyTo).toHaveBeenCalledTimes(2);
    expect(fake.flyTo.mock.calls[1][0]).toEqual([31.1, -4.0]);
    fireMoveEnd();
    vi.advanceTimersByTime(1200);
    expect(fake.flyToBounds).toHaveBeenCalledTimes(1);
    expect(onDone).not.toHaveBeenCalled();
    fireMoveEnd();
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('cancels pending moves when unmounted or stopped', () => {
    const onDone = vi.fn();
    const { unmount } = render(<TripFlyover stops={stops} playing onDone={onDone} />);
    unmount();
    expect(fake.stop).toHaveBeenCalled();
    fireMoveEnd();
    vi.advanceTimersByTime(5000);
    expect(fake.flyTo).toHaveBeenCalledTimes(1);
    expect(onDone).not.toHaveBeenCalled();
  });

  it('under reduced motion jumps to the whole route at once', () => {
    setReduced(true);
    expect(reducedMotion()).toBe(true);
    const onDone = vi.fn();
    render(<TripFlyover stops={stops} playing onDone={onDone} />);
    expect(fake.flyTo).not.toHaveBeenCalled();
    expect(fake.fitBounds).toHaveBeenCalledTimes(1);
    expect(onDone).toHaveBeenCalledTimes(1);
  });
});
