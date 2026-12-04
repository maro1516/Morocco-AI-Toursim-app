// MSJ-305: failure library for "never show an invented number" on rendered pages.
// One row per pattern that once reached (or could reach) a public page: a seed price, a fake rating,
// a review count, a trust badge, an availability claim. Add a row for every new case found.
// Used by scripts/site-crawl.mjs (rendered text of each public page) and test/inventedNumbers.test.ts.

/** @type {{ id: string, kind: 'price'|'rating'|'review'|'availability'|'social-proof', re: RegExp, why: string }[]} */
export const INVENTED_NUMBER_PATTERNS = [
  { id: 'dollar-amount', kind: 'price', re: /\$\s?\d[\d,.]*/, why: 'seed prices in dollars ("from $220", MSJ-297)' },
  { id: 'euro-amount', kind: 'price', re: /€\s?\d[\d,.]*|\d[\d,.]*\s?€/, why: 'price in euros' },
  { id: 'mad-amount', kind: 'price', re: /\b\d[\d,.]*\s?(?:MAD|DH|Dhs?|dirhams?)\b|\b(?:MAD|DH)\s?\d[\d,.]*/i, why: 'price in dirhams' },
  { id: 'from-price', kind: 'price', re: /\bfrom\s+(?:\$|€|MAD|DH)\s?\d/i, why: '"from $65" teaser price' },
  { id: 'per-person', kind: 'price', re: /\d[\d,.]*\s?(?:\/|per)\s?(?:person|night|pp)\b/i, why: 'unit price ("45/person")' },
  { id: 'total-due', kind: 'price', re: /\b(?:total due|checkout|pay now)\b/i, why: 'payment wording while bookings are requests (MSJ-186)' },
  { id: 'star-rating', kind: 'rating', re: /\b[0-5](?:\.\d)?\s?(?:\/\s?5|★|stars?\b|out of 5)|★\s?[0-5](?:\.\d)?/i, why: 'rating nobody gave (MSJ-155, MSJ-303)' },
  { id: 'review-count', kind: 'review', re: /\b\d[\d,.]*\s?(?:reviews?|avis|ratings)\b/i, why: 'review count (MSJ-303)' },
  { id: 'trust-badge', kind: 'review', re: /\b(?:TrustScore|Trustpilot|Tripadvisor|Excellent\s*·\s*\d)/i, why: 'third-party trust badge we do not have' },
  { id: 'availability', kind: 'availability', re: /\b(?:Available now|Limited availability|Limited spots|Only \d+ (?:left|spots?|rooms?|seats?)|\d+ (?:spots?|seats?|rooms?) left|Sold out|Fully booked)\b/i, why: 'availability claim without a partner calendar (MSJ-260)' },
  { id: 'social-proof', kind: 'social-proof', re: /\b(?:trusted by|join(?:ed by)?|loved by|over|more than)\s+\d[\d,.]*\+?\s?k?\s?(?:happy |satisfied )?(?:travell?ers|users|customers|guests)\b|\b\d[\d,.]*\+?\s?k?\s(?:happy|satisfied)\s(?:travell?ers|users|customers|guests)\b|\b\d[\d,.]*\+?\s?k?\s?bookings (?:made|so far|this)/i, why: 'invented user or booking count (a party-size picker "2 travellers" is fine)' },
];

/** Pages allowed to show prices: /pricing shows our own subscription prices once MSJ-196 ships. */
export const PRICE_ALLOWED_PATHS = ['/pricing'];

/**
 * Check one page's visible text. Text inside elements marked `data-price-verified` must be removed
 * by the caller before this runs (a partner confirmed those values).
 * @param {string} text visible text of the page
 * @param {string} path page path, for the allow-list
 * @returns {{ id: string, kind: string, match: string, context: string }[]}
 */
export function findInventedNumbers(text, path = '/') {
  const hits = [];
  const allowPrices = PRICE_ALLOWED_PATHS.some((p) => path === p || path.startsWith(p + '/'));
  for (const row of INVENTED_NUMBER_PATTERNS) {
    if (allowPrices && row.kind === 'price') continue;
    const re = new RegExp(row.re.source, row.re.flags.includes('g') ? row.re.flags : row.re.flags + 'g');
    for (const m of text.matchAll(re)) {
      const at = m.index ?? 0;
      const context = text.slice(Math.max(0, at - 40), at + m[0].length + 40).replace(/\s+/g, ' ').trim();
      hits.push({ id: row.id, kind: row.kind, match: m[0], context });
      if (hits.filter((h) => h.id === row.id).length >= 3) break; // three examples per pattern are enough
    }
  }
  return hits;
}
