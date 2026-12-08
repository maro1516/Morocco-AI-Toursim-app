// MSJ-444: the pre-rendered French and Spanish home heroes (/fr/, /es/) must carry the same words as the app's
// dictionaries, so the first paint is the text the visitor then sees after the app loads.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { t } from '../services/i18n';
import { ft } from '../services/i18nFlow';
import { HERO_IMAGES } from '../constants';

const src = fs.readFileSync('scripts/prerender.mjs', 'utf8');
const block = (name: string) => new RegExp(`const ${name} = \\{([\\s\\S]*?)\\n\\};`).exec(src)?.[1] ?? '';
const field = (name: string, key: string) =>
  new RegExp(`${key}: '((?:[^'\\\\]|\\\\.)*)'`).exec(block(name))?.[1].replace(/\\'/g, "'");

describe('pre-rendered /fr/ and /es/ hero = app dictionaries (MSJ-444)', () => {
  const cases = [
    ['HERO_FR', 'fr'],
    ['HERO_ES', 'es'],
  ] as const;
  for (const [name, lang] of cases) {
    it(`${name} matches the ${lang} dictionaries`, () => {
      expect(block(name)).not.toBe('');
      expect(field(name, 'h1')).toBe(t('hero.h1.off' as never, {}, lang));
      expect(field(name, 'value')).toBe(t('hero.value', {}, lang));
      expect(field(name, 'start')).toBe(ft('hero.start', {}, lang));
      expect(field(name, 'advisor')).toBe(ft('hero.askAdvisor', {}, lang));
      expect(field(name, 'slideTitle')).toBe(t(HERO_IMAGES[0].titleKey, {}, lang));
      expect(field(name, 'slideSub')).toBe(t(HERO_IMAGES[0].subtitleKey, {}, lang));
    });
  }
  it('the home alternates are reciprocal (en, fr, es, x-default)', () => {
    const alt = /const homeAlternates = \[([\s\S]*?)\];/.exec(src)?.[1] ?? '';
    for (const l of ['en', 'fr', 'es', 'x-default']) expect(alt).toContain(`lang: '${l}'`);
    expect(alt).toContain("url: '/fr/'");
    expect(alt).toContain("url: '/es/'");
  });
});
