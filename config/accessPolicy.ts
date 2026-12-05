// Access policy for menus and screens (MSJ-365 / MSJ-366).
// It reads iac/access/policy.json directly, so the
// frontend, the Django backend and the review docs share one source of truth.
import policy from '../iac/access/policy.json';
import type { UserRole } from '../types';

type Screen = { label: string; audience: 'public' | 'authenticated' | 'roles'; roles?: string[] };

const screens = policy.screens as Record<string, Screen>;
const adminTabs = policy.admin_tabs as Record<string, string[]>;
const roles = policy.roles as Record<string, { status: string; privileged: boolean }>;

export const ACCESS_POLICY_VERSION = policy.version;

/** True when `role` may see and open `screenId`. Unknown screens are denied. */
export function canAccessScreen(role: UserRole | null | undefined, screenId: string, signedIn = true): boolean {
  const screen = screens[screenId];
  if (!screen) return false;
  if (screen.audience === 'public') return true;
  if (screen.audience === 'authenticated') return signedIn;
  return !!role && signedIn && (screen.roles ?? []).includes(role);
}

/** Tabs of the Admin / Management screen a role may use. */
export function adminTabsFor(role: UserRole | null | undefined): string[] {
  if (!role) return [];
  return Object.keys(adminTabs).filter(tab => adminTabs[tab].includes(role));
}

/** Roles an admin may pick in "View as" and in role management (no deprecated roles). */
export function assignableRoles(): UserRole[] {
  return Object.keys(roles).filter(r => roles[r].status === 'active') as UserRole[];
}

export function isAdminOnlyFeature(feature: string): boolean {
  return (policy.admin_only_features as string[]).includes(feature);
}

export const ALL_SCREEN_IDS = Object.keys(screens);
