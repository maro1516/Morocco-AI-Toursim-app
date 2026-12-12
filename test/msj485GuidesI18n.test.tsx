// MSJ-485 part 2: the four travel guides in French and Spanish, keyed by the English text like the rest of the content.
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup, act } from '@testing-library/react';
import React from 'react';
import guides from '../data/guides.json';
import fr from '../data/i18n/guides.fr.json';
import es from '../data/i18n/guides.es.json';
import { setLang } from '../services/i18n';
import { GuidePage, GuidesIndex } from '../components/GuidePage';

type G = {
  slug: string; title: string; description: string; intro: string; author?: { bio?: string };
  sections: { heading: string; paragraphs?: string[]; list?: string[] }[]; faq: { q: string; a: string }[];
};

// Every text a reader sees on a guide page or in the guides list (the meta title and the planner data stay English).
const texts = new Set<string>();
for (const g of guides as G[]) {
  [g.title, g.description, g.intro, g.author?.bio].forEach((t) => t && texts.add(t));
  for (const s of g.sections) [s.heading, ...(s.paragraphs ?? []), ...(s.list ?? [])].forEach((t) => texts.add(t));
  for (const f of g.faq) [f.q, f.a].forEach((t) => texts.add(t));
}

const links = (s: string) => [...s.matchAll(/\]\(([^)]+)\)/g)].map((m) => m[1]);
const nums = (s: string) => (s.replace(/\d+(st|nd|rd|th)-century/g, '').match(/\d[\d,.\s]*\d|\d/g) ?? [])
  .map((n) => n.replace(/[,.\s]/g, '')).sort();

afterEach(() => { cleanup(); act(() => setLang('en')); });

describe('MSJ-485 guide translations', () => {
  it.each([['fr', fr], ['es', es]] as const)('%s covers every guide text, with no stale or empty entry', (_l, dict) => {
    const d = dict as Record<string, string>;
    expect([...texts].filter((t) => !d[t])).toEqual([]);
    for (const [en, tr] of Object.entries(d)) {
      expect(texts.has(en), en).toBe(true);
      expect(tr.trim()).not.toBe('');
    }
  });

  it.each([['fr', fr], ['es', es]] as const)('%s keeps every link and number of the English', (_l, dict) => {
    for (const [en, tr] of Object.entries(dict as Record<string, string>)) {
      expect(links(tr), en).toEqual(links(en));
      expect(nums(tr), en).toEqual(nums(en));
    }
  });

  it('a guide reads in French, with its links kept', async () => {
    act(() => setLang('fr'));
    render(<GuidePage slug="sahara-desert-trip" go={() => {}} />);
    expect(await screen.findByRole('heading', { level: 1, name: /Comment organiser un voyage dans le désert du Sahara/ })).toBeTruthy();
    expect(screen.getByText('Merzouga ou Zagora ?')).toBeTruthy();
    expect(screen.getAllByRole('link', { name: 'Merzouga' })[0].getAttribute('href')).toBe('/destinations/merzouga');
  });

  it('the guides list reads in Spanish, and English stays English', async () => {
    act(() => setLang('es'));
    render(<GuidesIndex go={() => {}} />);
    expect(await screen.findByText('Marrakech en 3 días: un itinerario práctico')).toBeTruthy();
    cleanup();
    act(() => setLang('en'));
    render(<GuidesIndex go={() => {}} />);
    expect(screen.getByText('Marrakech in 3 Days: A Practical Itinerary')).toBeTruthy();
  });
});
