import { db, auth } from './firebase';
import { 
  doc, setDoc, getDoc, collection, query, where, getDocs, 
  updateDoc, getDocFromServer, onSnapshot, deleteDoc,
  Unsubscribe
} from 'firebase/firestore';
import { User, SavedItinerary, Booking, Expense, TravelPolicy, VirtualCard, Stall, AuditLog } from '../types';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string;
    email?: string | null;
    emailVerified?: boolean;
    isAnonymous?: boolean;
    tenantId?: string | null;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData.map(provider => ({
        providerId: provider.providerId,
        displayName: provider.displayName,
        email: provider.email,
        photoUrl: provider.photoURL
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export const firestoreService = {
  // Connection Test
  testConnection: async () => {
    try {
      await getDocFromServer(doc(db, 'test', 'connection'));
    } catch (error) {
      if (error instanceof Error && error.message.includes('the client is offline')) {
        console.error("Please check your Firebase configuration.");
      }
    }
  },

  // User Profiles
  saveUserProfile: async (user: User) => {
    const path = `users/${user.id}`;
    try {
      await setDoc(doc(db, 'users', user.id), user, { merge: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  getUserProfile: async (userId: string): Promise<User | null> => {
    const path = `users/${userId}`;
    try {
      const docSnap = await getDoc(doc(db, 'users', userId));
      if (docSnap.exists()) {
        return docSnap.data() as User;
      }
      return null;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
      return null;
    }
  },

  // Real-time User Listener
  subscribeToUserProfile: (userId: string, callback: (user: User | null) => void): Unsubscribe => {
    const path = `users/${userId}`;
    return onSnapshot(doc(db, 'users', userId), (doc) => {
      if (doc.exists()) {
        callback(doc.data() as User);
      } else {
        callback(null);
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    });
  },

  // Itineraries
  saveItinerary: async (itinerary: SavedItinerary) => {
    const path = `itineraries/${itinerary.id}`;
    try {
      await setDoc(doc(db, 'itineraries', itinerary.id), itinerary);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  deleteItinerary: async (itineraryId: string) => {
    const path = `itineraries/${itineraryId}`;
    try {
      await deleteDoc(doc(db, 'itineraries', itineraryId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  getUserItineraries: async (userId: string): Promise<SavedItinerary[]> => {
    const path = 'itineraries';
    try {
      const q = query(collection(db, 'itineraries'), where('userId', '==', userId));
      const querySnapshot = await getDocs(q);
      return querySnapshot.docs.map(doc => doc.data() as SavedItinerary);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
      return [];
    }
  },

  subscribeToUserItineraries: (userId: string, callback: (itineraries: SavedItinerary[]) => void): Unsubscribe => {
    const path = 'itineraries';
    const q = query(collection(db, 'itineraries'), where('userId', '==', userId));
    return onSnapshot(q, (snapshot) => {
      const itineraries = snapshot.docs.map(doc => doc.data() as SavedItinerary);
      callback(itineraries);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    });
  },

  // Bookings
  saveBooking: async (booking: Booking) => {
    const path = `bookings/${booking.id}`;
    try {
      await setDoc(doc(db, 'bookings', booking.id), booking);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  deleteBooking: async (bookingId: string) => {
    const path = `bookings/${bookingId}`;
    try {
      await deleteDoc(doc(db, 'bookings', bookingId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  getUserBookings: async (userId: string): Promise<Booking[]> => {
    const path = 'bookings';
    try {
      const q = query(collection(db, 'bookings'), where('userId', '==', userId));
      const querySnapshot = await getDocs(q);
      return querySnapshot.docs.map(doc => doc.data() as Booking);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
      return [];
    }
  },

  subscribeToUserBookings: (userId: string, callback: (bookings: Booking[]) => void): Unsubscribe => {
    const path = 'bookings';
    const q = query(collection(db, 'bookings'), where('userId', '==', userId));
    return onSnapshot(q, (snapshot) => {
      const bookings = snapshot.docs.map(doc => doc.data() as Booking);
      callback(bookings);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    });
  },

  // Preferences (Favorites)
  updateUserFavorites: async (userId: string, favorites: string[]) => {
    const path = `users/${userId}`;
    try {
      await updateDoc(doc(db, 'users', userId), { favorites });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  // Expenses
  saveExpense: async (expense: Expense) => {
    const path = `expenses/${expense.id}`;
    try {
      await setDoc(doc(db, 'expenses', expense.id), expense);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  subscribeToUserExpenses: (userId: string, callback: (expenses: Expense[]) => void): Unsubscribe => {
    const path = 'expenses';
    const q = query(collection(db, 'expenses'), where('userId', '==', userId));
    return onSnapshot(q, (snapshot) => {
      const expenses = snapshot.docs.map(doc => doc.data() as Expense);
      callback(expenses);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    });
  },

  // Stalls
  saveStall: async (stall: Stall) => {
    const path = `stalls/${stall.id}`;
    try {
      await setDoc(doc(db, 'stalls', stall.id), stall);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  subscribeToStalls: (callback: (stalls: Stall[]) => void): Unsubscribe => {
    const path = 'stalls';
    return onSnapshot(collection(db, 'stalls'), (snapshot) => {
      const stalls = snapshot.docs.map(doc => doc.data() as Stall);
      callback(stalls);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    });
  },

  // Policies
  getTravelPolicy: async (companyId: string): Promise<TravelPolicy | null> => {
    const path = `policies/${companyId}`;
    try {
      const docSnap = await getDoc(doc(db, 'policies', companyId));
      if (docSnap.exists()) {
        return docSnap.data() as TravelPolicy;
      }
      return null;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
      return null;
    }
  },

  // Cards
  subscribeToUserCards: (userId: string, callback: (cards: VirtualCard[]) => void): Unsubscribe => {
    const path = 'cards';
    const q = query(collection(db, 'cards'), where('userId', '==', userId));
    return onSnapshot(q, (snapshot) => {
      const cards = snapshot.docs.map(doc => doc.data() as VirtualCard);
      callback(cards);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    });
  },

  // Audit Logs
  saveAuditLog: async (log: Omit<AuditLog, 'id' | 'timestamp'>) => {
    const id = Math.random().toString(36).substr(2, 9);
    const path = `audit_logs/${id}`;
    const fullLog = {
      ...log,
      id,
      timestamp: new Date().toISOString()
    };
    try {
      await setDoc(doc(db, 'audit_logs', id), fullLog);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }
};

// Test connection on load
firestoreService.testConnection();
