// ADR-019 step 2: one sign-in for moroccoaitour.com and its role subdomains (admin., partner., driver., business.).
// localStorage is per origin, so the Supabase session and the privacy choice are kept in cookies on the site's domain
// (.moroccoaitour.com in production, .pp.moroccoaitour.com in preprod) that every subdomain can read.
// The cookies are set by the page (not HttpOnly), exactly like the localStorage they replace, and sent only over HTTPS.
import { siteOf } from './spaceHost';

const CHUNK = 3000; // a cookie holds about 4 KB; a Supabase session can be larger, so it is split into numbered parts
const MAX_AGE = 60 * 60 * 24 * 365;

/** The cookie domain to share with every subdomain, or undefined where cookies stay per host (localhost, previews). */
export function cookieDomainFor(hostname: string): string | undefined {
  const site = siteOf(hostname);
  return site ? `.${site}` : undefined;
}

function readCookie(name: string): string | undefined {
  if (typeof document === 'undefined') return undefined;
  const prefix = `${name}=`;
  const hit = document.cookie.split('; ').find((c) => c.startsWith(prefix));
  return hit === undefined ? undefined : hit.slice(prefix.length);
}

function writeCookie(name: string, value: string, domain: string | undefined, maxAge = MAX_AGE): void {
  if (typeof document === 'undefined') return;
  const secure = typeof location !== 'undefined' && location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${name}=${value}; Path=/; Max-Age=${maxAge}; SameSite=Lax${domain ? `; Domain=${domain}` : ''}${secure}`;
}

const partName = (key: string, i: number) => `${key}.${i}`;

/** Reads a value kept in numbered cookie parts, or null. */
export function readShared(key: string): string | null {
  const parts: string[] = [];
  for (let i = 0; ; i++) {
    const part = readCookie(partName(key, i));
    if (part === undefined) break;
    parts.push(part);
  }
  if (!parts.length) return null;
  try { return decodeURIComponent(parts.join('')); } catch { return null; }
}

/** Writes a value as numbered cookie parts on the shared domain and drops parts left over from a longer value. */
export function writeShared(key: string, value: string, domain: string | undefined): void {
  const encoded = encodeURIComponent(value);
  let i = 0;
  for (; i * CHUNK < encoded.length; i++) writeCookie(partName(key, i), encoded.slice(i * CHUNK, (i + 1) * CHUNK), domain);
  for (; readCookie(partName(key, i)) !== undefined; i++) writeCookie(partName(key, i), '', domain, 0);
}

export function removeShared(key: string, domain: string | undefined): void {
  for (let i = 0; readCookie(partName(key, i)) !== undefined; i++) writeCookie(partName(key, i), '', domain, 0);
}

const local = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  remove: (k: string) => { try { localStorage.removeItem(k); } catch { /* storage blocked */ } },
};

/**
 * A storage for supabase-js (and the privacy choice) shared by the site and its subdomains. A value still in this
 * origin's localStorage from before is moved into the cookies the first time it is read, then removed, so a sign-out
 * on one subdomain cannot be undone by an old copy left on another.
 */
export function sharedStorage(domain: string | undefined) {
  return {
    getItem(key: string): string | null {
      const v = readShared(key);
      if (v !== null) return v;
      const old = local.get(key);
      if (old === null) return null;
      writeShared(key, old, domain);
      local.remove(key);
      return old;
    },
    setItem(key: string, value: string): void { writeShared(key, value, domain); },
    removeItem(key: string): void { removeShared(key, domain); local.remove(key); },
  };
}

/** The shared storage on moroccoaitour.com and its subdomains; undefined elsewhere (supabase-js then uses localStorage). */
export function siteStorage(): ReturnType<typeof sharedStorage> | undefined {
  if (typeof window === 'undefined') return undefined;
  const domain = cookieDomainFor(window.location.hostname);
  return domain ? sharedStorage(domain) : undefined;
}
