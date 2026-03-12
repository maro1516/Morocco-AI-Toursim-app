import { TravelPolicy } from '../types';

export const checkBookingCompliance = (
  booking: { price: number; category: string },
  policy: TravelPolicy
): { isCompliant: boolean; reason?: string } => {
  if (!policy.allowedCategories.includes(booking.category)) {
    return {
      isCompliant: false,
      reason: `Category not allowed: ${booking.category}`
    };
  }

  if (booking.category === 'Hotel' && booking.price > policy.maxHotelPricePerNight) {
    return {
      isCompliant: false,
      reason: `Price exceeds hotel limit: ${booking.price} > ${policy.maxHotelPricePerNight}`
    };
  }

  if (booking.category === 'Flight' && booking.price > policy.maxFlightPrice) {
    return {
      isCompliant: false,
      reason: `Price exceeds flight limit: ${booking.price} > ${policy.maxFlightPrice}`
    };
  }

  return { isCompliant: true };
};
