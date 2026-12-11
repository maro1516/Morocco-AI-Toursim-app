// MSJ-480: the riads and experiences shortcut only appears for cities with listings, and the
// Experiences page keeps a city with no listings selected in its picker (it used to show "All cities").
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, within, cleanup } from '@testing-library/react';
import React from 'react';
import { Destinations } from '../components/Destinations';
import { ExperiencesHub } from '../components/ExperiencesHub';
import { aiService } from '../services/aiService';

vi.mock('../components/organisms/ExploreMap', () => ({ default: () => <div>map</div> }));
vi.mock('../components/organisms/DestinationMap', () => ({ default: () => <div>map</div> }));

afterEach(() => { cleanup(); vi.restoreAllMocks(); window.history.replaceState(null, '', '/'); });

const openCity = (name: string) => {
  vi.spyOn(aiService, 'cityPlaces').mockResolvedValue([] as never);
  vi.spyOn(aiService, 'cityDetails').mockResolvedValue(null as never);
  render(<Destinations standalone roadmap={[]} onAddToRoadmap={() => {}} onRemoveFromRoadmap={() => {}} onAddToReservations={() => {}} onSeeExperiences={() => {}} />);
  fireEvent.click(screen.getByRole('button', { name: /Show all/ }));
  fireEvent.click(within(document.getElementById('dest-grid')!).getByRole('button', { name: `Details: ${name}` }));
};

describe('MSJ-480 riads and experiences shortcut', () => {
  it('shows for a city with listings (Essaouira)', () => {
    openCity('Essaouira');
    expect(screen.getByRole('button', { name: 'See Riads & Experiences in Essaouira' })).toBeDefined();
  });
  it('is hidden for a city with nothing listed (Tétouan)', () => {
    openCity('Tétouan');
    expect(screen.queryByRole('button', { name: /See Riads & Experiences in/ })).toBeNull();
  });
});

describe('MSJ-480 Experiences page for a city with nothing listed', () => {
  it('keeps the city in the picker and offers to show all of Morocco', () => {
    window.history.replaceState(null, '', '/experiences?city=tetouan');
    render(<ExperiencesHub />);
    const select = screen.getByRole('combobox', { name: 'City' }) as HTMLSelectElement;
    expect(select.value).toBe('tetouan');
    expect(select.selectedOptions[0].textContent).toBe('Tétouan');
    expect(screen.getByText(/Nothing matches these filters yet/)).toBeDefined();
    expect(screen.getAllByRole('button', { name: 'Show All Morocco' }).length).toBeGreaterThan(0);
  });
});
