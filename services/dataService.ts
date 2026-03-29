import { apiCall } from './apiService';
import { Expense, VirtualCard, TravelPolicy, SavedItinerary, Booking, User, Stall } from '../types';

export const dataService = {
  // Spend Management
  getExpenses: (userId: string) => apiCall('/expenses/'),
  
  getCards: (userId: string) => apiCall('/cards/'),

  getTravelPolicy: async (companyId: string): Promise<TravelPolicy | null> => {
    const policies = await apiCall('/policies/');
    return policies[0] || null;
  },

  // Itineraries
  saveItinerary: async (itinerary: SavedItinerary) => {
    return apiCall('/itineraries/', {
      method: 'POST',
      body: JSON.stringify(itinerary),
    });
  },

  getItineraries: async () => {
    return apiCall('/itineraries/');
  },

  // Audit Logs
  saveAuditLog: async (log: any) => {
    return apiCall('/audit-logs/', {
      method: 'POST',
      body: JSON.stringify(log),
    });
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
    // Implement profile update if needed
  },

  updateUserRole: async (userId: string, role: User['role']) => {
    // In a real app, this would be a PATCH to /users/:id/ or similar
  },

  updateUserFavorites: async (userId: string, favorites: string[]) => {
    // In a real app, this would be a PATCH to /users/:id/ or similar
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
