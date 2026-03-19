import { apiCall } from './apiService';
import { Expense, VirtualCard, TravelPolicy, SavedItinerary, Booking, User, Stall } from '../types';

export const dataService = {
  // Spend Management
  getExpenses: (userId: string) => apiCall('/expenses/'),
  
  getCards: (userId: string) => apiCall('/cards/'),

  getTravelPolicy: async (companyId: string): Promise<TravelPolicy | null> => {
    // Mock for now or implement in Django
    return null;
  },

  // Itineraries
  saveItinerary: async (itinerary: SavedItinerary) => {
    // Implement in Django
  },

  // Audit Logs
  saveAuditLog: async (log: any) => {
    // Implement in Django
  },

  // Stalls
  getStalls: () => apiCall('/stalls/'),

  // Bookings
  saveBooking: async (booking: Booking) => {
    return apiCall('/bookings/', {
      method: 'POST',
      body: JSON.stringify(booking),
    });
  },

  // Users
  saveUserProfile: async (user: User) => {
    // Handled by registration/login
  },

  updateUserRole: async (userId: string, role: User['role']) => {
    // Implement in Django
  },

  updateUserFavorites: async (userId: string, favorites: string[]) => {
    // Implement in Django
  },

  // Mocking subscriptions for now
  subscribeToUserExpenses: (userId: string, callback: (expenses: Expense[]) => void) => {
    apiCall('/expenses/').then(callback);
    const interval = setInterval(() => apiCall('/expenses/').then(callback), 5000);
    return () => clearInterval(interval);
  },

  subscribeToUserCards: (userId: string, callback: (cards: VirtualCard[]) => void) => {
    apiCall('/cards/').then(callback);
    const interval = setInterval(() => apiCall('/cards/').then(callback), 5000);
    return () => clearInterval(interval);
  },

  subscribeToStalls: (callback: (stalls: Stall[]) => void) => {
    apiCall('/stalls/').then(callback);
    const interval = setInterval(() => apiCall('/stalls/').then(callback), 10000);
    return () => clearInterval(interval);
  },

  subscribeToUserProfile: (userId: string, callback: (user: User) => void) => {
    // Mock or implement
    return () => {};
  }
};
