// MSJ-482: tab title and meta description in the reader's language. English keeps the strings each screen sets
// (App.tsx TAB_META, components/Destinations.tsx, components/GuidePage.tsx), so every helper returns null for English.
// French and Spanish home: same title and description as the pre-rendered /fr/ and /es/ (data/page-meta.json).
import { t, aiKey, type Key, type Lang } from './i18n';
import { AI_ENABLED } from './brand';
import { cityDisplayName } from './cityNames';

export type PageMeta = { title: string; description: string };

/** "<page> | <brand>", with the brand as the language writes it (جول in Arabic, MSJ-335). */
export const localPageTitle = (page: string, lang: Lang) => `${page} | ${t('meta.brand', {}, lang)}`;

/** Screens with their own words; any other screen shows the home title, as App.tsx does. */
const TABS = ['home', 'privacy', 'credits', 'faq', 'terms', 'planner', 'builder', 'sahara', 'experiences', 'map', 'bazaar'];

const meta = (name: string, lang: Lang, vars: Record<string, string> = {}): PageMeta => ({
  title: localPageTitle(t(aiKey(`meta.${name}.title` as Key, AI_ENABLED), vars, lang), lang),
  description: t(aiKey(`meta.${name}.description` as Key, AI_ENABLED), vars, lang),
});

/** An app screen (App.tsx): null in English. */
export function localTabMeta(tab: string, lang: Lang): PageMeta | null {
  if (lang === 'en') return null;
  return meta(TABS.includes(tab) ? tab : 'home', lang, { n: '40' });
}

/** /destinations, or one destination when `city` is set: null in English. */
export function localDestinationsMeta(city: { name: string } | null, count: number, lang: Lang): PageMeta | null {
  if (lang === 'en') return null;
  return city ? meta('city', lang, { city: cityDisplayName(city.name, lang) }) : meta('destinations', lang, { n: String(count) });
}

/** /guides: null in English. */
export function localGuidesMeta(lang: Lang): PageMeta | null {
  return lang === 'en' ? null : meta('guides', lang);
}
