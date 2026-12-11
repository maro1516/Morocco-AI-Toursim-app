// MSJ-481: French wording on the home page and destinations: stamp count, local city names, search.
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup, act } from '@testing-library/react';
import React from 'react';
import { setLang, t } from '../services/i18n';
import { cityDisplayName, cityNameVariants } from '../services/cityNames';
import { guideSearch } from '../services/guide';
import { Destinations } from '../components/Destinations';
import morocco from '../data/morocco.json';

vi.mock('../components/organisms/ExploreMap', () => ({ default: () => <div>map</div> }));

afterEach(() => { cleanup(); act(() => setLang('en')); });

describe('MSJ-481 French wording', () => {
  it('the stamp count reads well with one stamp', () => {
    expect(t('stamps.count', { n: '1', total: '15' }, 'fr')).toBe('1 sur 15 tampons');
    expect(t('stamps.count', { n: '1', total: '15' }, 'fr')).not.toMatch(/\b1 tampons\b/);
  });

  it('gives the French and Spanish names and keeps the stored name elsewhere', () => {
    expect(cityDisplayName('Tangier', 'fr')).toBe('Tanger');
    expect(cityDisplayName('Tangier', 'es')).toBe('Tánger');
    expect(cityDisplayName('Tangier', 'en')).toBe('Tangier');
    expect(cityDisplayName('Tangier', 'ar')).toBe('Tangier');
    expect(cityDisplayName('Marrakech', 'fr')).toBe('Marrakech');
    const names = new Set((morocco as { name: string }[]).map((c) => c.name));
    for (const n of ['Tangier', 'Ouzoud Falls', 'Dadès Valley', 'Tinghir & Todra Gorge', 'Volubilis & Moulay Idriss', 'Imlil & Toubkal']) {
      expect(names.has(n), `${n} is a stored name`).toBe(true);
      expect(cityNameVariants(n).length).toBe(3);
    }
  });

  it('searching "Tanger" finds Tangier', () => {
    expect(guideSearch('Tanger').map((c) => c.name)).toContain('Tangier');
    expect(guideSearch('gorges du Todra').map((c) => c.name)).toContain('Tinghir & Todra Gorge');
  });

  it('the French destinations grid shows "Tanger"', () => {
    act(() => setLang('fr'));
    render(<Destinations standalone roadmap={[]} onAddToRoadmap={() => {}} onRemoveFromRoadmap={() => {}} onAddToReservations={() => {}} />);
    const showAll = screen.getAllByRole('button').find((b) => /40/.test(b.textContent ?? ''));
    if (showAll) fireEvent.click(showAll);
    expect(screen.getByRole('heading', { name: 'Tanger' })).toBeDefined();
    expect(screen.queryByRole('heading', { name: 'Tangier' })).toBeNull();
  });
});
