// MSJ-355 (epic MSJ-354): Explorer rank. A pure function over what the visitor really did (regions stamped,
// places saved, first plan, Sahara pack). No server, no other users, nothing invented.
// Ranks never go down: every input only grows. Ids are stable (i18n keys explorer.rank.<id>, share card, quests).

export type RankId = 'curious' | 'medina' | 'atlas' | 'sahara' | 'caravan';
export const RANKS: readonly RankId[] = ['curious', 'medina', 'atlas', 'sahara', 'caravan'];

/** Places that count as "a mountain" and "the desert" (ids in data/morocco.json). */
export const MOUNTAIN_PLACES = ['iml-19', 'ifr-17', 'azr-18', 'mid-22'] as const; // Imlil, Ifrane, Azrou, Midelt
export const DESERT_PLACES = ['mer-04', 'zag-26', 'err-27'] as const; // Merzouga, Zagora, Errachidia

export interface ExplorerInput {
  /** Region names the visitor has a stamp for. */
  regionsVisited: string[];
  /** Regions in the data (12 today). */
  totalRegions: number;
  /** City ids saved to the roadmap or found in saved trips. */
  placeIds: string[];
  /** A plan was generated on this device. */
  hasPlanned: boolean;
  hasSaharaPack: boolean;
}

/** What is still missing for the next rank, so the UI (and quests, MSJ-356) can say what to do. */
export type Missing = 'regions' | 'mountain' | 'desert';

export interface ExplorerRank {
  rank: RankId | null;
  next: RankId | null;
  /** 0..1 towards `next` (1 at the top rank). Zero while there is no rank. */
  progress: number;
  /** Stamps still to collect for `next` (a missing mountain or desert place counts as one). */
  stampsToNext: number;
  missing: Missing[];
}

interface Needs { regions: number; mountain: boolean; desert: boolean; anyStep: boolean }

function needs(rank: RankId, totalRegions: number): Needs {
  switch (rank) {
    case 'curious': return { regions: 0, mountain: false, desert: false, anyStep: true };
    case 'medina': return { regions: 2, mountain: false, desert: false, anyStep: false };
    case 'atlas': return { regions: 4, mountain: true, desert: false, anyStep: false };
    case 'sahara': return { regions: 4, mountain: true, desert: true, anyStep: false };
    case 'caravan': return { regions: Math.max(totalRegions, 1), mountain: false, desert: false, anyStep: false };
  }
}

export function explorerRank(input: ExplorerInput): ExplorerRank {
  const regions = new Set(input.regionsVisited).size;
  const places = new Set(input.placeIds);
  const mountain = MOUNTAIN_PLACES.some((id) => places.has(id));
  const desert = DESERT_PLACES.some((id) => places.has(id)) || input.hasSaharaPack;
  const started = input.hasPlanned || regions >= 1;

  const met = (r: RankId): boolean => {
    const n = needs(r, input.totalRegions);
    if (n.anyStep && !started) return false;
    if (r === 'caravan' && input.totalRegions <= 0) return false;
    return regions >= n.regions && (!n.mountain || mountain) && (!n.desert || desert);
  };

  let idx = -1;
  RANKS.forEach((r, i) => { if (met(r)) idx = i; });
  const rank = idx >= 0 ? RANKS[idx] : null;
  const next = idx + 1 < RANKS.length ? RANKS[idx + 1] : null;
  if (!next) return { rank, next: null, progress: 1, stampsToNext: 0, missing: [] };

  const n = needs(next, input.totalRegions);
  const missing: Missing[] = [];
  const regionGap = Math.max(0, n.regions - regions);
  if (n.anyStep && !started) missing.push('regions');
  if (regionGap > 0) missing.push('regions');
  if (n.mountain && !mountain) missing.push('mountain');
  if (n.desert && !desert) missing.push('desert');
  const units = (n.anyStep ? 1 : 0) + n.regions + (n.mountain ? 1 : 0) + (n.desert ? 1 : 0);
  const have = (n.anyStep && started ? 1 : 0) + Math.min(regions, n.regions) + (n.mountain && mountain ? 1 : 0) + (n.desert && desert ? 1 : 0);
  const stampsToNext = units - have;
  return {
    rank, next,
    progress: rank === null ? 0 : Math.min(1, Math.max(0, have / units)),
    stampsToNext,
    missing: [...new Set(missing)],
  };
}
