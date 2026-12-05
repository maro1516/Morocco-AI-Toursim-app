// MSJ-356 (epic MSJ-354): Moroccan quests. A pure function over what the visitor really did (places saved to the
// roadmap or a trip, Sahara pack). Only data we already record: no server, no invented progress. Progress never goes
// down because every input only grows. Ids are stable (i18n keys explorer.quest.<id>.*, share card MSJ-357, unlocks MSJ-358).
import type { ExplorerInput } from './explorer';

export type QuestId = 'blue-pearl' | 'imperial' | 'dunes' | 'atlantic' | 'high-atlas';

interface QuestDef {
  id: QuestId;
  /** City ids (data/morocco.json). All must be saved, unless `any`. Empty for the Sahara pack quest. */
  places: readonly string[];
  /** One saved place from the list is enough. */
  any?: boolean;
  /** Done through the Sahara pack, not through a place. */
  pack?: boolean;
}

export const QUESTS: readonly QuestDef[] = [
  { id: 'blue-pearl', places: ['chf-03'] },                                   // Chefchaouen
  { id: 'imperial', places: ['fes-02', 'mek-11', 'rab-06', 'mar-01'] },       // Fès, Meknès, Rabat, Marrakech
  { id: 'dunes', places: [], pack: true },                                    // Sahara pack on this device
  { id: 'atlantic', places: ['ess-05', 'aga-09', 'tgz-30'], any: true },      // Essaouira, Agadir or Taghazout
  { id: 'high-atlas', places: ['iml-19'] },                                   // Imlil & Toubkal
];

export interface QuestProgress {
  id: QuestId;
  done: number;
  total: number;
  complete: boolean;
  /** The first place still to save (a city id), or null when complete or when the quest is the Sahara pack. */
  nextPlaceId: string | null;
}

export function computeQuests(input: Pick<ExplorerInput, 'placeIds' | 'hasSaharaPack'>): QuestProgress[] {
  const saved = new Set(input.placeIds);
  return QUESTS.map((q) => {
    if (q.pack) {
      const complete = input.hasSaharaPack;
      return { id: q.id, done: complete ? 1 : 0, total: 1, complete, nextPlaceId: null };
    }
    const hits = q.places.filter((p) => saved.has(p)).length;
    const total = q.any ? 1 : q.places.length;
    const done = q.any ? Math.min(hits, 1) : hits;
    const complete = done >= total;
    return { id: q.id, done, total, complete, nextPlaceId: complete ? null : q.places.find((p) => !saved.has(p)) ?? null };
  });
}
