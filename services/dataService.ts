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
    return apiCall('/auth/profile/', {
      method: 'PATCH',
      body: JSON.stringify(user),
    });
  },

  updateUserRole: async (userId: string, role: User['role']) => {
    return apiCall('/auth/profile/', {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    });
  },

  updateUserFavorites: async (userId: string, favorites: string[]) => {
    return apiCall('/auth/profile/', {
      method: 'PATCH',
      body: JSON.stringify({ favorites }),
    });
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
