// MSJ-246: one true, vivid line per destination ("what it feels like to be there"), in EN/FR/AR.
// Data: data/senses.json (draft until the owner fact check, MSJ-188). Missing line = nothing shown.
import senses from '../data/senses.json';

type Lang = 'en' | 'fr' | 'ar';
const LINES = senses.lines as Record<string, Record<Lang, string>>;

export function senseFor(cityName: string | undefined, lang: Lang = 'en'): string | undefined {
  if (!cityName) return undefined;
  const l = LINES[cityName];
  return l?.[lang] || l?.en;
}
