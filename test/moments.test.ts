import { describe, it, expect } from 'vitest';
import { computeMoments, type MomentInput, type SeenState } from '../services/moments';

const cur = (o: Partial<MomentInput> = {}): MomentInput => ({ rank: 'medina', completed: [], status: 'ready', citiesReady: true, ...o });

describe('MSJ-358 computeMoments', () => {
  it('records the first visit silently, even with existing progress (no burst)', () => {
    const r = computeMoments(null, cur({ rank: 'atlas', completed: ['blue-pearl', 'imperial'] }));
    expect(r.moments).toEqual([]);
    expect(r.next).toEqual({ rank: 'atlas', quests: ['blue-pearl', 'imperial'] });
    expect(r.changed).toBe(true);
  });

  it('never fires, and never saves, while loading, on error, or before the cities are ready', () => {
    const prev: SeenState = { rank: 'curious', quests: [] };
    for (const o of [{ status: 'loading' as const }, { status: 'error' as const }, { citiesReady: false }]) {
      const r = computeMoments(prev, cur({ ...o, rank: 'sahara', completed: ['dunes'] }));
      expect(r.moments).toEqual([]);
      expect(r.next).toBe(prev);
      expect(r.changed).toBe(false);
    }
    expect(computeMoments(null, cur({ status: 'loading' })).next).toBeNull();
  });

  it('reports a rank-up once, then nothing', () => {
    const first = computeMoments({ rank: 'curious', quests: [] }, cur({ rank: 'medina' }));
    expect(first.moments).toEqual([{ kind: 'rank-up', rank: 'medina' }]);
    expect(first.next).toEqual({ rank: 'medina', quests: [] });
    const again = computeMoments(first.next, cur({ rank: 'medina' }));
    expect(again.moments).toEqual([]);
    expect(again.changed).toBe(false);
  });

  it('a first rank (from none) counts as a rank-up', () => {
    expect(computeMoments({ rank: null, quests: [] }, cur({ rank: 'curious' })).moments).toEqual([{ kind: 'rank-up', rank: 'curious' }]);
  });

  it('reports each newly completed quest, not the ones already seen', () => {
    const r = computeMoments({ rank: 'medina', quests: ['blue-pearl'] }, cur({ completed: ['blue-pearl', 'dunes', 'atlantic'] }));
    expect(r.moments).toEqual([{ kind: 'quest', id: 'dunes' }, { kind: 'quest', id: 'atlantic' }]);
    expect(r.next?.quests).toEqual(['blue-pearl', 'dunes', 'atlantic']);
  });

  it('a rank-up and a quest in the same visit give both, rank first', () => {
    const r = computeMoments({ rank: 'medina', quests: [] }, cur({ rank: 'atlas', completed: ['high-atlas'] }));
    expect(r.moments).toEqual([{ kind: 'rank-up', rank: 'atlas' }, { kind: 'quest', id: 'high-atlas' }]);
  });

  it('never goes down: lower data does not fire again later or lower the remembered state', () => {
    const r = computeMoments({ rank: 'sahara', quests: ['dunes'] }, cur({ rank: 'medina', completed: [] }));
    expect(r.moments).toEqual([]);
    expect(r.next).toEqual({ rank: 'sahara', quests: ['dunes'] });
    expect(r.changed).toBe(false);
  });

  it('first visit with no progress remembers an empty state, so the first stamp is celebrated', () => {
    const r = computeMoments(null, cur({ rank: null }));
    expect(r.next).toEqual({ rank: null, quests: [] });
    expect(computeMoments(r.next, cur({ rank: 'curious' })).moments).toEqual([{ kind: 'rank-up', rank: 'curious' }]);
  });
});
