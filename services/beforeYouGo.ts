// Before you go: for one trip city, the Explorer quest it belongs to and how far the visitor is in it.
// Pure function over data the app already has (saved place ids and the Sahara pack). No new storage.
import { QUESTS, computeQuests, type QuestId } from './quests';
import { findCity } from './cityService';

export interface BeforeYouGo {
  questId: QuestId | null;
  done: number;
  total: number;
  complete: boolean;
  /** Name of the next city to save for this quest, or null. */
  nextCityName: string | null;
}

export function beforeYouGo(cityId: string, placeIds: string[], hasSaharaPack: boolean): BeforeYouGo {
  const none: BeforeYouGo = { questId: null, done: 0, total: 0, complete: false, nextCityName: null };
  const def = QUESTS.find((q) => q.places.includes(cityId));
  if (!def) return none;
  const progress = computeQuests({ placeIds, hasSaharaPack }).find((p) => p.id === def.id);
  if (!progress) return none;
  const next = progress.nextPlaceId ? findCity(progress.nextPlaceId) : undefined;
  return {
    questId: def.id,
    done: progress.done,
    total: progress.total,
    complete: progress.complete,
    nextCityName: next?.name ?? null,
  };
}
