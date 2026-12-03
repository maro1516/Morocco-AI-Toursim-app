import { describe, it, expect } from 'vitest';
import { nameKey, thingsToSee } from '../scripts/content.mjs';

describe('content helpers (MSJ-169)', () => {
  it('treats French and English names of one place as the same', () => {
    expect(nameKey('Jardin Majorelle')).toBe(nameKey('Majorelle Garden'));
    expect(nameKey('Fès el-Bali')).toBe(nameKey('Fes El Bali'));
    expect(nameKey('Bahia Palace')).not.toBe(nameKey('Badi Palace'));
  });
  it('lists each thing to see once', () => {
    const city = { highlights: ['Erg Chebbi Dunes', 'Majorelle Garden'], places: [
      { name: 'Erg Chebbi Dunes', category: 'Landmark' }, { name: 'Jardin Majorelle', category: 'Landmark' },
      { name: 'Koutoubia Mosque', category: 'Landmark' }, { name: 'Desert camp', category: 'Hotel' }] };
    expect(thingsToSee(city)).toEqual(['Erg Chebbi Dunes', 'Majorelle Garden', 'Koutoubia Mosque']);
  });
});
