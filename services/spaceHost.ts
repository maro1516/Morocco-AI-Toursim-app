// ADR-019 step 2: each role space has its own subdomain, mapped by host onto the step-1 paths.
//   admin.moroccoaitour.com/leads  ->  the app's /admin/leads
//   partner.moroccoaitour.com/     ->  /partner          driver.moroccoaitour.com/ -> /driver
//   business.moroccoaitour.com/spend -> /business/spend  (preprod: admin.pp.moroccoaitour.com, …)
// The apex keeps serving the same paths (/admin, /partner…), so both kinds of address work.
import type { Space } from './route';

const SPACES: readonly Space[] = ['admin', 'partner', 'driver', 'business'];
const SPACE_HOST = /^(admin|partner|driver|business)\.((?:pp\.)?moroccoaitour\.com)$/;
const SITE = /(?:^|\.)((?:pp\.)?moroccoaitour\.com)$/;

/** The space a host serves and the site it belongs to, or undefined for the apex and any other host. */
export function hostSpace(hostname: string): { space: Space; site: string } | undefined {
  const m = SPACE_HOST.exec(hostname.toLowerCase());
  return m ? { space: m[1] as Space, site: m[2] } : undefined;
}

/** The site (moroccoaitour.com or pp.moroccoaitour.com) a host belongs to, or undefined elsewhere (localhost, previews). */
// pp.moroccoaitour.com and its subdomains are preprod; every other host under moroccoaitour.com is production.
export function siteOf(hostname: string): string | undefined {
  return SITE.exec(hostname.toLowerCase())?.[1];
}

/** The app path for the address in the browser: on a space host, the path is relative to that space. */
export function toAppPath(pathname: string, hostname: string): string {
  const hs = hostSpace(hostname);
  if (!hs) return pathname;
  const base = `/${hs.space}`;
  if (pathname === base || pathname.startsWith(`${base}/`)) return pathname; // an old-style link on the subdomain
  return pathname === '/' || pathname === '' ? base : `${base}${pathname}`;
}

/**
 * Where the browser should go for an app path. On a space host, its own space stays on the host (the space prefix is
 * dropped); another space goes to that space's host; a public page goes to the site itself. `external` is true when
 * the target is on another host, so the caller must load it instead of pushing history.
 */
export function toBrowserUrl(path: string, hostname: string): { url: string; external: boolean } {
  const hs = hostSpace(hostname);
  if (!hs) return { url: path, external: false };
  const cut = path.search(/[?#]/);
  const pathname = cut < 0 ? path : path.slice(0, cut);
  const query = cut < 0 ? '' : path.slice(cut);
  const space = SPACES.find((s) => pathname === `/${s}` || pathname.startsWith(`/${s}/`));
  // /partner/review is the host-answer overlay over the home page, not the partner space.
  if (space && pathname !== '/partner/review') {
    const rest = pathname.slice(space.length + 1) || '/';
    if (space === hs.space) return { url: `${rest}${query}`, external: false };
    return { url: `https://${space}.${hs.site}${rest}${query}`, external: true };
  }
  return { url: `https://${hs.site}${path}`, external: true };
}
