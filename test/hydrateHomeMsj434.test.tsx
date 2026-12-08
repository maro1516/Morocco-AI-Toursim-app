// MSJ-434: the pre-rendered home hero must be the first render of the React hero (same h1, text, buttons, image),
// so the largest paint is final HTML and the app does not change it under the visitor.
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import fs from 'node:fs';
import { HeroCarousel } from '../components/HeroCarousel';
import { t } from '../services/i18n';
import { HERO_IMAGES } from '../constants';

const src = fs.readFileSync('scripts/prerender.mjs', 'utf8');
const block = /const HERO_EN = \{([\s\S]*?)\n\};/.exec(src)?.[1] ?? '';
const field = (name: string) => new RegExp(`${name}: '((?:[^'\\\\]|\\\\.)*)'`).exec(block)?.[1].replace(/\\'/g, "'");

describe('pre-rendered home hero = first React render (MSJ-434)', () => {
  it('English strings in scripts/prerender.mjs match services/i18n.ts', () => {
    expect(field('h1')).toBe(t('hero.h1.off' as never, {}, 'en'));
    expect(field('value')).toBe(t('hero.value', {}, 'en'));
    expect(field('slideTitle')).toBe(t(HERO_IMAGES[0].titleKey, {}, 'en'));
    expect(field('slideSub')).toBe(t(HERO_IMAGES[0].subtitleKey, {}, 'en'));
  });
  it('React first render shows the same h1, value line and slide caption', () => {
    const { container } = render(<HeroCarousel />);
    const h1 = container.querySelector('h1')!;
    expect(h1.textContent).toBe(field('h1'));
    expect(container.querySelector('h1 + p')!.textContent).toBe(field('value'));
    expect(container.textContent).toContain(`${field('slideTitle')}: ${field('slideSub')}`);
    // same classes on the h1 and the section, so the largest paint keeps its size and position
    const cls = (h: string) => /<h1 class="([^"]+)"/.exec(h)?.[1];
    expect(cls(src)).toBe(h1.className);
    expect(src).toContain(`class="${container.querySelector('section')!.className}"`);
  });
});
