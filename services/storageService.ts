
import { Booking } from "../types";

const BOOKINGS_KEY = "morocco_journey_bookings";

export const storageService = {
  saveBooking: (booking: Booking) => {
    const existing = storageService.getBookings();
    localStorage.setItem(BOOKINGS_KEY, JSON.stringify([...existing, booking]));
  },
  getBookings: (): Booking[] => {
    const data = localStorage.getItem(BOOKINGS_KEY);
    return data ? JSON.parse(data) : [];
  },
  getRevenue: () => {
    return storageService.getBookings().reduce((sum, b) => sum + b.amount, 0);
  }
};
