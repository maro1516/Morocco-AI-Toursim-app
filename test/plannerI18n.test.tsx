// MSJ-486: the planner's day-card labels come from the dictionaries.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

import { t, type Key, type Lang } from '../services/i18n';

const LANGS: Lang[] = ['en', 'fr', 'es', 'ar'];
const CARD_KEYS: Key[] = ['planner.card.commute', 'planner.card.stay', 'planner.card.visit', 'planner.card.evening', 'planner.card.event'];

describe('MSJ-486 planner day-card labels', () => {
  const src = fs.readFileSync('components/ItineraryGenerator.tsx', 'utf8');

  it('MSJ-486: Commute, Stay, Visit, Evening and Event are not hard-coded in the day cards', () => {
    expect(src).not.toMatch(/Commute:/);
    for (const word of ['Stay', 'Visit', 'Evening', 'Event']) {
      expect(src, word).not.toMatch(new RegExp(`>\\s*${word}\\s*<`));
    }
    for (const key of CARD_KEYS) expect(src, key).toContain(`t('${key}'`);
  });

  it('MSJ-486: every label is translated in EN, FR, ES and AR', () => {
    for (const key of CARD_KEYS) {
      const en = t(key, { time: '2 h' }, 'en');
      expect(en, key).toBeTruthy();
      for (const lang of LANGS.filter((l) => l !== 'en')) {
        const text = t(key, { time: '2 h' }, lang);
        expect(text, `${key} in ${lang}`).not.toBe(en);
        if (lang === 'ar') expect(text.replace('2 h', ''), key).not.toMatch(/[A-Za-z]/);
      }
    }
    expect(t('planner.card.commute', { time: 'Within the city' }, 'en')).toBe('Commute: Within the city');
    expect(t('planner.card.commute', { time: 'Dans la ville' }, 'fr')).toBe('Trajet : Dans la ville');
    expect(t('planner.card.stay', {}, 'es')).toBe('Alojamiento');
    expect(t('planner.card.evening', {}, 'ar')).toBe('في المساء');
  });
});
