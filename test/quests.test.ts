import { describe, it, expect } from 'vitest';
import { computeQuests } from '../services/quests';

const q = (placeIds: string[] = [], hasSaharaPack = false) => Object.fromEntries(computeQuests({ placeIds, hasSaharaPack }).map((x) => [x.id, x]));

describe('MSJ-356 computeQuests', () => {
  it('lists the five quests, all at zero for a new visitor', () => {
    const all = computeQuests({ placeIds: [], hasSaharaPack: false });
    expect(all.map((x) => x.id)).toEqual(['blue-pearl', 'imperial', 'dunes', 'atlantic', 'high-atlas']);
    expect(all.every((x) => x.done === 0 && !x.complete)).toBe(true);
    expect(all.map((x) => x.total)).toEqual([1, 4, 1, 1, 1]);
  });

  it('single-place quests complete on that place and point at it until then', () => {
    expect(q()['blue-pearl']).toMatchObject({ complete: false, nextPlaceId: 'chf-03' });
    expect(q(['chf-03'])['blue-pearl']).toMatchObject({ done: 1, total: 1, complete: true, nextPlaceId: null });
    expect(q()['high-atlas'].nextPlaceId).toBe('iml-19');
    expect(q(['iml-19'])['high-atlas'].complete).toBe(true);
  });

  it('imperial cities needs all four, in any order, and points at the first one missing', () => {
    expect(q()['imperial'].nextPlaceId).toBe('fes-02');
    const two = q(['rab-06', 'fes-02'])['imperial'];
    expect(two).toMatchObject({ done: 2, total: 4, complete: false, nextPlaceId: 'mek-11' });
    expect(q(['mar-01', 'rab-06', 'mek-11', 'fes-02'])['imperial']).toMatchObject({ done: 4, complete: true, nextPlaceId: null });
  });

  it('atlantic needs any one of Essaouira, Agadir, Taghazout and does not count two twice', () => {
    expect(q()['atlantic'].nextPlaceId).toBe('ess-05');
    expect(q(['tgz-30'])['atlantic']).toMatchObject({ done: 1, total: 1, complete: true });
    expect(q(['ess-05', 'aga-09', 'tgz-30'])['atlantic']).toMatchObject({ done: 1, total: 1, complete: true });
  });

  it('dunes follows the Sahara pack only and has no place to save', () => {
    expect(q()['dunes']).toMatchObject({ done: 0, complete: false, nextPlaceId: null });
    expect(q([], true)['dunes']).toMatchObject({ done: 1, complete: true });
    expect(q(['mer-04'])['dunes'].complete).toBe(false);
  });

  it('ignores duplicates and unknown ids, and never goes down when more is added', () => {
    expect(q(['fes-02', 'fes-02', 'zzz'])['imperial'].done).toBe(1);
    const before = q(['fes-02'])['imperial'].done;
    expect(q(['fes-02', 'rab-06'])['imperial'].done).toBeGreaterThanOrEqual(before);
  });
});
