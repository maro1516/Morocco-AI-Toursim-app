// MSJ-210: Wikimedia Commons photos without the redirect.
// data/morocco.json stores photos as commons.wikimedia.org/wiki/Special:FilePath/<File> links.
// Each of those costs a redirect (1-3 s of LCP load delay on a phone in Lighthouse) and sets
// third-party cookies. The direct thumbnail URL on upload.wikimedia.org is derived from the MD5
// of the file name (same rule as scripts/content.mjs commonsDirect, used for og:image).
// Only standard thumbnail widths are requested, as Wikimedia asks of re-users.

export const COMMONS_WIDTHS = [500, 960, 1280] as const;
export type CommonsWidth = (typeof COMMONS_WIDTHS)[number];

/** Direct upload.wikimedia.org thumbnail for a Special:FilePath link; other URLs are returned unchanged. */
export function commonsThumb(url: string | undefined, width: CommonsWidth = 960): string | undefined {
  const m = url?.match(/^https:\/\/commons\.wikimedia\.org\/wiki\/Special:FilePath\/([^?#]+)/);
  if (!m) return url;
  const name = decodeURIComponent(m[1]).replace(/ /g, '_');
  if (!/\.(jpe?g|png|webp)$/i.test(name)) return url; // SVG/TIFF thumbs use other names: keep the link
  const h = md5(name);
  const enc = encodeURIComponent(name).replace(/%2C/g, ',').replace(/%28/g, '(').replace(/%29/g, ')').replace(/'/g, '%27');
  return `https://upload.wikimedia.org/wikipedia/commons/thumb/${h[0]}/${h.slice(0, 2)}/${enc}/${width}px-${enc}`;
}

// ---------- MD5 (RFC 1321) over the UTF-8 bytes of a string; small and dependency-free ----------
const S = [7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
  4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21];
const K = Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32) >>> 0);

export function md5(text: string): string {
  const bytes = new TextEncoder().encode(text);
  const len = bytes.length;
  const words = new Uint32Array((((len + 8) >>> 6) + 1) * 16);
  for (let i = 0; i < len; i++) words[i >> 2] |= bytes[i] << ((i % 4) * 8);
  words[len >> 2] |= 0x80 << ((len % 4) * 8);
  words[words.length - 2] = (len * 8) >>> 0;
  words[words.length - 1] = Math.floor((len * 8) / 2 ** 32);
  let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
  for (let off = 0; off < words.length; off += 16) {
    let a = a0, b = b0, c = c0, d = d0;
    for (let i = 0; i < 64; i++) {
      let f: number, g: number;
      if (i < 16) { f = (b & c) | (~b & d); g = i; }
      else if (i < 32) { f = (d & b) | (~d & c); g = (5 * i + 1) % 16; }
      else if (i < 48) { f = b ^ c ^ d; g = (3 * i + 5) % 16; }
      else { f = c ^ (b | ~d); g = (7 * i) % 16; }
      const tmp = d;
      d = c;
      c = b;
      const x = (a + f + K[i] + words[off + g]) >>> 0;
      b = (b + ((x << S[i]) | (x >>> (32 - S[i])))) >>> 0;
      a = tmp;
    }
    a0 = (a0 + a) >>> 0; b0 = (b0 + b) >>> 0; c0 = (c0 + c) >>> 0; d0 = (d0 + d) >>> 0;
  }
  return [a0, b0, c0, d0].map((v) => [0, 8, 16, 24].map((s) => ((v >>> s) & 0xff).toString(16).padStart(2, '0')).join('')).join('');
}
