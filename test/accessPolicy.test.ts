import { describe, it, expect } from 'vitest';
import { canAccessScreen, adminTabsFor, assignableRoles, ALL_SCREEN_IDS } from '../config/accessPolicy';
import { USER_ROLES } from '../types';

// MSJ-365: live-ready check of menu and screen access per role.
describe('access policy (iac/access/policy.json)', () => {
  const nonAdmin = USER_ROLES.filter(r => r !== 'admin');

  it('shows the Audit screen to the admin only', () => {
    expect(canAccessScreen('admin', 'audit')).toBe(true);
    for (const role of nonAdmin) expect(canAccessScreen(role, 'audit')).toBe(false);
  });

  it('never shows Admin/Management to travellers, employees or guests', () => {
    for (const role of ['user', 'employee', 'finance_manager', 'editor', 'viewer'] as const) {
      expect(canAccessScreen(role, 'admin')).toBe(false);
    }
    expect(canAccessScreen(null, 'admin', false)).toBe(false);
    expect(canAccessScreen('admin', 'admin', false)).toBe(false);
  });

  it('keeps user management and disputes admin-only', () => {
    for (const role of nonAdmin) {
      expect(adminTabsFor(role)).not.toContain('users');
      expect(adminTabsFor(role)).not.toContain('disputes');
    }
    expect(adminTabsFor('admin')).toEqual(expect.arrayContaining(['users', 'disputes']));
  });

  it('denies unknown screens', () => {
    expect(canAccessScreen('admin', 'does-not-exist')).toBe(false);
  });

  it('does not offer deprecated roles in View as / role management', () => {
    expect(assignableRoles()).not.toContain('editor');
    expect(assignableRoles()).not.toContain('viewer');
    expect(assignableRoles()).toContain('admin');
  });

  it('keeps public screens open to guests', () => {
    expect(ALL_SCREEN_IDS).toContain('home');
    expect(canAccessScreen(null, 'home', false)).toBe(true);
  });
});
