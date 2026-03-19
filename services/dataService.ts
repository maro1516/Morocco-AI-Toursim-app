import { supabase } from './supabase';
import { Expense, VirtualCard, TravelPolicy, SavedItinerary, Booking, User, Stall } from '../types';

export const dataService = {
  // Spend Management
  subscribeToUserExpenses: (userId: string, callback: (expenses: Expense[]) => void) => {
    // Initial fetch
    supabase.from('expenses').select('*').eq('userId', userId).then(({ data }) => {
      if (data) callback(data as Expense[]);
    });

    // Subscribe
    const channel = supabase.channel(`expenses:${userId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'expenses', filter: `userId=eq.${userId}` }, () => {
        supabase.from('expenses').select('*').eq('userId', userId).then(({ data }) => {
          if (data) callback(data as Expense[]);
        });
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  },

  subscribeToUserCards: (userId: string, callback: (cards: VirtualCard[]) => void) => {
    supabase.from('virtual_cards').select('*').eq('userId', userId).then(({ data }) => {
      if (data) callback(data as VirtualCard[]);
    });

    const channel = supabase.channel(`cards:${userId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'virtual_cards', filter: `userId=eq.${userId}` }, () => {
        supabase.from('virtual_cards').select('*').eq('userId', userId).then(({ data }) => {
          if (data) callback(data as VirtualCard[]);
        });
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  },

  getTravelPolicy: async (companyId: string): Promise<TravelPolicy | null> => {
    const { data } = await supabase.from('travel_policies').select('*').eq('companyId', companyId).single();
    return data as TravelPolicy | null;
  },

  // Itineraries
  saveItinerary: async (itinerary: SavedItinerary) => {
    const { error } = await supabase.from('itineraries').upsert(itinerary);
    if (error) console.error("Error saving itinerary:", error);
  },

  // Audit Logs
  saveAuditLog: async (log: any) => {
    const { error } = await supabase.from('audit_logs').insert(log);
    if (error) console.error("Error saving audit log:", error);
  },

  // Stalls
  subscribeToStalls: (callback: (stalls: Stall[]) => void) => {
    supabase.from('stalls').select('*').then(({ data }) => {
      if (data) callback(data as Stall[]);
    });

    const channel = supabase.channel('public:stalls')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'stalls' }, () => {
        supabase.from('stalls').select('*').then(({ data }) => {
          if (data) callback(data as Stall[]);
        });
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  },

  // Bookings
  saveBooking: async (booking: Booking) => {
    const { error } = await supabase.from('bookings').upsert(booking);
    if (error) console.error("Error saving booking:", error);
  },

  // Users
  saveUserProfile: async (user: User) => {
    const { error } = await supabase.from('users').upsert(user);
    if (error) console.error("Error saving user profile:", error);
  },

  updateUserRole: async (userId: string, role: User['role']) => {
    const { error } = await supabase.from('users').update({ role }).eq('id', userId);
    if (error) console.error("Error updating user role:", error);
  },

  updateUserFavorites: async (userId: string, favorites: string[]) => {
    const { error } = await supabase.from('users').update({ favorites }).eq('id', userId);
    if (error) console.error("Error updating user favorites:", error);
  },

  subscribeToUserProfile: (userId: string, callback: (user: User) => void) => {
    // Initial fetch
    supabase.from('users').select('*').eq('id', userId).single().then(({ data }) => {
      if (data) callback(data as User);
    });

    // Subscribe to changes
    const channel = supabase.channel(`user_profile:${userId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'users', filter: `id=eq.${userId}` }, (payload) => {
        if (payload.new) callback(payload.new as User);
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }
};
