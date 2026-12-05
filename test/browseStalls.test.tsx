// MSJ-205: the Bazaar shows only what the database returns. No sample stalls, no invented quote or address.
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';

const stall = {
  id: 's1', name: 'Test Weavers', owner: 'Amina Test', description: 'Wool rugs', image: '', location: 'Fes', rating: 0,
  products: [{ id: 'p1', name: 'Rug', category: 'Carpets', image: '', price: 0, description: '' }],
};
let feed: any[] = [];
vi.mock('../services/dataService', () => ({
  dataService: { subscribeToStalls: (cb: (s: any[]) => void) => { cb(feed); return () => {}; } },
}));

import { BrowseStalls } from '../components/BrowseStalls';

describe('BrowseStalls (MSJ-205)', () => {
  it('shows an empty state, not sample stalls, when the database has none', () => {
    feed = [];
    render(<BrowseStalls onBook={() => {}} />);
    expect(screen.getByText(/No stalls are listed yet/i)).toBeDefined();
    expect(screen.queryByText(/Atlas Ceramics|Berber Weavers/i)).toBeNull();
  });

  it('opens a stall with the keyboard and offers a request, with nothing invented', async () => {
    feed = [stall];
    const onBook = vi.fn();
    render(<BrowseStalls onBook={onBook} />);
    const card = screen.getByRole('button', { name: /Test Weavers/ });
    fireEvent.keyDown(card, { key: 'Enter' });
    expect(await screen.findByText('Amina Test')).toBeDefined();
    expect(screen.queryByText(/Medina|Souk|“|"I /)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Request: Rug/ }));
    expect(onBook).toHaveBeenCalledWith(expect.objectContaining({ id: 'p1', stall: 'Test Weavers' }));
  });
});
