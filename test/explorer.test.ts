import { describe, it, expect } from 'vitest';
import { explorerRank, type ExplorerInput } from '../services/explorer';

const base: ExplorerInput = { regionsVisited: [], totalRegions: 12, placeIds: [], hasPlanned: false, hasSaharaPack: false };
const regions = (n: number) => Array.from({ length: n }, (_, i) => `R${i}`);

describe('MSJ-355 Explorer rank', () => {
  it('has no rank and zero progress before the first step', () => {
    expect(explorerRank(base)).toMatchObject({ rank: null, next: 'curious', progress: 0, stampsToNext: 1 });
  });
  it('first plan or one region makes a Curious traveller', () => {
    expect(explorerRank({ ...base, hasPlanned: true })).toMatchObject({ rank: 'curious', next: 'medina' });
    const r = explorerRank({ ...base, regionsVisited: regions(1) });
    expect(r).toMatchObject({ rank: 'curious', next: 'medina', stampsToNext: 1 });
    expect(r.progress).toBeCloseTo(0.5);
  });
  it('two regions: Medina', () => {
    expect(explorerRank({ ...base, regionsVisited: regions(2) })).toMatchObject({ rank: 'medina', next: 'atlas', stampsToNext: 3 });
  });
  it('Atlas needs 4 regions AND a mountain place', () => {
    const four = { ...base, regionsVisited: regions(4) };
    expect(explorerRank(four)).toMatchObject({ rank: 'medina', next: 'atlas', stampsToNext: 1, missing: ['mountain'] });
    for (const id of ['iml-19', 'ifr-17', 'azr-18', 'mid-22']) {
      expect(explorerRank({ ...four, placeIds: [id] })).toMatchObject({ rank: 'atlas', next: 'sahara', stampsToNext: 1, missing: ['desert'] });
    }
  });
  it('Sahara needs the Atlas conditions plus a desert place or the Sahara pack', () => {
    const atlas = { ...base, regionsVisited: regions(4), placeIds: ['iml-19'] };
    for (const id of ['mer-04', 'zag-26', 'err-27']) expect(explorerRank({ ...atlas, placeIds: ['iml-19', id] }).rank).toBe('sahara');
    expect(explorerRank({ ...atlas, hasSaharaPack: true }).rank).toBe('sahara');
    // desert without the mountain is not enough
    expect(explorerRank({ ...base, regionsVisited: regions(4), placeIds: ['mer-04'] }).rank).toBe('medina');
  });
  it('Caravan is every region, and the top rank has full progress and nothing next', () => {
    const r = explorerRank({ ...base, regionsVisited: regions(12) });
    expect(r).toMatchObject({ rank: 'caravan', next: null, progress: 1, stampsToNext: 0 });
  });
  it('progress is in 0..1, ignores duplicates, and never shrinks as stamps are added', () => {
    let last = -1;
    for (let n = 0; n <= 12; n++) {
      const r = explorerRank({ ...base, regionsVisited: [...regions(n), ...regions(n)] });
      expect(r.progress).toBeGreaterThanOrEqual(0);
      expect(r.progress).toBeLessThanOrEqual(1);
      if (r.rank && n > 0) expect(RANKS_INDEX(r.rank)).toBeGreaterThanOrEqual(last);
      if (r.rank) last = RANKS_INDEX(r.rank);
    }
  });
  it('does not crown a Caravan while the region list is still loading', () => {
    expect(explorerRank({ ...base, totalRegions: 0 }).rank).toBeNull();
  });
});

const ORDER = ['curious', 'medina', 'atlas', 'sahara', 'caravan'];
function RANKS_INDEX(r: string) { return ORDER.indexOf(r); }
