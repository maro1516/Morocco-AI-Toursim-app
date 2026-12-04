import { describe, it, expect, vi, beforeEach } from 'vitest';

// Per-test answers for the tables session.ts reads.
const state: { session: any; profile: any; roles: any[]; permissions?: string[] | null; profileError?: boolean } = { session: null, profile: null, roles: [] };

vi.mock('../services/supabaseClient', () => {
  const table = (name: string) => {
    const b: any = {};
    b.select = () => b;
    b.eq = () => (name === 'user_roles' ? Promise.resolve({ data: state.roles, error: null }) : b);
    b.maybeSingle = () => (state.profileError ? Promise.reject(new Error('db down')) : Promise.resolve({ data: state.profile, error: null }));
    return b;
  };
  return {
    isSupabaseConfigured: true,
    unwrap: (r: any) => r.data,
    supabase: {
      from: vi.fn(table),
      rpc: vi.fn(() => (state.permissions === null ? Promise.resolve({ data: null, error: { message: 'missing function' } }) : Promise.resolve({ data: state.permissions ?? [], error: null }))),
      auth: {
        getSession: vi.fn(() => Promise.resolve({ data: { session: state.session } })),
        onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
      },
    },
  };
});

const session = { user: { id: 'u1', email: 'amina@example.ma' } };
const load = async () => {
  vi.resetModules();
  const mod = await import('../services/session');
  mod.initSession();
  await vi.waitFor(() => expect(mod.isSessionReady()).toBe(true));
  return mod;
};

describe('session store', () => {
  beforeEach(() => Object.assign(state, { session: null, profile: null, roles: [], permissions: [], profileError: false }));

  it('loads IAM permissions from the database, and none when the call fails (MSJ-291)', async () => {
    Object.assign(state, { session, profile: { id: 'u1', name: 'Owner' }, roles: [{ role: 'admin' }], permissions: ['business_plan.read', 'view_as.use'] });
    expect((await load()).getCurrentUser()?.permissions).toEqual(['business_plan.read', 'view_as.use']);
    Object.assign(state, { permissions: null });
    expect((await load()).getCurrentUser()?.permissions).toEqual([]);
  });

  it('is signed out without a session', async () => {
    const s = await load();
    expect(s.getCurrentUser()).toBeNull();
  });

  it('picks the highest-priority role and sorts roles', async () => {
    Object.assign(state, {
      session, profile: { id: 'u1', email: 'amina@example.ma', name: 'Amina', favorites: ['fes-02'], company_id: null },
      roles: [{ role: 'user' }, { role: 'travel_manager' }],
    });
    const s = await load();
    expect(s.getCurrentUser()).toMatchObject({ id: 'u1', name: 'Amina', role: 'travel_manager', roles: ['travel_manager', 'user'], favorites: ['fes-02'] });
  });

  it('falls back to a safe signed-out state when the profile cannot load', async () => {
    Object.assign(state, { session, profileError: true });
    const s = await load();
    expect(s.getCurrentUser()).toBeNull();
  });
});
