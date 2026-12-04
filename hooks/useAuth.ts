import { useEffect, useState, useSyncExternalStore } from 'react';
import { getCurrentUser, initSession, isSessionReady, signOut, subscribeSession } from '../services/session';
import { User } from '../types';
import { setDemoRole, useDemoRole } from '../services/demo';
import { can } from '../services/iam';

/**
 * Current user from the Supabase session. `activeRole` only changes which
 * workspace view is shown; the database still enforces what each role can do,
 * so the switcher is limited to roles the account holds. Viewing as any other role needs the
 * IAM permission `view_as.use` (admin only, MSJ-291); without it a stored demo role is ignored.
 */
export const useAuth = () => {
  useEffect(initSession, []);
  const currentUser = useSyncExternalStore(subscribeSession, getCurrentUser, getCurrentUser);
  const [activeRole, setRole] = useState<User['role']>(currentUser?.role ?? 'user');

  useEffect(() => {
    setRole(currentUser?.role ?? 'user');
  }, [currentUser?.id, currentUser?.role]);

  const sessionReady = useSyncExternalStore(subscribeSession, isSessionReady, isSessionReady);
  const storedDemo = useDemoRole();
  const mayViewAs = can(currentUser, 'view_as.use');
  const demoRole = mayViewAs ? storedDemo : null;

  // A demo role left in this tab by a previous admin session is dropped once we know the account can't use it.
  useEffect(() => {
    if (storedDemo && sessionReady && !mayViewAs) setDemoRole(null);
  }, [storedDemo, sessionReady, mayViewAs]);

  /** A role the account holds switches the real view; any other role opens a demo profile (admins only). */
  const setActiveRole = (role: User['role']) => {
    const held = role === 'user' || currentUser?.roles?.includes(role) || currentUser?.role === role;
    if (held) { setDemoRole(null); setRole(role); } else if (mayViewAs) setDemoRole(role);
  };

  return {
    currentUser,
    activeRole: demoRole ?? activeRole,
    /** The demo profile being viewed, or null when the app shows the real account. */
    demoRole,
    exitDemo: () => setDemoRole(null),
    /** IAM permissions of the real account (never of a demo profile). */
    permissions: currentUser?.permissions ?? [],
    setActiveRole,
    isLoading: !isSessionReady(),
    logout: signOut,
  };
};
