import { describe, it, expect, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { socialProblems, PAGE_TYPES, SOCIAL_KEYS } from '../scripts/social-card.mjs';
import { renderHook } from '@testing-library/react';
import { useDocumentMeta, shareImage } from '../hooks/useDocumentMeta';

// MSJ-203: per-page Open Graph + Twitter cards.
const IMG = 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/db/Koutoubia_Mosque,Marrakech,Morocco.jpg/1280px-Koutoubia_Mosque,Marrakech,Morocco.jpg';
const card = (o: Record<string, string | null> = {}) => ({
  title: 'Fès | Morocco AI Tour', canonical: 'https://moroccoaitour.com/destinations/fes', socialDup: [] as string[],
  social: { 'og:title': 'Fès | Morocco AI Tour', 'og:description': 'Old medina', 'og:url': 'https://moroccoaitour.com/destinations/fes', 'og:image': IMG, 'og:type': 'website',
    'twitter:card': 'summary_large_image', 'twitter:title': 'Fès | Morocco AI Tour', 'twitter:description': 'Old medina', 'twitter:image': IMG, ...o },
});

describe('MSJ-203 social card rules (used by scripts/seo-audit.mjs on dist/)', () => {
  it('accepts a complete card', () => { expect(socialProblems(card())).toEqual([]); });

  it('rejects a missing title, a relative or redirecting image, a wrong url and a small card', () => {
    expect(socialProblems(card({ 'og:title': null }))).toContain('no og:title');
    expect(socialProblems(card({ 'og:image': '/hero.jpg', 'twitter:image': '/hero.jpg' })).join()).toMatch(/og:image is not an absolute https image URL/);
    expect(socialProblems(card({ 'og:image': 'https://commons.wikimedia.org/wiki/Special:FilePath/X.jpg?width=1200', 'twitter:image': 'x' })).join()).toMatch(/og:image/);
    expect(socialProblems(card({ 'og:url': 'https://moroccoaitour.com/' })).join()).toMatch(/differs from canonical/);
    expect(socialProblems(card({ 'twitter:card': 'summary' }))).toContain('twitter:card is not summary_large_image');
    expect(socialProblems({ ...card(), socialDup: ['og:type'] })).toContain('og:type appears more than once');
  });

  it('covers the page types people share (home, destinations, a city, a guide, the planner, the FAQ)', () => {
    const paths = ['/', '/destinations', '/destinations/fes', '/guides/marrakech-3-days', '/planner', '/faq'];
    for (const [name, match] of PAGE_TYPES as [string, (p: string) => boolean][]) expect(paths.some(match), name).toBe(true);
    expect(SOCIAL_KEYS).toContain('twitter:image');
  });

  it('the build template emits every card tag once, per page, with the page photo', () => {
    const pre = readFileSync('scripts/prerender.mjs', 'utf8');
    for (const k of SOCIAL_KEYS.filter((k: string) => k !== 'twitter:card')) expect(pre, k).toMatch(new RegExp(`(property|name)="${k}"`));
    expect(pre).toMatch(/ogType: 'article'/); // guides are articles
    const html = readFileSync('index.html', 'utf8');
    for (const k of SOCIAL_KEYS) expect(html.split(`"${k}"`).length - 1, k).toBe(1);
  });
});

describe('MSJ-203 useDocumentMeta keeps the card in step on client-side navigation', () => {
  afterEach(() => { document.head.innerHTML = ''; });
  it('sets og/twitter tags with the page photo as a direct https file', () => {
    renderHook(() => useDocumentMeta('Fès | Morocco AI Tour', 'Old medina', '/destinations/fes', true, { image: 'https://commons.wikimedia.org/wiki/Special:FilePath/Koutoubia_Mosque,Marrakech,Morocco.jpg?width=1200', type: 'article' }));
    const meta = (k: string) => document.head.querySelector(`meta[property="${k}"], meta[name="${k}"]`)?.getAttribute('content');
    expect(meta('og:title')).toBe('Fès | Morocco AI Tour');
    expect(meta('og:url')).toBe('https://moroccoaitour.com/destinations/fes');
    expect(meta('og:type')).toBe('article');
    expect(meta('og:image')).toBe(IMG);
    expect(meta('twitter:card')).toBe('summary_large_image');
    expect(meta('twitter:title')).toBe('Fès | Morocco AI Tour');
    expect(meta('twitter:image')).toBe(IMG);
  });
  it('falls back to the default photo', () => { expect(shareImage()).toBe(IMG); });
});
