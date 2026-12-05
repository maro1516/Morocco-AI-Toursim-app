import { useEffect, useState } from 'react';
import type { ExplorerData } from './useExplorerData';
import { computeQuests, type QuestId } from '../services/quests';
import { computeMoments, readSeen, writeSeen } from '../services/moments';
import type { RankId } from '../services/explorer';
import { playChime } from '../services/chime';

// MSJ-358: the new unlock moments of this visit (shown once, remembered on this device in mat_explorer_seen_v1).
// Read once by the profile and passed down, so the banner and the quest cards agree.

export interface ActiveMoments {
  rankUp: RankId | null;
  quests: QuestId[];
  dismissRank: () => void;
}

export function useMoments(data: ExplorerData): ActiveMoments {
  const [rankUp, setRankUp] = useState<RankId | null>(null);
  const [quests, setQuests] = useState<QuestId[]>([]);
  const { status, citiesReady, rank, input } = data;
  const completed = computeQuests(input).filter((q) => q.complete).map((q) => q.id);
  const key = `${status}|${citiesReady}|${rank.rank}|${completed.join(',')}`;

  useEffect(() => {
    const res = computeMoments(readSeen(), { rank: rank.rank, completed, status, citiesReady });
    if (res.changed && res.next) writeSeen(res.next);
    if (res.moments.length === 0) return;
    for (const m of res.moments) {
      if (m.kind === 'rank-up') setRankUp(m.rank);
      else setQuests((q) => (q.includes(m.id) ? q : [...q, m.id]));
    }
    playChime();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return { rankUp, quests, dismissRank: () => setRankUp(null) };
}
