// Demo profiles: anyone can look at the app as another kind of user (an employee, a finance
// manager, an agency...). Only the screens change. The database keeps enforcing the real
// account's rights, demo screens use clearly labelled sample data, and nothing is saved or charged.
import { useSyncExternalStore } from 'react';
import type { UserRole } from '../types';

const KEY = 'mat_demo_role_v1';
const listeners = new Set<() => void>();

const read = (): UserRole | null => {
  try { return (sessionStorage.getItem(KEY) as UserRole | null) || null; } catch { return null; }
};
let current: UserRole | null = read();

export function setDemoRole(role: UserRole | null) {
  current = role;
  try { if (role) sessionStorage.setItem(KEY, role); else sessionStorage.removeItem(KEY); } catch { /* storage blocked: lasts this page only */ }
  listeners.forEach((l) => l());
}
export const getDemoRole = () => current;
export const isDemo = () => current !== null;
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const useDemoRole = () => useSyncExternalStore(subscribe, getDemoRole, getDemoRole);

/** Error thrown by writes attempted from a demo profile. */
export class DemoWriteBlocked extends Error {
  constructor() { super('Demo profile: nothing is saved. Exit the demo to use your own account.'); }
}
