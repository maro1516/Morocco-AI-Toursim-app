import { db } from './firebase';
import { doc, setDoc, getDoc, collection, query, where, getDocs, addDoc, updateDoc } from 'firebase/firestore';
import { User, SavedItinerary, Booking } from '../types';

export const firestoreService = {
  // User Profiles
  saveUserProfile: async (user: User) => {
    if (!db) return;
    try {
      await setDoc(doc(db, 'users', user.id), user, { merge: true });
    } catch (error) {
      console.error("Error saving user profile:", error);
    }
  },

  getUserProfile: async (userId: string): Promise<User | null> => {
    if (!db) return null;
    try {
      const docSnap = await getDoc(doc(db, 'users', userId));
      if (docSnap.exists()) {
        return docSnap.data() as User;
      }
      return null;
    } catch (error) {
      console.error("Error getting user profile:", error);
      return null;
    }
  },

  // Itineraries
  saveItinerary: async (itinerary: SavedItinerary) => {
    if (!db) return;
    try {
      await setDoc(doc(db, 'itineraries', itinerary.id), itinerary);
    } catch (error) {
      console.error("Error saving itinerary:", error);
    }
  },

  getUserItineraries: async (userId: string): Promise<SavedItinerary[]> => {
    if (!db) return [];
    try {
      const q = query(collection(db, 'itineraries'), where('userId', '==', userId));
      const querySnapshot = await getDocs(q);
      return querySnapshot.docs.map(doc => doc.data() as SavedItinerary);
    } catch (error) {
      console.error("Error getting user itineraries:", error);
      return [];
    }
  },

  // Bookings
  saveBooking: async (booking: Booking) => {
    if (!db) return;
    try {
      await setDoc(doc(db, 'bookings', booking.id), booking);
    } catch (error) {
      console.error("Error saving booking:", error);
    }
  },

  getUserBookings: async (userId: string): Promise<Booking[]> => {
    if (!db) return [];
    try {
      const q = query(collection(db, 'bookings'), where('userId', '==', userId));
      const querySnapshot = await getDocs(q);
      return querySnapshot.docs.map(doc => doc.data() as Booking);
    } catch (error) {
      console.error("Error getting user bookings:", error);
      return [];
    }
  },

  // Preferences (Favorites)
  updateUserFavorites: async (userId: string, favorites: string[]) => {
    if (!db) return;
    try {
      await updateDoc(doc(db, 'users', userId), { favorites });
    } catch (error) {
      console.error("Error updating user favorites:", error);
    }
  }
};
