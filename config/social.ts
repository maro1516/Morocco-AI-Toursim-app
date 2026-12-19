// MSJ-203: share links and social cards. Values come from data/social.json, which the build
// (scripts/prerender.mjs) also reads for og:image and the static footer.
// `accounts` stays EMPTY until the owner gives the official handles: never fill it with guesses.
// Each entry: { "network": "Instagram", "url": "https://www.instagram.com/<handle>" }. The footer
// and the profile settings render the list only when it is not empty, and the build adds the
// URLs to the Organization's `sameAs`.
import social from '../data/social.json';

export interface OfficialAccount {
  /** Name of the network, shown as the link text (a proper name, the same in every language). */
  network: string;
  /** Full https address of the official profile. */
  url: string;
}

/** Canonical origin used in share links and social cards (shared links always open the public site). */
export const SITE_URL = 'https://moroccoaitour.com';

/** Photo used for a page's social card when the page has no photo of its own (Commons link). */
export const DEFAULT_SHARE_IMAGE: string = social.defaultImage;

/** Card photo of an app screen that has its own (keyed by English path, e.g. "/sahara"); same file the build uses. */
export const PAGE_SHARE_IMAGES: Record<string, string> = social.pageImages;

/** Only https entries with a network name are kept, so a typo cannot render a broken link. */
export const OFFICIAL_ACCOUNTS: OfficialAccount[] = (social.accounts as OfficialAccount[])
  .filter((a) => a && typeof a.network === 'string' && a.network.trim() && /^https:\/\/[^\s]+$/.test(a.url ?? ''));

/** Absolute link to a public page of the site ("/guides/x" -> "https://moroccoaitour.com/guides/x"). */
export const shareUrl = (path: string) => SITE_URL + (path.startsWith('/') ? path : `/${path}`);
