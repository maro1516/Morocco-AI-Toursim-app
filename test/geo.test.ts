import { describe, expect, it } from 'vitest';
import { km, nearestTo } from '../services/geo';

describe('geo', () => {
  it('measures straight-line distance (Marrakech to Fès is about 400 km)', () => {
    const d = km({ lat: 31.6295, lng: -7.9811 }, { lat: 34.0181, lng: -5.0078 });
    expect(d).toBeGreaterThan(380);
    expect(d).toBeLessThan(420);
  });
  it('returns the closest places, skipping itself and places without coordinates', () => {
    const a = { id: 'a', coordinates: { lat: 0, lng: 0 } };
    const all = [a, { id: 'far', coordinates: { lat: 0, lng: 2 } }, { id: 'near', coordinates: { lat: 0, lng: 1 } }, { id: 'none' }];
    expect(nearestTo(a, all, 5).map((x) => x.place.id)).toEqual(['near', 'far']);
    expect(nearestTo({ id: 'x' }, all)).toEqual([]);
  });
});
