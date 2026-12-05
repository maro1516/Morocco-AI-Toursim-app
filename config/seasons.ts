// Youth section seasons (epic MSJ-336, MSJ-340): which mood leads on the card, by date.
// Dates are fixed rules, not claims about events: summer follows the Marhaba window (MRE arrivals,
// 10 June to 15 September); snow months follow the Middle Atlas winter. Snow itself is never promised.
import { YOUTH_MOODS, type Mood } from '../services/quickTrips';

export type YouthSeason = 'summer' | 'winter' | 'shoulder';

export function youthSeason(date: Date = new Date()): YouthSeason {
  const m = date.getMonth() + 1; // 1-12
  const d = date.getDate();
  if ((m === 6 && d >= 10) || m === 7 || m === 8 || (m === 9 && d <= 15)) return 'summer';
  if (m === 12 || m === 1 || m === 2 || m === 3) return 'winter';
  return 'shoulder';
}

const LEAD: Record<YouthSeason, string[]> = {
  summer: ['y-beach', 'y-nights', 'y-adrenaline', 'y-snow'],
  winter: ['y-snow', 'y-adrenaline', 'y-beach', 'y-nights'],
  shoulder: ['y-adrenaline', 'y-beach', 'y-snow', 'y-nights'],
};

/** The four youth moods, the one that fits the season first. */
export function youthMoodsFor(date: Date = new Date()): Mood[] {
  return LEAD[youthSeason(date)].map((id) => YOUTH_MOODS.find((m) => m.id === id)!);
}
