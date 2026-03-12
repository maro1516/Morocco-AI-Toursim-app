import { describe, it, expect } from 'vitest';
import { checkBookingCompliance } from '../services/travelPolicyService';
import { TravelPolicy } from '../types';

describe('Travel Policy Compliance', () => {
  const mockPolicy: TravelPolicy = {
    id: 'p1',
    companyId: 'c1',
    maxHotelPricePerNight: 200,
    maxFlightPrice: 500,
    allowedCategories: ['Hotel', 'Restaurant', 'Transport']
  };

  it('should_reject_booking_when_price_exceeds_policy', () => {
    const booking = { price: 250, category: 'Hotel' };
    const result = checkBookingCompliance(booking, mockPolicy);
    expect(result.isCompliant).toBe(false);
    expect(result.reason).toContain('Price exceeds');
  });

  it('should_approve_booking_when_within_policy', () => {
    const booking = { price: 150, category: 'Hotel' };
    const result = checkBookingCompliance(booking, mockPolicy);
    expect(result.isCompliant).toBe(true);
  });

  it('should_reject_unauthorized_categories', () => {
    const booking = { price: 50, category: 'Luxury Spa' };
    const result = checkBookingCompliance(booking, mockPolicy);
    expect(result.isCompliant).toBe(false);
    expect(result.reason).toContain('Category not allowed');
  });
});
