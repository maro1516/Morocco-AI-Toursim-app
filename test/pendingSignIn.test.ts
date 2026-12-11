// Redirect sign-ins (Google, magic link) are counted when the session arrives (MSJ-477).
import { describe, it, expect, vi, beforeEach } from 'vitest';

const track = vi.fn();
vi.mock('../services/telemetry', () => ({ track: (...a: unknown[]) => track(...a) }));
let authCb: ((event: string, session: unknown) => void) | undefined;
vi.mock('../services/supabaseClient', () => ({
  unwrap: (r: { data: unknown }) => r.data,
  getAuthProviders: vi.fn(),
  supabase: {
    from: () => { const b: any = {}; b.select = () => b; b.eq = () => Promise.resolve({ data: [], error: null }); b.maybeSingle = () => Promise.resolve({ data: null, error: null }); return b; },
    rpc: () => Promise.resolve({ data: [], error: null }),
    auth: {
      getSession: () => Promise.resolve({ data: { session: null } }),
      onAuthStateChange: (cb: typeof authCb) => { authCb = cb; return { data: { subscription: { unsubscribe: vi.fn() } } }; },
    },
  },
}));

describe('redirect sign-in tracking', () => {
  beforeEach(() => { localStorage.clear(); track.mockClear(); vi.resetModules(); });

  it('counts one sign-in with its method when the session arrives, and only once', async () => {
    const s = await import('../services/session');
    s.initSession();
    s.markPendingSignIn('magic_link');
    authCb!('SIGNED_IN', { user: { id: 'u1' } });
    authCb!('SIGNED_IN', { user: { id: 'u1' } });
    expect(track).toHaveBeenCalledTimes(1);
    expect(track).toHaveBeenCalledWith('sign_in', { method: 'magic_link' });
  });

  it('ignores session refreshes with no pending sign-in, and stale markers', async () => {
    const s = await import('../services/session');
    s.initSession();
    authCb!('SIGNED_IN', { user: { id: 'u1' } });
    localStorage.setItem('mat_pending_signin', JSON.stringify({ method: 'google', at: Date.now() - 2 * 60 * 60 * 1000 }));
    authCb!('SIGNED_IN', { user: { id: 'u1' } });
    expect(track).not.toHaveBeenCalled();
  });
});
