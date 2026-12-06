import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { HeroCarousel } from '../components/HeroCarousel';
import { PRIMARY_NAV } from '../services/navigation';

// MSJ-389: no overlapping paths in the top bar, one primary action in the hero.
describe('navigation hierarchy (MSJ-389)', () => {
  it('the top bar has four main links and no second planning tool', () => {
    expect(PRIMARY_NAV.map((i) => i.id)).toEqual(['home', 'destinations', 'planner', 'bazaar']);
  });
  it('the hero has one button and one quiet link, not two competing buttons', () => {
    render(<HeroCarousel setActiveTab={() => {}} />);
    const hero = screen.getByRole('heading', { level: 1 }).parentElement as HTMLElement;
    const actions = within(hero).getAllByRole('button').filter((b) => !b.getAttribute('aria-label')?.startsWith('Show '));
    expect(actions.map((b) => b.textContent)).toEqual([expect.stringMatching(/plan/i)]);
    expect(within(hero).getByRole('link', { name: /destinations/i }).getAttribute('href')).toBe('/destinations');
    expect(within(hero).queryByRole('button', { name: /advisor/i })).toBeNull();
  });
});
