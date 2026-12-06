// Single source of truth for the Experiences categories (MSJ-416).
// Homepage pills, footer links and URL filters all read from here so the names never drift.
export type ExperienceCategoryId = 'riads' | 'treks' | 'food' | 'events';
export type Lang = 'en' | 'fr' | 'ar';

export interface ExperienceCategory {
  id: ExperienceCategoryId;
  label: Record<Lang, string>;
}

export const EXPERIENCE_CATEGORIES: ExperienceCategory[] = [
  { id: 'riads', label: { en: 'Riads', fr: 'Riads', ar: '\u0631\u064a\u0627\u0636' } },
  { id: 'treks', label: { en: 'Sahara Treks', fr: 'Treks au Sahara', ar: '\u0631\u062d\u0644\u0627\u062a \u0627\u0644\u0635\u062d\u0631\u0627\u0621' } },
  { id: 'food', label: { en: 'Food & Souks', fr: 'Gastronomie & Souks', ar: '\u0627\u0644\u0637\u0639\u0627\u0645 \u0648\u0627\u0644\u0623\u0633\u0648\u0627\u0642' } },
  { id: 'events', label: { en: 'Events', fr: '\u00c9v\u00e9nements', ar: '\u0627\u0644\u0641\u0639\u0627\u0644\u064a\u0627\u062a' } },
];

export const isCategoryId = (v: string | null | undefined): v is ExperienceCategoryId =>
  EXPERIENCE_CATEGORIES.some(c => c.id === v);

export const getCategoryLabel = (id: ExperienceCategoryId, lang: Lang = 'en'): string =>
  EXPERIENCE_CATEGORIES.find(c => c.id === id)?.label[lang] ?? id;

export interface ExploreParams {
  category?: ExperienceCategoryId;
  city?: string;
  day?: number;
}

// Reads ?category= (or the legacy ?explore=), ?city= and ?day= from a query string.
export const parseExploreParams = (search: string): ExploreParams => {
  const p = new URLSearchParams(search);
  const raw = p.get('category') ?? p.get('explore');
  const city = p.get('city')?.trim();
  const dayNum = Number(p.get('day'));
  return {
    category: isCategoryId(raw) ? raw : undefined,
    city: city ? city : undefined,
    day: Number.isInteger(dayNum) && dayNum > 0 ? dayNum : undefined,
  };
};

export const buildCategoryUrl = (category: ExperienceCategoryId, city?: string): string => {
  const p = new URLSearchParams({ category });
  if (city) p.set('city', city);
  return `/?${p.toString()}`;
};
