// MSJ-358 (epic MSJ-354): unlock moments. Pure: given what the visitor has already been shown (rank, finished quests)
// and the current data, say which moments are new (rank-up, quest complete) and what to remember. Nothing is
// invented: a moment exists only because the visitor's own saves moved the rank or finished a quest.
import { RANKS, type RankId } from './explorer';
import type { QuestId } from './quests';

export const SEEN_KEY = 'mat_explorer_seen_v1';

export interface SeenState { rank: RankId | null; quests: QuestId[] }
export type Moment = { kind: 'rank-up'; rank: RankId } | { kind: 'quest'; id: QuestId };

export interface MomentInput {
  rank: RankId | null;
  /** Ids of the quests that are complete now. */
  completed: QuestId[];
  status: 'loading' | 'ready' | 'error';
  citiesReady: boolean;
}

export interface MomentResult {
  moments: Moment[];
  /** What to store. Equals `prev` when nothing may be decided yet. */
  next: SeenState | null;
  /** Store `next` only when true. */
  changed: boolean;
}

const tierOf = (r: RankId | null) => (r ? RANKS.indexOf(r) + 1 : 0);

export function computeMoments(prev: SeenState | null, cur: MomentInput): MomentResult {
  // Not decided while the account read or the city list is pending, or when the read failed: partial data
  // would celebrate stamps that are simply not loaded yet, or forget ones that are.
  if (cur.status !== 'ready' || !cur.citiesReady) return { moments: [], next: prev, changed: false };

  const now: SeenState = { rank: cur.rank, quests: [...new Set(cur.completed)] };
  // First visit on this device: remember where the visitor already is, no burst of celebrations.
  if (!prev) return { moments: [], next: now, changed: true };

  const moments: Moment[] = [];
  if (tierOf(cur.rank) > tierOf(prev.rank) && cur.rank) moments.push({ kind: 'rank-up', rank: cur.rank });
  for (const id of now.quests) if (!prev.quests.includes(id)) moments.push({ kind: 'quest', id });

  // Never go down: the seen state only grows, so a data hiccup cannot make a past moment fire again.
  const next: SeenState = {
    rank: tierOf(cur.rank) >= tierOf(prev.rank) ? cur.rank : prev.rank,
    quests: [...new Set([...prev.quests, ...now.quests])],
  };
  const changed = next.rank !== prev.rank || next.quests.length !== prev.quests.length;
  return { moments, next, changed };
}

export function readSeen(): SeenState | null {
  try {
    const raw = localStorage.getItem(SEEN_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<SeenState>;
    const rank = (RANKS as readonly string[]).includes(v.rank as string) ? (v.rank as RankId) : null;
    const quests = Array.isArray(v.quests) ? v.quests.filter((q): q is QuestId => typeof q === 'string') : [];
    return { rank, quests };
  } catch { return null; }
}

export function writeSeen(s: SeenState): void {
  try { localStorage.setItem(SEEN_KEY, JSON.stringify(s)); } catch { /* storage blocked: the moment may show again, harmless */ }
}
