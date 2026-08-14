import { apiCall } from './apiService';
import { Expense, VirtualCard, TravelPolicy, SavedItinerary, Booking, User, Stall } from '../types';
import { 
  collection, 
  doc, 
  setDoc, 
  getDocs, 
  query, 
  where, 
  onSnapshot, 
  updateDoc 
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';

export const dataService = {
  // Spend Management
  getExpenses: async (userId: string): Promise<Expense[]> => {
    try {
      if (userId) {
        const q = query(collection(db, 'expenses'), where('userId', '==', userId));
        const snaps = await getDocs(q);
        const list: Expense[] = [];
        snaps.forEach(doc => list.push(doc.data() as Expense));
        if (list.length > 0) return list;
      }
    } catch (err) {
      console.warn("Firestore getExpenses failed, trying REST fallback:", err);
    }
    return apiCall('/expenses/');
  },
  
  getCards: async (userId: string): Promise<VirtualCard[]> => {
    try {
      if (userId) {
        const q = query(collection(db, 'virtual_cards'), where('userId', '==', userId));
        const snaps = await getDocs(q);
        const list: VirtualCard[] = [];
        snaps.forEach(doc => list.push(doc.data() as VirtualCard));
        if (list.length > 0) return list;
      }
    } catch (err) {
      console.warn("Firestore getCards failed, trying REST fallback:", err);
    }
    return apiCall('/cards/');
  },

  getTravelPolicy: async (companyId: string): Promise<TravelPolicy | null> => {
    try {
      if (companyId) {
        const q = query(collection(db, 'travel_policies'), where('companyId', '==', companyId));
        const snaps = await getDocs(q);
        if (!snaps.empty) {
          return snaps.docs[0].data() as TravelPolicy;
        }
      }
    } catch (err) {
      console.warn("Firestore getTravelPolicy failed, trying REST fallback:", err);
    }
    const policies = await apiCall('/policies/');
    return policies[0] || null;
  },

  // Itineraries
  saveItinerary: async (itinerary: SavedItinerary) => {
    const res = await apiCall('/itineraries/', {
      method: 'POST',
      body: JSON.stringify(itinerary),
    });
    try {
      await setDoc(doc(db, 'saved_itineraries', itinerary.id), {
        id: itinerary.id,
        userId: itinerary.userId,
        title: itinerary.title,
        summary: itinerary.summary || '',
        itinerary: itinerary.itinerary,
        culturalAdvice: itinerary.culturalAdvice || [],
        createdAt: itinerary.createdAt,
        style: itinerary.style,
        isBusinessTrip: itinerary.isBusinessTrip || false,
        businessHours: itinerary.businessHours || 0
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `saved_itineraries/${itinerary.id}`);
    }
    return res;
  },

  getItineraries: async () => {
    try {
      const snaps = await getDocs(collection(db, 'saved_itineraries'));
      const list: SavedItinerary[] = [];
      snaps.forEach(doc => list.push(doc.data() as SavedItinerary));
      if (list.length > 0) return list;
    } catch (err) {
      console.warn("Firestore getItineraries failed, trying REST fallback:", err);
    }
    return apiCall('/itineraries/');
  },

  // Audit Logs
  saveAuditLog: async (log: any) => {
    const res = await apiCall('/audit-logs/', {
      method: 'POST',
      body: JSON.stringify(log),
    });
    try {
      await setDoc(doc(db, 'audit_logs', log.id), {
        id: log.id,
        action: log.action,
        details: log.details,
        userId: log.userId || '',
        status: log.status || 'success',
        timestamp: log.timestamp || new Date().toISOString()
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `audit_logs/${log.id}`);
    }
    return res;
  },

  // Stalls
  getStalls: async () => {
    try {
      const snaps = await getDocs(collection(db, 'stalls'));
      const list: Stall[] = [];
      snaps.forEach(doc => list.push(doc.data() as Stall));
      if (list.length > 0) return list;
    } catch (err) {
      console.warn("Firestore getStalls failed, trying REST fallback:", err);
    }
    return apiCall('/stalls/');
  },

  saveStall: async (stall: Stall) => {
    try {
      await setDoc(doc(db, 'stalls', stall.id), {
        id: stall.id,
        name: stall.name,
        owner: stall.owner,
        description: stall.description,
        image: stall.image,
        products: stall.products,
        rating: stall.rating
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `stalls/${stall.id}`);
    }
    // Also save via REST if needed or simulate
    try {
      await apiCall('/stalls/', {
        method: 'POST',
        body: JSON.stringify(stall)
      });
    } catch (e) {
      console.warn("REST saveStall failed, but Firestore succeeded:", e);
    }
  },

  // Bookings
  saveBooking: async (booking: Booking) => {
    const res = await apiCall('/bookings/', {
      method: 'POST',
      body: JSON.stringify(booking),
    });
    try {
      await setDoc(doc(db, 'bookings', booking.id), {
        id: booking.id,
        userId: booking.userId || '',
        type: booking.type,
        itemName: booking.itemName,
        date: booking.date,
        amount: booking.amount,
        status: booking.status,
        customerName: booking.customerName
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `bookings/${booking.id}`);
    }
    return res;
  },

  // Users
  saveUserProfile: async (user: User) => {
    const res = await apiCall('/auth/profile/', {
      method: 'PATCH',
      body: JSON.stringify(user),
    });
    try {
      await setDoc(doc(db, 'users', user.id), {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        avatar: user.avatar || '',
        favorites: user.favorites || [],
        companyId: user.companyId || ''
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${user.id}`);
    }
    return res;
  },

  updateUserRole: async (userId: string, role: User['role']) => {
    const res = await apiCall('/auth/profile/', {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    });
    try {
      await updateDoc(doc(db, 'users', userId), { role });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${userId}`);
    }
    return res;
  },

  updateUserFavorites: async (userId: string, favorites: string[]) => {
    const res = await apiCall('/auth/profile/', {
      method: 'PATCH',
      body: JSON.stringify({ favorites }),
    });
    try {
      await updateDoc(doc(db, 'users', userId), { favorites });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${userId}`);
    }
    return res;
  },

  // Real-time snapshot synchronizations (optimal for scaling to native Android app structures)
  subscribeToUserExpenses: (userId: string, callback: (expenses: Expense[]) => void) => {
    // Initial fetch from REST
    apiCall('/expenses/').then(callback).catch(() => {});
    
    let isPolling = false;
    let fallbackInterval: any = null;
    let unsubscribe: (() => void) | null = null;

    const startPollingFallback = () => {
      if (isPolling) return;
      isPolling = true;
      console.warn("Falling back to REST API polling for expenses");
      fallbackInterval = setInterval(() => {
        apiCall('/expenses/').then(callback).catch(() => {});
      }, 5000);
    };

    try {
      if (!userId) {
        startPollingFallback();
        return () => {
          if (fallbackInterval) clearInterval(fallbackInterval);
        };
      }
      const q = query(collection(db, 'expenses'), where('userId', '==', userId));
      unsubscribe = onSnapshot(q, (snapshot) => {
        const expenses: Expense[] = [];
        snapshot.forEach((doc) => {
          expenses.push(doc.data() as Expense);
        });
        if (expenses.length > 0) {
          callback(expenses);
        }
      }, (error) => {
        handleFirestoreError(error, OperationType.GET, 'expenses');
        startPollingFallback();
      });
    } catch (err) {
      console.warn("Firestore subscribeToUserExpenses failed, falling back to interval polling:", err);
      startPollingFallback();
    }

    return () => {
      if (unsubscribe) unsubscribe();
      if (fallbackInterval) clearInterval(fallbackInterval);
    };
  },

  subscribeToUserCards: (userId: string, callback: (cards: VirtualCard[]) => void) => {
    apiCall('/cards/').then(callback).catch(() => {});
    
    let isPolling = false;
    let fallbackInterval: any = null;
    let unsubscribe: (() => void) | null = null;

    const startPollingFallback = () => {
      if (isPolling) return;
      isPolling = true;
      console.warn("Falling back to REST API polling for virtual cards");
      fallbackInterval = setInterval(() => {
        apiCall('/cards/').then(callback).catch(() => {});
      }, 5000);
    };

    try {
      if (!userId) {
        startPollingFallback();
        return () => {
          if (fallbackInterval) clearInterval(fallbackInterval);
        };
      }
      const q = query(collection(db, 'virtual_cards'), where('userId', '==', userId));
      unsubscribe = onSnapshot(q, (snapshot) => {
        const cards: VirtualCard[] = [];
        snapshot.forEach((doc) => {
          cards.push(doc.data() as VirtualCard);
        });
        if (cards.length > 0) {
          callback(cards);
        }
      }, (error) => {
        handleFirestoreError(error, OperationType.GET, 'virtual_cards');
        startPollingFallback();
      });
    } catch (err) {
      console.warn("Firestore subscribeToUserCards failed, falling back to interval polling:", err);
      startPollingFallback();
    }

    return () => {
      if (unsubscribe) unsubscribe();
      if (fallbackInterval) clearInterval(fallbackInterval);
    };
  },

  subscribeToStalls: (callback: (stalls: Stall[]) => void) => {
    apiCall('/stalls/').then(callback).catch(() => {});
    
    let isPolling = false;
    let fallbackInterval: any = null;
    let unsubscribe: (() => void) | null = null;

    const startPollingFallback = () => {
      if (isPolling) return;
      isPolling = true;
      console.warn("Falling back to REST API polling for stalls");
      fallbackInterval = setInterval(() => {
        apiCall('/stalls/').then(callback).catch(() => {});
      }, 10000);
    };

    try {
      unsubscribe = onSnapshot(collection(db, 'stalls'), (snapshot) => {
        const stalls: Stall[] = [];
        snapshot.forEach((doc) => {
          stalls.push(doc.data() as Stall);
        });
        if (stalls.length > 0) {
          callback(stalls);
        }
      }, (error) => {
        handleFirestoreError(error, OperationType.GET, 'stalls');
        startPollingFallback();
      });
    } catch (err) {
      console.warn("Firestore subscribeToStalls failed, falling back to interval polling:", err);
      startPollingFallback();
    }

    return () => {
      if (unsubscribe) unsubscribe();
      if (fallbackInterval) clearInterval(fallbackInterval);
    };
  },

  subscribeToUserProfile: (userId: string, callback: (user: User) => void) => {
    let unsubscribe: (() => void) | null = null;
    try {
      if (!userId) return () => {};
      unsubscribe = onSnapshot(doc(db, 'users', userId), (docSnap) => {
        if (docSnap.exists()) {
          callback(docSnap.data() as User);
        }
      }, (error) => {
        handleFirestoreError(error, OperationType.GET, `users/${userId}`);
      });
    } catch (err) {
      console.warn("Firestore subscribeToUserProfile failed:", err);
    }
    return () => {
      if (unsubscribe) unsubscribe();
    };
  }
};

