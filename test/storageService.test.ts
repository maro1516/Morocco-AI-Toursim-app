
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { storageService } from '../services/storageService';
import { Booking } from '../types';

vi.mock('../services/dataService', () => ({
  dataService: {
    saveBooking: vi.fn(),
    saveUserProfile: vi.fn(),
    updateUserFavorites: vi.fn(),
    saveAuditLog: vi.fn(),
    saveItinerary: vi.fn(),
  }
}));

describe('storageService', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it('should save and get bookings', () => {
    const booking: Booking = {
      id: '1',
      type: 'hotel',
      itemName: 'Riad Test',
      date: '2026-03-29',
      amount: 100,
      status: 'confirmed',
      customerName: 'John Doe',
      userId: 'user-1'
    };

    storageService.saveBooking(booking);
    const bookings = storageService.getBookings();
    
    expect(bookings).toHaveLength(1);
    expect(bookings[0]).toEqual(booking);
  });

  it('should get revenue', () => {
    const booking1: Booking = {
      id: '1',
      type: 'hotel',
      itemName: 'Riad 1',
      date: '2026-03-29',
      amount: 100,
      status: 'confirmed',
      customerName: 'John Doe'
    };
    const booking2: Booking = {
      id: '2',
      type: 'activity',
      itemName: 'Trek 1',
      date: '2026-03-30',
      amount: 200,
      status: 'confirmed',
      customerName: 'John Doe'
    };

    storageService.saveBooking(booking1);
    storageService.saveBooking(booking2);
    
    expect(storageService.getRevenue()).toBe(300);
  });
});
