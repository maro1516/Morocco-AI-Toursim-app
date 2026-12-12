import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import React from 'react';
import { RiadCollection } from '../components/organisms/RiadCollection';
import { SaharaTreks } from '../components/organisms/SaharaTreks';
import { CulturalEvents } from '../components/organisms/CulturalEvents';
import { FoodExperiences } from '../components/organisms/FoodExperiences';
import { riads, treks, events, foodExperiences } from '../data/morocco';

const RIADS = riads();
const SAHARA_TREKS = treks();
import { setRoadmapState } from '../hooks/useRoadmap';

// MSJ-377 (epic MSJ-376, zéro cul-de-sac): every Explore card opens a detail with real content.
describe('Explore cards open a detail (MSJ-377)', () => {
  beforeEach(() => setRoadmapState([]));

  const cases: [string, React.FC<{ onOpenCity?: (s: string) => void }>, string[]][] = [
    ['riads', RiadCollection, RIADS.map((r) => r.name)],
    ['treks', SaharaTreks, SAHARA_TREKS.map((r) => r.title)],
    ['events', CulturalEvents, events().map((r) => r.name)],
    ['food', FoodExperiences, foodExperiences().map((r) => r.title)],
  ];

  for (const [name, Comp, titles] of cases) {
    it(`${name}: each card opens its detail and Escape closes it`, () => {
      render(<Comp onOpenCity={() => {}} />);
      for (const title of titles) {
        fireEvent.click(screen.getByRole('button', { name: new RegExp(title) }));
        const dialog = screen.getByRole('dialog');
        expect(within(dialog).getByRole('heading', { name: title })).toBeTruthy();
        fireEvent.keyDown(window, { key: 'Escape' });
        expect(screen.queryByRole('dialog')).toBeNull();
      }
    });
  }

  it('the card opens with the keyboard too', () => {
    render(<RiadCollection />);
    fireEvent.keyDown(screen.getByRole('button', { name: new RegExp(RIADS[0].name) }), { key: 'Enter' });
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('adds the city to the trip and opens the city guide', () => {
    const onOpenCity = vi.fn();
    render(<RiadCollection onOpenCity={onOpenCity} />);
    fireEvent.click(screen.getByRole('button', { name: new RegExp(RIADS[0].name) }));
    const dialog = screen.getByRole('dialog');
    const buttons = () => within(dialog).getAllByRole('button');
    const add = buttons().find((b) => /trip|voyage/i.test(b.textContent ?? ''))!;
    fireEvent.click(add);
    expect(buttons().find((b) => /trip|voyage/i.test(b.textContent ?? ''))!.hasAttribute('disabled')).toBe(true);
    const guide = buttons().find((b) => /guide/i.test(b.textContent ?? ''))!;
    fireEvent.click(guide);
    expect(onOpenCity).toHaveBeenCalledWith('marrakech');
  });

  it('never shows the seed price', () => {
    render(<RiadCollection />);
    fireEvent.click(screen.getByRole('button', { name: new RegExp(RIADS[0].name) }));
    expect(screen.getByRole('dialog').textContent).not.toContain('$' + RIADS[0].price);
  });

  it('a trek detail shows its day-by-day itinerary', () => {
    render(<SaharaTreks />);
    fireEvent.click(screen.getByRole('button', { name: new RegExp(SAHARA_TREKS[0].title) }));
    for (const d of SAHARA_TREKS[0].itinerary) expect(screen.getByText(d.title)).toBeTruthy();
  });
});
