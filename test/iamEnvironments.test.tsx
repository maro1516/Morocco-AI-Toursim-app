// MSJ-291/292: environments, feature matrix, admin-only "view as", business plan served by the database.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, renderHook, act } from '@testing-library/react';

vi.mock('../services/supabaseClient', async () => (await import('./supabaseMock')).supabaseClientModule);

describe('environments', () => {
  it('reads VITE_APP_ENV and falls back by build type', async () => {
    const { resolveEnv } = await import('../config/environment');
    expect(resolveEnv('preprod', false)).toBe('preprod');
    expect(resolveEnv(undefined, true)).toBe('development');
    expect(resolveEnv(undefined, false)).toBe('production');
    expect(resolveEnv('staging', false)).toBe('production');
  });
});

describe('feature matrix', () => {
  it('switches a feature by environment and permission', async () => {
    const { featureOn, featureAllowed, FEATURES } = await import('../config/features');
    expect(FEATURES.find((f) => f.id === 'plan')?.permission).toBe('business_plan.read');
    expect(FEATURES.find((f) => f.id === 'profiles')?.permission).toBe('view_as.use');
    expect(featureOn('home', 'production')).toBe(true); // not managed: always on
    expect(featureAllowed('plan', [], 'production')).toBe(false);
    expect(featureAllowed('plan', ['business_plan.read'], 'production')).toBe(true);
  });
  it('only uses permission keys the database knows', async () => {
    const { FEATURES } = await import('../config/features');
    const { PERMISSIONS } = await import('../services/iam');
    for (const f of FEATURES) if (f.permission) expect(PERMISSIONS).toContain(f.permission);
  });
});

const mocks = vi.hoisted(() => ({ user: null as any }));
vi.mock('../services/session', () => ({
  initSession: () => {}, isSessionReady: () => true, signOut: vi.fn(),
  getCurrentUser: () => mocks.user, subscribeSession: () => () => {},
}));

describe('view as is admin only', () => {
  beforeEach(async () => { (await import('../services/demo')).setDemoRole(null); });

  it('a non-admin cannot switch to a role they do not hold', async () => {
    mocks.user = { id: 'u', role: 'employee', roles: ['employee'], permissions: [] };
    const { useAuth } = await import('../hooks/useAuth');
    const { result } = renderHook(() => useAuth());
    act(() => result.current.setActiveRole('finance_manager'));
    expect(result.current.demoRole).toBeNull();
    expect(result.current.activeRole).toBe('employee');
  });

  it('a demo role left in storage is ignored without view_as.use', async () => {
    (await import('../services/demo')).setDemoRole('admin');
    mocks.user = { id: 'u', role: 'user', roles: ['user'], permissions: [] };
    const { useAuth } = await import('../hooks/useAuth');
    const { result } = renderHook(() => useAuth());
    expect(result.current.demoRole).toBeNull();
    expect(result.current.activeRole).toBe('user');
  });

  it('the admin can view as any role', async () => {
    mocks.user = { id: 'a', role: 'admin', roles: ['admin'], permissions: ['view_as.use'] };
    const { useAuth } = await import('../hooks/useAuth');
    const { result } = renderHook(() => useAuth());
    act(() => result.current.setActiveRole('agency_manager'));
    expect(result.current.demoRole).toBe('agency_manager');
    expect(result.current.permissions).toEqual(['view_as.use']);
  });
});

describe('business plan page', () => {
  it('is not in the bundle: without a row from the database it shows "Admin only"', async () => {
    const { BusinessPlanPage } = await import('../components/BusinessPlanPage');
    render(<BusinessPlanPage />);
    expect(await screen.findByText('Admin only')).toBeDefined();
    expect(screen.queryByText(/Evaneos/)).toBeNull();
  });

  it('renders the document the database returns', async () => {
    const { supabaseMock } = await import('./supabaseMock');
    const doc = { kicker: 'Internal', sections: [{ id: 's1', title: '1. Business model', blocks: [
      { type: 'p', text: 'Inspired by Evaneos.' },
      { type: 'checklist', items: [{ text: 'Sell 3 pilots', done: false }] },
      { type: 'table', head: ['Side', 'Gets'], rows: [['Riads', 'Leads']] },
    ] }] };
    const b: any = { select: () => b, eq: () => b, maybeSingle: () => Promise.resolve({ data: { title: 'Business plan & functional specification', body: doc, updated_at: '2026-12-04T00:00:00Z' }, error: null }) };
    supabaseMock.from.mockImplementationOnce(() => b);
    const { BusinessPlanPage } = await import('../components/BusinessPlanPage');
    render(<BusinessPlanPage />);
    expect(await screen.findByRole('heading', { name: /Business plan & functional specification/ })).toBeDefined();
    expect(screen.getByText('Inspired by Evaneos.')).toBeDefined();
    expect(screen.getByText('Sell 3 pilots')).toBeDefined();
    expect(screen.getByText('Leads')).toBeDefined();
  });
});
