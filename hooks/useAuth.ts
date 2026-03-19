import { useState, useEffect } from 'react';
import { supabase } from '../services/supabase';
import { storageService } from '../services/storageService';
import { dataService } from '../services/dataService';
import { User } from '../types';

export const useAuth = () => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [activeRole, setActiveRole] = useState<User['role']>('user');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let profileSubscription: (() => void) | null = null;

    const handleSession = async (session: any) => {
      if (session?.user) {
        const { user } = session;
        
        // Initial profile check/fetch
        const { data: profile, error } = await supabase
          .from('users')
          .select('*')
          .eq('id', user.id)
          .single();

        let finalUser: User;

        if (error || !profile) {
          // User doesn't exist in 'users' table, create them
          const isAdminEmail = ['admin@moroccosojourn.com', 'admin@sojourn.com', 'm.chaabani@enim.ac.ma'].includes(user.email || '');
          const newRole: User['role'] = isAdminEmail ? 'admin' : 'user';
          
          finalUser = {
            id: user.id,
            email: user.email || '',
            name: user.user_metadata?.full_name || user.user_metadata?.name || 'Explorer',
            role: newRole,
            avatar: user.user_metadata?.avatar_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.id}`,
            favorites: []
          };
          
          await dataService.saveUserProfile(finalUser);
        } else {
          finalUser = profile as User;
        }

        setCurrentUser(finalUser);
        setActiveRole(finalUser.role);
        storageService.setCurrentUser(finalUser);

        // Subscribe to real-time profile changes
        if (profileSubscription) profileSubscription();
        profileSubscription = dataService.subscribeToUserProfile(user.id, (updatedUser) => {
          setCurrentUser(updatedUser);
          // Only update activeRole if it's not being overridden by "View As"
          // We can check if the current activeRole matches the old role
          setActiveRole(prev => {
            // If the user is an admin and they've manually changed their activeRole (View As),
            // we might want to keep the override. But for simplicity, let's sync it
            // unless we have a specific "isOverridden" flag.
            return updatedUser.role;
          });
          storageService.setCurrentUser(updatedUser);
        });
      } else {
        setCurrentUser(null);
        setActiveRole('user');
        storageService.setCurrentUser(null);
        if (profileSubscription) {
          profileSubscription();
          profileSubscription = null;
        }
      }
      setIsLoading(false);
    };

    const fetchSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      await handleSession(session);
    };

    fetchSession();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      handleSession(session);
    });

    return () => {
      subscription.unsubscribe();
      if (profileSubscription) profileSubscription();
    };
  }, []);

  const logout = async () => {
    try {
      await supabase.auth.signOut();
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  return { currentUser, activeRole, setActiveRole, isLoading, logout };
};

