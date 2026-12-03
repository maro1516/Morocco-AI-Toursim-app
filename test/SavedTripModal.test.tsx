import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import type { City, SavedItinerary } from '../types';

const deleteItinerary = vi.fn();
vi.mock('../services/dataService', () => ({ dataService: { deleteItinerary: (id: string) => deleteItinerary(id) } }));

import { SavedTripModal, citiesInTrip } from '../components/SavedTripModal';
import { getTripPack, clearTripPack } from '../services/tripPack';

const city = (id: string, name: string) => ({ id, name, highlights: [], description: '', image: '', coordinates: { lat: 0, lng: 0 } }) as unknown as City;
const cities = [city('1', 'Marrakech'), city('2', 'Fès'), city('3', 'Essaouira')];

const trip: SavedItinerary = {
  id: 'trip-1', userId: 'u1', createdAt: '2026-12-01T10:00:00Z', style: 'culture',
  title: 'Imperial cities', summary: 'Four days between Marrakech and Fez.',
  itinerary: [
    { day: 1, location: 'Marrakech medina', activities: ['Jemaa el-Fnaa'], tips: 'Go at dusk' },
    { day: 2, location: 'Marrakech', activities: ['Majorelle Garden'], tips: '' },
    { day: 3, location: 'Fes el-Bali', activities: ['Chouara tannery'], tips: '' },
  ],
  culturalAdvice: ['Dress modestly at religious sites.'],
};

describe('citiesInTrip', () => {
  it('matches cities by name, ignoring accents, once each, in trip order', () => {
    expect(citiesInTrip(trip, cities).map((c) => c.name)).toEqual(['Marrakech', 'Fès']);
  });
});

describe('SavedTripModal', () => {
  beforeEach(() => { deleteItinerary.mockReset(); clearTripPack(); });

  it('shows every day of the trip and the advice', () => {
    render(<SavedTripModal trip={trip} cities={cities} onClose={() => {}} onDeleted={() => {}} />);
    expect(screen.getByRole('dialog', { name: 'Imperial cities' })).toBeDefined();
    expect(screen.getByText('Chouara tannery')).toBeDefined();
    expect(screen.getByText('Dress modestly at religious sites.')).toBeDefined();
  });

  it('saves the trip on the device for Sahara mode', () => {
    render(<SavedTripModal trip={trip} cities={cities} onClose={() => {}} onDeleted={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: /Offline/ }));
    const pack = getTripPack();
    expect(pack?.cities.map((c) => c.name)).toEqual(['Marrakech', 'Fès']);
    expect(pack?.itinerary).toContain('Imperial cities');
    expect(screen.getByRole('status').textContent).toMatch(/Saved on this device/);
  });

  it('deletes only after confirmation', async () => {
    deleteItinerary.mockResolvedValue(undefined);
    const onDeleted = vi.fn();
    render(<SavedTripModal trip={trip} cities={cities} onClose={() => {}} onDeleted={onDeleted} />);
    fireEvent.click(screen.getByRole('button', { name: /^Delete$/ }));
    expect(deleteItinerary).not.toHaveBeenCalled();
    const confirm = screen.getAllByRole('button', { name: 'Delete' }).at(-1)!;
    fireEvent.click(confirm);
    await waitFor(() => expect(onDeleted).toHaveBeenCalledWith('trip-1'));
    expect(deleteItinerary).toHaveBeenCalledWith('trip-1');
  });

  it('says so when the delete fails', async () => {
    deleteItinerary.mockRejectedValue(new Error('network down'));
    const onDeleted = vi.fn();
    render(<SavedTripModal trip={trip} cities={cities} onClose={() => {}} onDeleted={onDeleted} />);
    fireEvent.click(screen.getByRole('button', { name: /^Delete$/ }));
    fireEvent.click(screen.getAllByRole('button', { name: 'Delete' }).at(-1)!);
    await waitFor(() => expect(screen.getByRole('status').textContent).toMatch(/network down/));
    expect(onDeleted).not.toHaveBeenCalled();
  });

  it('closes with Escape', () => {
    const onClose = vi.fn();
    render(<SavedTripModal trip={trip} cities={cities} onClose={onClose} onDeleted={() => {}} />);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });
});
