import type { City } from '../types';

/** "Fès" → "fes", "Aït Ben Haddou" → "ait-ben-haddou". Same rule as scripts/prerender.mjs. */
export const slugify = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export const citySlug = (c: Pick<City, 'name'> & { slug?: string }) => c.slug ?? slugify(c.name);
