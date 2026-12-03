import { useEffect, useState, useSyncExternalStore } from 'react';
import { getCurrentUser, initSession, isSessionReady, signOut, subscribeSession } from '../services/session';
import { User } from '../types';
import { setDemoRole, useDemoRole } from '../services/demo';

/**
 * Current user from the Supabase session. `activeRole` only changes which
 * workspace view is shown; the database still enforces what each role can do,
 * so the switcher is limited to roles the account holds (admins may preview any).
 */
export const useAuth = () => {
  useEffect(initSession, []);
  const currentUser = useSyncExternalStore(subscribeSession, getCurrentUser, getCurrentUser);
  const [activeRole, setRole] = useState<User['role']>(currentUser?.role ?? 'user');

  useEffect(() => {
    setRole(currentUser?.role ?? 'user');
  }, [currentUser?.id, currentUser?.role]);

  const demoRole = useDemoRole();

  /** A role the account holds switches the real view; any other role opens it as a demo profile. */
  const setActiveRole = (role: User['role']) => {
    const held = role === 'user' || currentUser?.roles?.includes(role) || currentUser?.role === role;
    if (held) { setDemoRole(null); setRole(role); } else setDemoRole(role);
  };

  return {
    currentUser,
    activeRole: demoRole ?? activeRole,
    /** The demo profile being viewed, or null when the app shows the real account. */
    demoRole,
    exitDemo: () => setDemoRole(null),
    setActiveRole,
    isLoading: !isSessionReady(),
    logout: signOut,
  };
};
