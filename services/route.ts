// Address bar ⇄ screen. Only screens that deserve a shareable, indexable URL
// get one; the rest stay at "/" (they are app tools, not pages).
import { toAppPath } from './spaceHost';

export type Route =
  | { tab: 'home' }
  | { tab: 'privacy' | 'terms' | 'sahara' | 'profile' | 'faq' | 'credits' | 'planner' | 'map' | 'experiences' | 'game' }
  | { tab: 'destinations'; city?: string }
  | { tab: 'guide'; guide: string }
  | { tab: 'guides' }
  | { tab: SpaceTab }
  | { tab: 'notfound' };

/**
 * One address per role space (step 1 of the role-subdomain plan): /admin, /partner, /driver, /business.
 * Later each space gets its own subdomain (admin.moroccoaitour.com…) pointing at the same path.
 * These screens are private: the hosts serve them the noindex app shell, and they never carry a language prefix.
 */
export type Space = 'admin' | 'partner' | 'driver' | 'business';
/** Admin-only tools, each at /admin/<tab>. */
const ADMIN_TOOLS = ['leads', 'audit', 'plan', 'profiles', 'eco', 'carbon'] as const;
/** Business-travel screens, each at /business/<tab>; /business opens the first one. */
const BUSINESS_TOOLS = ['spend', 'events', 'vat', 'cards', 'team', 'policy', 'wallet', 'flight'] as const;
type SpaceTab = 'admin' | 'partner' | (typeof ADMIN_TOOLS)[number] | (typeof BUSINESS_TOOLS)[number];
// Keep in step with iac/access/policy.json (partner_space, business): who belongs to which space.
const PARTNER_SPACE_ROLES = ['artisan', 'hotel_manager', 'trip_planner', 'agency_manager'];
const BUSINESS_SPACE_ROLES = ['employee', 'finance_manager', 'travel_manager'];

/** The space a role works in, or undefined for travellers. */
export function spaceForRole(role: string | undefined): Space | undefined {
  if (!role) return undefined;
  if (role === 'admin' || role === 'super_admin') return 'admin';
  if (role === 'chauffeur') return 'driver';
  if (PARTNER_SPACE_ROLES.includes(role)) return 'partner';
  if (BUSINESS_SPACE_ROLES.includes(role)) return 'business';
  return undefined;
}

/**
 * The address of a role-space screen, or undefined for public screens. The management console (tab 'admin')
 * is drawn for several roles, so its address follows the account's role: /admin, /driver, /partner/manage
 * or /business/manage.
 */
export function spacePathFor(tab: string, role?: string): string | undefined {
  if (tab === 'partner') return '/partner';
  if ((ADMIN_TOOLS as readonly string[]).includes(tab)) return `/admin/${tab}`;
  if ((BUSINESS_TOOLS as readonly string[]).includes(tab)) return `/business/${tab}`;
  if (tab !== 'admin') return undefined;
  const space = spaceForRole(role);
  if (space === 'driver') return '/driver';
  if (space === 'partner') return '/partner/manage';
  if (space === 'business') return '/business/manage';
  return '/admin';
}

/** True for an address inside a role space (no language prefix, never indexed). */
export function isSpacePath(pathname: string): boolean {
  const first = pathname.split('/')[1];
  if (first === 'partner') return pathname.split('/')[2] !== 'review';
  return first === 'admin' || first === 'driver' || first === 'business';
}

/** The role space an app path belongs to (/admin…, /driver, /partner…, /business…), or undefined for a public page. */
export function spaceOfPath(pathname: string): Space | undefined {
  return isSpacePath(pathname) ? (pathname.split('/')[1] as Space) : undefined;
}

function parseSpace(parts: string[]): Route | undefined {
  const [space, sub, extra] = parts;
  if (extra !== undefined) return space === 'admin' || space === 'driver' || space === 'business' ? { tab: 'notfound' } : undefined;
  if (space === 'admin') {
    if (!sub) return { tab: 'admin' };
    return (ADMIN_TOOLS as readonly string[]).includes(sub) ? { tab: sub as SpaceTab } : { tab: 'notfound' };
  }
  if (space === 'driver') return sub ? { tab: 'notfound' } : { tab: 'admin' };
  if (space === 'business') {
    if (!sub) return { tab: 'spend' };
    if (sub === 'manage') return { tab: 'admin' };
    return (BUSINESS_TOOLS as readonly string[]).includes(sub) ? { tab: sub as SpaceTab } : { tab: 'notfound' };
  }
  if (space === 'partner' && !sub) return { tab: 'partner' };
  if (space === 'partner' && sub === 'manage') return { tab: 'admin' };
  return undefined;
}

const SIMPLE = ['privacy', 'terms', 'sahara', 'profile', 'faq', 'credits', 'planner', 'map', 'experiences', 'game'] as const;

/** MSJ-415: the planner, tour builder and advisor are one workspace; old and spoken addresses land there. */
const PLANNER_ALIASES = ['trip-planner', 'tour-builder'];

export function parsePath(pathname: string): Route {
  const parts = pathname.replace(/\/+$/, '').split('/').filter(Boolean);
  // MSJ-444: /fr/..., /es/... and /ar/... show the same screens, in that language (the language is read in services/i18n.ts).
  if (parts[0] === 'fr' || parts[0] === 'es' || parts[0] === 'ar') parts.shift();
  const space = parseSpace(parts);
  if (space) return space;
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

/** MSJ-444: '/fr', '/es' or '/ar' when the visitor is on a localised page, so in-app links keep the language. */
export function localePrefix(pathname: string): '' | '/fr' | '/es' | '/ar' {
  const first = pathname.split('/')[1];
  return first === 'fr' || first === 'es' || first === 'ar' ? `/${first}` : '';
}

/** `role` is the account's real role; it picks the address of the management console (see spacePathFor). */
export function pathFor(tab: string, opts: { city?: string; guide?: string; role?: string } = {}): string {
  const space = spacePathFor(tab, opts.role);
  if (space) return space;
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
  // The Arabic home is not pre-rendered yet, so /ar/ points to the English home like any other /ar/... screen.
  if (tab === 'home') return pathFor('home').replace(/^\/ar\/$/, '/');
  const path = pathFor(tab);
  return path.replace(/^\/(fr|es|ar)(?=\/|$)/, '') || '/';
}

/** The app path of the page in the browser, with a role subdomain (admin.moroccoaitour.com…) mapped onto its space. */
export function currentAppPath(): string {
  return typeof window === 'undefined' ? '/' : toAppPath(window.location.pathname, window.location.hostname);
}
