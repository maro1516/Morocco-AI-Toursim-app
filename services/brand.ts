// One brand name and one title pattern for the whole site (MSJ-164).
// The build (scripts/prerender.mjs) reads the same data/site.json.
import site from '../data/site.json';

export const BRAND = site.brand;
export const SITE_URL = site.url;
/** "<page> | Morocco AI Tour" */
export const pageTitle = (page: string) => `${page} | ${BRAND}`;
export const HOME_TITLE = pageTitle(site.homeTitle);

/**
 * One switch for every public claim about the AI (MSJ-181). While false, pages describe the
 * assistant as answering from our Morocco guide, as the privacy page says. Flip it in data/site.json
 * once the Gemini key and paid billing are live (MSJ-124/125), then rebuild.
 */
export const AI_ENABLED: boolean = site.aiEnabled;
/** MSJ-248: turn on after migration 025 (table hidden_gems) is applied, so the home page never queries a missing table. */
export const HIDDEN_GEMS_ENABLED: boolean = Boolean((site as { hiddenGemsEnabled?: boolean }).hiddenGemsEnabled);
const fill = (t: string, n: number) => t.replace('{n}', String(n));
export const siteDescription = (destinations: number) => fill(AI_ENABLED ? site.description.aiOn : site.description.aiOff, destinations);
/** Legal/FAQ text marked "[ai-on] " or "[ai-off] " shows only in that state (marker removed). */
export const aiGate = (text: string): string | null => {
  const m = /^\[ai-(on|off)\] /.exec(text);
  if (!m) return text;
  return (m[1] === 'on') === AI_ENABLED ? text.slice(m[0].length) : null;
};
