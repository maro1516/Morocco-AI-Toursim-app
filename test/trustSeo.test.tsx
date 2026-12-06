import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import fs from 'node:fs';
import { TrustStrip, validTestimonials } from '../components/TrustStrip';
import cities from '../data/morocco.json';
import notes from '../data/destination_notes.json';

describe('trust signals (MSJ-391)', () => {
  it('shows the four promises and no quotes while there are no real testimonials', () => {
    render(<TrustStrip items={[]} />);
    expect(screen.getByRole('heading', { name: 'Travel with a clear mind' })).toBeDefined();
    expect(screen.getByText('Requests, not payments')).toBeDefined();
    expect(screen.queryByText('Travellers in their own words')).toBeNull();
  });
  it('never shows an anonymous, undated or unsourced quote', () => {
    expect(validTestimonials([
      { quote: 'Lovely', name: '', from: 'Paris', date: '2026-11', source: 'feedback form' },
      { quote: 'Lovely', name: 'Anna', from: 'Paris', date: 'last week', source: 'feedback form' },
      { quote: 'Lovely', name: 'Anna', from: 'Paris', date: '2026-11' },
    ])).toEqual([]);
    render(<TrustStrip items={[{ quote: 'The route saved us a day.', name: 'Anna', from: 'Lyon', date: '2026-11', source: 'feedback form' }]} />);
    expect(screen.getByText('The route saved us a day.')).toBeDefined();
  });
  it('the shipped testimonials file holds only complete entries', () => {
    const file = JSON.parse(fs.readFileSync('data/testimonials.json', 'utf8'));
    expect(validTestimonials(file.items)).toHaveLength(file.items.length);
  });
});

describe('every destination page can be indexed (MSJ-391)', () => {
  it('each of the destinations has hand-written notes (pages without notes are noindex)', () => {
    const slugs = (cities as { slug: string }[]).map((c) => c.slug);
    const missing = slugs.filter((s) => !(notes as Record<string, { whyGo?: string; tips?: string[] }>)[s]?.whyGo);
    expect(missing).toEqual([]);
    for (const s of slugs) expect((notes as Record<string, { tips: string[] }>)[s].tips.length).toBeGreaterThanOrEqual(3);
  });
});
