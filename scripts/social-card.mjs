// MSJ-203: rules for a page's social card (Open Graph + Twitter large image), shared by the SEO audit
// (scripts/seo-audit.mjs, run on dist/ in CI) and its unit test (test/socialCard.test.ts).

export const SOCIAL_KEYS = ['og:title', 'og:description', 'og:url', 'og:image', 'og:type', 'twitter:card', 'twitter:title', 'twitter:description', 'twitter:image'];

const isImage = (u) => /^https:\/\/[^\s"<>]+\.(jpe?g|png|webp)$/i.test(u || '');

/**
 * Problems with one page's card. `page` = { title, canonical, social: { [key]: content|null }, socialDup: [key] }.
 * Empty array = valid card.
 */
export function socialProblems(page) {
  const s = page.social;
  const out = [];
  if (!s['og:title']) out.push('no og:title');
  else if (s['og:title'] !== page.title) out.push('og:title differs from <title>');
  if (!s['og:description']) out.push('no og:description');
  if (!isImage(s['og:image'])) out.push(`og:image is not an absolute https image URL (${s['og:image'] ?? 'missing'})`);
  if (page.canonical && s['og:url'] !== page.canonical) out.push(`og:url ${s['og:url'] ?? 'missing'} differs from canonical`);
  if (!['website', 'article'].includes(s['og:type'])) out.push(`og:type ${s['og:type'] ?? 'missing'}`);
  if (s['twitter:card'] !== 'summary_large_image') out.push('twitter:card is not summary_large_image');
  if (s['twitter:title'] !== s['og:title']) out.push('twitter:title differs from og:title');
  if (s['twitter:description'] !== s['og:description']) out.push('twitter:description differs from og:description');
  if (s['twitter:image'] !== s['og:image']) out.push('twitter:image differs from og:image');
  for (const k of page.socialDup ?? []) out.push(`${k} appears more than once`);
  return out;
}

/** The page types people share most; each must be pre-rendered with a valid card (MSJ-203 acceptance). */
export const PAGE_TYPES = [
  ['home', (p) => p === '/'],
  ['destinations index', (p) => p === '/destinations'],
  ['destination city', (p) => /^\/destinations\/[^/]+$/.test(p)],
  ['guide', (p) => /^\/guides\/[^/]+$/.test(p)],
  ['planner', (p) => p === '/planner'],
  ['faq', (p) => p === '/faq'],
];
