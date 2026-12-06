import { describe, it, expect } from 'vitest';
import { render, screen, within, fireEvent } from '@testing-library/react';
import { HeroCarousel } from '../components/HeroCarousel';
import { PRIMARY_NAV } from '../services/navigation';

// MSJ-389, MSJ-413: no overlapping paths in the top bar, one primary action in the hero.
describe('navigation hierarchy (MSJ-389, MSJ-413)', () => {
  it('the top bar has four links in planning order and no second planning tool', () => {
    expect(PRIMARY_NAV.map((i) => i.id)).toEqual(['destinations', 'planner', 'experiences', 'bazaar']);
    expect(PRIMARY_NAV.map((i) => i.label)).toEqual(['Destinations', 'Trip Planner', 'Experiences & Riads', 'Bazaar']);
  });
  it('the hero has one button and one quiet link, not two competing buttons', () => {
    render(<HeroCarousel setActiveTab={() => {}} />);
    const hero = screen.getByRole('heading', { level: 1 }).parentElement as HTMLElement;
    const actions = within(hero).getAllByRole('button').filter((b) => !b.getAttribute('aria-label')?.startsWith('Show '));
    expect(actions.map((b) => b.textContent)).toEqual(['Start My Morocco Trip']);
    // MSJ-413: the advisor is the quiet secondary link, not a second button.
    expect(within(hero).getByRole('link', { name: 'Ask the Travel Advisor' })).toBeDefined();
    expect(within(hero).queryByRole('button', { name: /advisor/i })).toBeNull();
  });
  it('the four trip moods are a compact swatch that builds the trip (MSJ-413)', () => {
    const picked: string[] = [];
    render(<HeroCarousel setActiveTab={() => {}} onMood={(m) => picked.push(m.id)} />);
    const swatch = screen.getByRole('group', { name: 'Pick a mood' });
    const moods = within(swatch).getAllByRole('button');
    expect(moods).toHaveLength(4);
    fireEvent.click(moods[0]);
    expect(picked).toEqual(['dunes']);
  });
});
