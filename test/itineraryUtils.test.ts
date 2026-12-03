
import { describe, it, expect } from 'vitest';
import { filterItinerary } from '../services/itineraryUtils';
import { ItineraryItem } from '../types';

describe('filterItinerary', () => {
  const mockItinerary: ItineraryItem[] = [
    { day: 1, location: 'Marrakech', activities: ['Visit Souks'], tips: '' },
    { day: 2, location: 'Casablanca', activities: ['Hassan II Mosque'], tips: '' },
    { day: 3, location: 'Rabat', activities: ['Oudayas Kasbah'], tips: '' }
  ];

  it('should filter by location name', () => {
    const filtered = filterItinerary(mockItinerary, 'Marra');
    expect(filtered).toHaveLength(1);
    expect(filtered[0].location).toBe('Marrakech');
  });

  it('should filter by activity content', () => {
    const filtered = filterItinerary(mockItinerary, 'Mosque');
    expect(filtered).toHaveLength(1);
    expect(filtered[0].location).toBe('Casablanca');
  });

  it('should return all if query is empty', () => {
    const filtered = filterItinerary(mockItinerary, '');
    expect(filtered).toHaveLength(3);
  });
});
