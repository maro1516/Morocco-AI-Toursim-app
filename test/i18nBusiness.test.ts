import { describe, it, expect } from 'vitest';
import { BIZ_DICTS, bt, money } from '../services/i18nBusiness';

// MSJ-217: the company tools are translated in full from day one (no English islands in FR/AR pages).
describe('company tools strings (MSJ-217)', () => {
  const keys = Object.keys(BIZ_DICTS.en);

  it.each(['fr', 'ar'] as const)('%s has every key, none empty', (l) => {
    const missing = keys.filter((k) => !(BIZ_DICTS[l] as Record<string, string>)[k]?.trim());
    expect(missing).toEqual([]);
  });

  it.each(['fr', 'ar'] as const)('%s keeps every {placeholder} of the English text', (l) => {
    const holes = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(',');
    const bad = keys.filter((k) => holes((BIZ_DICTS.en as Record<string, string>)[k]) !== holes((BIZ_DICTS[l] as Record<string, string>)[k]));
    expect(bad).toEqual([]);
  });

  it('Arabic strings use no Latin letters outside names that must stay as they are', () => {
    const ALLOWED = /Morocco AI Tour|Google Authenticator|Microsoft Authenticator|1Password|Authy|Claude|ChatGPT|MCP|OpenStreetMap|ERP|CSV|PDF|TOTP|GOV\.UK|ICE|\{\w+\}|https?:\/\/\S+/g;
    const latin = keys.filter((k) => /[A-Za-z]/.test((BIZ_DICTS.ar as Record<string, string>)[k].replace(ALLOWED, '')));
    expect(latin).toEqual([]);
  });

  it('fills placeholders and falls back to English', () => {
    expect(bt('policy.group.created', { name: 'Execs' }, 'fr')).toBe('Groupe « Execs » créé.');
    expect(bt('policy.group.created', { name: 'Execs' })).toBe('Group "Execs" created.');
  });

  it('formats money in the reader\'s language without inventing figures', () => {
    expect(money(1500, 'MAD', 'en')).toMatch(/1,500/);
    expect(money(1500, 'MAD', 'fr')).toMatch(/1\s?500/);
  });
});
