import { useState, useEffect } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { auth } from '../services/firebase';
import { firestoreService } from '../services/firestoreService';
import { storageService } from '../services/storageService';
import { User } from '../types';

export const useAuth = () => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [activeRole, setActiveRole] = useState<User['role']>('user');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let unsubscribeUser: (() => void) | null = null;
    let unsubscribeBookings: (() => void) | null = null;
    let unsubscribeItineraries: (() => void) | null = null;

    const unsubscribeAuth = onAuthStateChanged(auth, (firebaseUser) => {
      if (firebaseUser) {
        const initialUser: User = {
          id: firebaseUser.uid,
          email: firebaseUser.email || '',
          name: firebaseUser.displayName || 'Explorer',
          role: (firebaseUser.email === 'admin@moroccosojourn.com' || firebaseUser.email === 'm.chaabani@enim.ac.ma') ? 'admin' : 'user',
          avatar: firebaseUser.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${firebaseUser.uid}`
        };
        
        setCurrentUser(initialUser);
        setActiveRole(initialUser.role);
        storageService.setCurrentUser(initialUser);

        unsubscribeUser = firestoreService.subscribeToUserProfile(firebaseUser.uid, (profile) => {
          if (profile) {
            setCurrentUser(profile);
            setActiveRole(profile.role);
            storageService.setCurrentUser(profile);
          } else {
            firestoreService.saveUserProfile(initialUser);
          }
          setIsLoading(false);
        });

        unsubscribeBookings = firestoreService.subscribeToUserBookings(firebaseUser.uid, (bookings) => {
          // Sync bookings if needed
        });

        unsubscribeItineraries = firestoreService.subscribeToUserItineraries(firebaseUser.uid, (itineraries) => {
          // Sync itineraries
        });

      } else {
        setCurrentUser(null);
        setActiveRole('user');
        storageService.setCurrentUser(null);
        setIsLoading(false);
        
        if (unsubscribeUser) unsubscribeUser();
        if (unsubscribeBookings) unsubscribeBookings();
        if (unsubscribeItineraries) unsubscribeItineraries();
      }
    });

    return () => {
      unsubscribeAuth();
      if (unsubscribeUser) unsubscribeUser();
      if (unsubscribeBookings) unsubscribeBookings();
      if (unsubscribeItineraries) unsubscribeItineraries();
    };
  }, []);

  const logout = async () => {
    try {
      await signOut(auth);
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  return { currentUser, activeRole, setActiveRole, isLoading, logout };
};
