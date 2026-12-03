import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ProfilesPage, DEMO_PROFILES, ADMIN_ONLY_PROFILES } from '../components/ProfilesPage';
import { USER_ROLES } from '../types';

describe('view as every role', () => {
  it('covers every assignable role between the public and admin-only profiles', () => {
    const covered = new Set([...DEMO_PROFILES, ...ADMIN_ONLY_PROFILES].map((p) => p.role));
    expect(USER_ROLES.filter((r) => !covered.has(r))).toEqual([]);
    expect(USER_ROLES).not.toContain('super_admin');
  });
  it('shows the extra roles to admins only', () => {
    const { unmount } = render(<ProfilesPage activeRole="user" onPick={() => {}} />);
    expect(screen.queryByText('Travel agency')).toBeNull();
    unmount();
    render(<ProfilesPage activeRole="admin" onPick={() => {}} isAdmin />);
    expect(screen.getByText('Travel agency')).toBeTruthy();
    expect(screen.getByText('Viewer')).toBeTruthy();
  });
});
