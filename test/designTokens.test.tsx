import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { render } from '@testing-library/react';
import React from 'react';
import { Logo } from '../components/atoms/Logo';

// MSJ-310: design tokens on the six reviewed screens (home, destinations, destination page, planner, Sahara, requests).
const SCREENS = [
  'App.tsx', 'components/HeroCarousel.tsx', 'components/Destinations.tsx', 'components/ItineraryGenerator.tsx',
  'components/SaharaMode.tsx', 'components/ReservationBasket.tsx', 'components/molecules/CityFilterBar.tsx', 'components/BookingModal.tsx',
];
const read = (f: string) => fs.readFileSync(f, 'utf8');

describe('design tokens (MSJ-310)', () => {
  it.each(SCREENS)('%s has no stray red/purple link or button colour', (file) => {
    // Any element that is clickable and coloured red/purple outside the tokens (`.link`, `.btn-*`).
    const offenders = read(file).split('\n').filter((l) =>
      /text-(red|purple|violet|indigo)-\d+[^"]*hover:underline|bg-purple-\d+[^"]*text-purple-\d+/.test(l));
    expect(offenders).toEqual([]);
  });

  it('no all-caps tracked buttons in the hero (one button style, sentence case)', () => {
    expect(read('components/HeroCarousel.tsx')).not.toMatch(/uppercase tracking-widest/);
  });

  it('tokens exist: one link colour, primary and secondary buttons', () => {
    const css = read('index.css');
    for (const cls of ['.btn-primary', '.btn-secondary', '.link']) expect(css).toContain(cls);
    expect(read('tailwind.config.js')).toMatch(/link: '#7D5E17'/);
  });

  it('one logo lockup in header and footer (no script font in the footer logo)', () => {
    expect(read('components/Navbar.tsx')).toMatch(/<Logo \/>/);
    const footer = read('components/Footer.tsx');
    expect(footer).toMatch(/<Logo size="sm" \/>/);
    expect(footer).not.toMatch(/font-script text-gold">AI Tour/);
    const { container } = render(<Logo />);
    expect(container.textContent).toBe('MoroccoAI Tour');
  });

  it('the planner no longer pretends to analyse a profile with AI (CLAUDE.md rule 6)', () => {
    const src = read('components/ItineraryGenerator.tsx');
    expect(src).not.toMatch(/Analyzing Profile|Smart Auto-fill|setTimeout\(\(\) => \{\s*if \(currentUser\?\.role/);
  });
});
