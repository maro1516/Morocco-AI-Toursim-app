// Address bar ⇄ screen. Only screens that deserve a shareable, indexable URL
// get one; the rest stay at "/" (they are app tools, not pages).

export type Route =
  | { tab: 'home' }
  | { tab: 'privacy' | 'terms' | 'sahara' | 'profile' | 'faq' | 'credits' | 'planner' | 'map' | 'experiences' }
  | { tab: 'destinations'; city?: string }
  | { tab: 'guide'; guide: string }
  | { tab: 'guides' }
  | { tab: 'notfound' };

const SIMPLE = ['privacy', 'terms', 'sahara', 'profile', 'faq', 'credits', 'planner', 'map', 'experiences'] as const;

/** MSJ-415: the planner, tour builder and advisor are one workspace; old and spoken addresses land there. */
const PLANNER_ALIASES = ['trip-planner', 'tour-builder'];

export function parsePath(pathname: string): Route {
  const parts = pathname.replace(/\/+$/, '').split('/').filter(Boolean);
  // MSJ-444: /fr/... and /es/... show the same screens, in that language (the language is read in services/i18n.ts).
  if (parts[0] === 'fr' || parts[0] === 'es') parts.shift();
  if (parts[0] === 'destinations' && parts.length <= 2) return { tab: 'destinations', city: parts[1] };
  if (parts[0] === 'guides' && parts.length <= 2) return parts[1] ? { tab: 'guide', guide: parts[1] } : { tab: 'guides' };
  if (parts.length === 0) return { tab: 'home' };
  if (parts.length === 1 && PLANNER_ALIASES.includes(parts[0])) return { tab: 'planner' };
  // MSJ-411: private request link (/my-bookings?token=…) opens the My Bookings drawer over the home page.
  if (parts.length === 1 && parts[0] === 'my-bookings') return { tab: 'home' };
  // MSJ-421: host answer page (/partner/review?token=…) is an overlay over the home page.
  if (parts.length === 2 && parts[0] === 'partner' && parts[1] === 'review') return { tab: 'home' };
  const simple = SIMPLE.find((t) => t === parts[0]);
  // Anything else is a broken link: show "Page not found" rather than the home page (MSJ-165).
  return simple && parts.length === 1 ? { tab: simple } : { tab: 'notfound' };
}

/** MSJ-444: '/fr' or '/es' when the visitor is on a localised page, so in-app links keep the language. */
export function localePrefix(pathname: string): '' | '/fr' | '/es' {
  const first = pathname.split('/')[1];
  return first === 'fr' || first === 'es' ? `/${first}` : '';
}

export function pathFor(tab: string, opts: { city?: string; guide?: string } = {}): string {
  const prefix = typeof window !== 'undefined' ? localePrefix(window.location.pathname) : '';
  if (tab === 'destinations') return prefix + (opts.city ? `/destinations/${opts.city}` : '/destinations');
  if (tab === 'guide' && opts.guide) return `${prefix}/guides/${opts.guide}`;
  if (tab === 'guides') return `${prefix}/guides`;
  return prefix + ((SIMPLE as readonly string[]).includes(tab) ? `/${tab}` : '/');
}

/**
 * SEO-06: the canonical URL of a screen. The home has its own French and Spanish pages (/fr/, /es/, pre-rendered with
 * hreflang); every other /fr/... or /es/... screen is the English page in another language until its translation is
 * pre-rendered (MSJ-206), so its canonical is the English URL. Keep in step with LOCAL_PAGES in scripts/prerender.mjs.
 */
export function canonicalPathFor(tab: string): string {
  if (tab === 'home') return pathFor('home');
  const path = pathFor(tab);
  return path.replace(/^\/(fr|es)(?=\/|$)/, '') || '/';
}
