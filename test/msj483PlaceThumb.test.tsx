// MSJ-483: a place without a photo gets a small icon tile on phones, not a full-width grey box.
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import React from 'react';
import { Destinations } from '../components/Destinations';
import { aiService } from '../services/aiService';

vi.mock('../components/organisms/ExploreMap', () => ({ default: () => <div>route</div> }));

describe('MSJ-483 place thumbnails', () => {
  it('Essaouira places: photo tiles keep the large phone size, places without a photo get a small tile', async () => {
    vi.spyOn(aiService, 'cityPlaces').mockResolvedValue([
      { id: 'p1', name: 'Skala de la Ville', category: 'Landmark', description: 'Sea wall', image: '/img/skala.jpg' },
      { id: 'p2', name: 'Fish market lunch', category: 'Restaurant', description: 'Grilled fish', image: '' },
    ] as never);
    vi.spyOn(aiService, 'cityDetails').mockResolvedValue(null as never);
    render(<Destinations standalone roadmap={[]} onAddToRoadmap={() => {}} onRemoveFromRoadmap={() => {}} onAddToReservations={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: /Show all/ }));
    const grid = document.getElementById('dest-grid')!;
    fireEvent.click(within(grid).getByRole('button', { name: /^Details: Essaouira$/ }));
    await screen.findByText('Fish market lunch');
    const icons = document.querySelectorAll('[data-place-thumb="icon"]');
    const photos = document.querySelectorAll('[data-place-thumb="photo"]');
    expect(icons.length).toBeGreaterThan(0);
    expect(photos.length).toBeGreaterThan(0);
    for (const el of icons) {
      expect(el.className).toContain('w-14 h-14');
      expect(el.className).not.toContain('h-48');
      expect(el.className).not.toMatch(/(^|\s)w-full(\s|$)/);
    }
    for (const el of photos) expect(el.className).toContain('w-full sm:w-32 h-48 sm:h-32');
  });
});
