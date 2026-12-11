// MSJ-485: French and Spanish text for the bundled destinations and the catalogue, keyed by the English text.
import { describe, it, expect } from 'vitest';
import cities from '../data/morocco.json';
import fr from '../data/i18n/content.fr.json';
import es from '../data/i18n/content.es.json';
import { RIADS, SAHARA_TREKS, CULTURAL_EVENTS, FOOD_EXPERIENCES } from '../constants';
import { contentText, loadContentText } from '../services/contentI18n';

// Names that read the same in every language (no entry needed). A name that stays the same in one language only
// has an entry with the same text, so that the file shows it was looked at.
const SAME = new Set([
  'Jemaa el-Fnaa', 'Fès el-Bali', 'Chellah', 'Bab Mansour', 'Cala Iris', 'Bab Sidi Abdelouahab', 'Moulay Idriss Zerhoun',
  'Riad El Fenn', 'Riad Fes', 'Riad Kniza', 'Spa', 'Hammam', 'Tanjia', 'Couscous', 'Zaalouk', 'Pastilla',
]);

const texts: string[] = [];
for (const c of cities as { description: string; highlights: string[]; places?: { name: string; description: string }[] }[]) {
  texts.push(c.description, ...c.highlights);
  for (const p of c.places ?? []) texts.push(p.name, p.description);
}
for (const r of RIADS) texts.push(r.description, ...r.amenities);
for (const t of SAHARA_TREKS) {
  texts.push(t.title, t.description, t.duration, t.difficulty, ...t.highlights);
  for (const d of t.itinerary) texts.push(d.title, d.description);
}
for (const e of CULTURAL_EVENTS) texts.push(e.name, e.description);
for (const f of FOOD_EXPERIENCES) texts.push(f.title, f.description, f.duration, ...f.menuHighlights);

describe('MSJ-485 content translations', () => {
  it.each([['fr', fr], ['es', es]] as const)('%s covers every bundled text', (_lang, dict) => {
    const d = dict as Record<string, string>;
    const missing = [...new Set(texts)].filter((t) => !SAME.has(t) && !d[t]);
    expect(missing).toEqual([]);
  });

  it.each([['fr', fr], ['es', es]] as const)('%s has no stale entries and no empty text', (_lang, dict) => {
    const known = new Set(texts);
    for (const [en, tr] of Object.entries(dict as Record<string, string>)) {
      expect(known.has(en), en).toBe(true);
      expect(tr.trim()).not.toBe('');
    }
  });

  it('keeps the numbers of the English (heights, years, distances)', () => {
    // Centuries become Roman numerals ("12th-century" → "XIIe siècle"), so they are left out of the comparison.
    const nums = (s: string) => (s.replace(/\d+(st|nd|rd|th)-century/g, '').match(/\d[\d,\s]*\d|\d/g) ?? [])
      .map((n) => n.replace(/[,\s]/g, '')).sort();
    for (const dict of [fr, es] as Record<string, string>[]) {
      for (const [en, tr] of Object.entries(dict)) expect(nums(tr), en).toEqual(nums(en));
    }
  });

  it('shows the translation once loaded, and the English for unknown text, English and Arabic', async () => {
    const en = 'The Red City, famous for its vibrant souks, palaces, and the lively Jemaa el-Fnaa square.';
    await loadContentText('fr');
    await loadContentText('es');
    expect(contentText(en, 'fr')).toMatch(/^La Ville rouge/);
    expect(contentText(en, 'es')).toMatch(/^La Ciudad Roja/);
    expect(contentText(en, 'en')).toBe(en);
    expect(contentText(en, 'ar')).toBe(en);
    expect(contentText('A text edited in the admin', 'fr')).toBe('A text edited in the admin');
    expect(contentText(undefined, 'fr')).toBe('');
  });
});
