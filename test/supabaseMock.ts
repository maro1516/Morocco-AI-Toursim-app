// Offline stand-in for services/supabaseClient: every query resolves empty,
// auth has no session, AI calls fail as "offline" so the guide answers.
import { vi } from 'vitest';

const result = { data: [], error: null, count: 0 };
const single = { data: null, error: null };

function builder(): any {
  const b: any = {};
  for (const m of ['select', 'insert', 'update', 'delete', 'eq', 'neq', 'gte', 'order', 'limit', 'filter']) b[m] = () => b;
  b.single = () => Promise.resolve(single);
  b.maybeSingle = () => Promise.resolve(single);
  b.then = (resolve: (v: unknown) => unknown, reject?: (e: unknown) => unknown) => Promise.resolve(result).then(resolve, reject);
  return b;
}

const channel: any = { on: () => channel, subscribe: () => channel };

export const supabaseMock = {
  from: vi.fn(() => builder()),
  rpc: vi.fn(() => Promise.resolve(single)),
  channel: vi.fn(() => channel),
  removeChannel: vi.fn(),
  auth: {
    getSession: vi.fn(() => Promise.resolve({ data: { session: null }, error: null })),
    onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
    signInWithPassword: vi.fn(() => Promise.resolve({ data: {}, error: null })),
    signUp: vi.fn(() => Promise.resolve({ data: { session: null }, error: null })),
    signInWithOAuth: vi.fn(() => Promise.resolve({ data: {}, error: null })),
    signOut: vi.fn(() => Promise.resolve({ error: null })),
  },
  storage: { from: vi.fn(() => ({ upload: vi.fn(() => Promise.resolve({ data: { path: 'x' }, error: null })) })) },
  functions: { invoke: vi.fn(() => Promise.resolve({ data: null, error: new Error('offline') })) },
};

export const supabaseClientModule = {
  supabase: supabaseMock,
  isSupabaseConfigured: true,
  unwrap: <T,>(r: { data: T | null; error: { message: string } | null }, what: string): T => {
    if (r.error) throw new Error(`${what}: ${r.error.message}`);
    return r.data as T;
  },
};
