import { describe, it, expect } from 'vitest';
import { tileSource } from '../services/mapTiles';

// MSJ-505: CARTO draws "API KEY REQUIRED" over every tile without a key, so a map without a
// key must fall back to OpenStreetMap instead of showing an empty, watermarked map.
describe('map tile source', () => {
  it('uses OpenStreetMap when no CARTO key is set', () => {
    const src = tileSource('');
    expect(src.url).toBe('https://tile.openstreetmap.org/{z}/{x}/{y}.png');
    expect(src.attribution).toContain('OpenStreetMap');
    expect(src.attribution).not.toContain('CARTO');
  });

  it('adds the key to the CARTO URL when one is set', () => {
    const src = tileSource('abc_123');
    expect(src.url.startsWith('https://basemaps.cartocdn.com/rastertiles/voyager/')).toBe(true);
    expect(src.url.endsWith('?key=abc_123')).toBe(true);
    expect(src.attribution).toContain('CARTO');
  });

  it('drops spaces pasted into the key, which CARTO would reject', () => {
    expect(tileSource(' abc 1 23\n').url.endsWith('?key=abc123')).toBe(true);
    expect(tileSource('   ').url).toBe('https://tile.openstreetmap.org/{z}/{x}/{y}.png');
  });
});
