// MSJ-205: Arabic UI strings are Arabic only. No Latin letters in any Arabic dictionary, except what
// has to stay as written: {placeholders}, URLs, email addresses, licence-required attribution names
// and currency codes. Everything else (eSIM, AI, WhatsApp, PDF, CSV, product names...) is written in Arabic,
// with Arabic punctuation (، ؛ ؟).
import { describe, it, expect } from 'vitest';
import ar from '../services/i18n.ar';
import { FLOW_DICTS } from '../services/i18nFlow';
import { BIZ_DICTS } from '../services/i18nBusiness';
import { LIFECYCLE_COPY } from '../services/bookingLifecycle';
import { REQUEST_COPY } from '../services/bookingRequest';
import { MY_BOOKINGS_COPY } from '../services/myBookings';

/** Codes and names that may stay in Latin script inside an Arabic string, matched as whole words. */
const LATIN_ALLOW = [
  // ISO 4217 currency codes: shown next to amounts, read the same in every language.
  'MAD', 'EUR', 'USD', 'GBP',
  // Licence-required map attribution (OpenStreetMap ODbL, CARTO basemap terms): the © line keeps the original names.
  'OpenStreetMap', 'CARTO',
] as const;

const PLACEHOLDER = /\{[A-Za-z0-9_]+\}/g;
const URL = /\bhttps?:\/\/[^\s،؛)]+/g;
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const ALLOWED = new RegExp(`\\b(?:${LATIN_ALLOW.join('|')})\\b`, 'g');

/** The Latin words left in a string once allowed parts are removed. */
function latinLeft(s: string): string[] {
  const rest = s.replace(URL, ' ').replace(EMAIL, ' ').replace(PLACEHOLDER, ' ').replace(ALLOWED, ' ');
  return rest.match(/[A-Za-z][A-Za-z0-9.\-]*/g) ?? [];
}

/** Latin punctuation (, ; ?) left in a string once URLs, emails and placeholders are removed: Arabic uses ، ؛ ؟. */
function latinPunctuation(s: string): string[] {
  const rest = s.replace(URL, ' ').replace(EMAIL, ' ').replace(PLACEHOLDER, ' ');
  return rest.match(/[,;?]/g) ?? [];
}

/** Every string leaf of a nested copy object, with its dotted path. */
function leaves(obj: unknown, prefix = ''): [string, string][] {
  if (typeof obj === 'string') return [[prefix, obj]];
  if (obj && typeof obj === 'object') {
    return Object.entries(obj as Record<string, unknown>).flatMap(([k, v]) => leaves(v, prefix ? `${prefix}.${k}` : k));
  }
  return [];
}

const SOURCES: Record<string, unknown> = {
  'services/i18n.ar.ts': ar,
  'services/i18nFlow.ts (ar)': FLOW_DICTS.ar,
  'services/i18nBusiness.ts (ar)': BIZ_DICTS.ar,
  'services/bookingLifecycle.ts (ar)': LIFECYCLE_COPY.ar,
  'services/bookingRequest.ts (ar)': REQUEST_COPY.ar,
  'services/myBookings.ts (ar)': MY_BOOKINGS_COPY.ar,
};

describe('MSJ-205: Arabic strings contain no Latin letters', () => {
  it('the allow-list check itself works', () => {
    expect(latinLeft('السعر {amount} MAD، راسلنا على hello@example.com أو https://moroccoaitour.com/ar')).toEqual([]);
    expect(latinLeft('شريحة eSIM')).toEqual(['eSIM']);
    expect(latinLeft('© OpenStreetMap، © CARTO')).toEqual([]);
    expect(latinPunctuation('هل أنت متأكد?')).toEqual(['?']);
    expect(latinPunctuation('افتح https://example.com/?a=1,2 الآن؟')).toEqual([]);
  });

  for (const [name, dict] of Object.entries(SOURCES)) {
    it(`MSJ-205: ${name} is Arabic only`, () => {
      const all = leaves(dict);
      expect(all.length).toBeGreaterThan(0);
      const bad = all.map(([k, v]) => [k, v, latinLeft(v)] as const).filter(([, , l]) => l.length > 0);
      expect(bad.map(([k, v, l]) => `${k}: ${l.join(' ')} | ${v}`)).toEqual([]);
    });

    it(`MSJ-205: ${name} uses Arabic punctuation (، ؛ ؟)`, () => {
      const bad = leaves(dict).filter(([, v]) => latinPunctuation(v).length > 0);
      expect(bad.map(([k, v]) => `${k} | ${v}`)).toEqual([]);
    });
  }
});
