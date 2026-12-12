// MSJ-492: a city page opened from its own link shows at once (no fade-in) and loads its photo first,
// because the faded-in, lazy photo was the slow paint on phones. Opening a city from the list keeps the animation.
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import React from 'react';
import { Destinations } from '../components/Destinations';
import { aiService } from '../services/aiService';

vi.mock('../components/organisms/ExploreMap', () => ({ default: () => <div>route</div> }));

const props = { standalone: true, roadmap: [], onAddToRoadmap: () => {}, onRemoveFromRoadmap: () => {}, onAddToReservations: () => {} };
const heroOf = (name: string) => [...document.querySelectorAll<HTMLImageElement>(`img[alt="${name}"]`)].pop()!;
const faded = () => [...document.querySelectorAll<HTMLElement>('.fixed.inset-0 [style]')].some((el) => /opacity:\s*0(\D|$)/.test(el.getAttribute('style') ?? ''));

describe('MSJ-492 city page from a link', () => {
  it('shows the linked city without the opening fade and loads its photo eagerly', async () => {
    vi.spyOn(aiService, 'cityPlaces').mockResolvedValue([] as never);
    vi.spyOn(aiService, 'cityDetails').mockResolvedValue(null as never);
    render(<Destinations {...props} initialCitySlug="essaouira" />);
    await screen.findByRole('heading', { name: 'Essaouira' }).catch(() => undefined);
    const hero = heroOf('Essaouira');
    expect(hero).toBeTruthy();
    expect(hero.getAttribute('loading')).toBe('eager');
    expect(hero.getAttribute('fetchpriority')).toBe('high');
    expect(faded()).toBe(false);
  });

  it('still animates a city opened from the list', async () => {
    vi.spyOn(aiService, 'cityPlaces').mockResolvedValue([] as never);
    vi.spyOn(aiService, 'cityDetails').mockResolvedValue(null as never);
    render(<Destinations {...props} />);
    fireEvent.click(screen.getByRole('button', { name: /Show all/ }));
    fireEvent.click(within(document.getElementById('dest-grid')!).getByRole('button', { name: /^Details: Essaouira$/ }));
    expect(faded()).toBe(true);
  });
});
