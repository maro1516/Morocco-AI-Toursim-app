// MSJ-227: read-only MCP server for Claude, ChatGPT and other MCP clients. Auth: OAuth 2.1 through Supabase Auth
// (docs/runbooks/mcp-connector.md). Each request uses the caller's own access token with the publishable key, so
// Row Level Security decides everything; this function never holds or uses the service key.
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { handle, protectedResourceMetadata, wwwAuthenticate, type Data } from './server.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const PUBLISHABLE = Deno.env.get('SUPABASE_ANON_KEY') ?? Deno.env.get('SUPABASE_PUBLISHABLE_KEY')!;
const json = (status: number, body: unknown, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...extra } });

function dataFor(token: string, userId: string, clientId: string | null): Data {
  const db = createClient(SUPABASE_URL, PUBLISHABLE, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false } });
  const rows = async (q: PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>) => {
    const { data, error } = await q; if (error) throw new Error(error.message); return data ?? [];
  };
  return {
    myTrips: () => rows(db.from('business_trips').select('city,country,start_date,end_date,purpose,per_diem_expense_id').order('start_date', { ascending: false }).limit(50)),
    // Own claims only: a manager's or finance's wider RLS view belongs to pending_approvals, not here.
    myExpenses: (status, limit = 25) => {
      let q = db.from('expenses').select('expense_date,merchant,category,amount,currency,status,is_compliant,kind').eq('user_id', userId).order('expense_date', { ascending: false }).limit(limit);
      if (status) q = q.eq('status', status);
      return rows(q);
    },
    pendingApprovals: () => rows(db.from('approval_queue').select('expense_date,merchant,category,amount,currency,approval_step').order('expense_date').limit(100)),
    policyRules: async () => {
      const [groups, blocked, policy] = await Promise.all([
        rows(db.from('policy_groups').select('name,max_hotel_price_per_night,max_flight_price,allowed_categories')),
        rows(db.from('blocked_properties').select('name,reason')),
        rows(db.from('travel_policies').select('max_hotel_price_per_night,max_flight_price,allowed_categories').order('created_at', { ascending: false }).limit(1)),
      ]);
      return { company_policy: policy[0] ?? null, policy_groups: groups, blocked_places: blocked };
    },
    savedPlans: (limit = 10) => rows(db.from('saved_itineraries').select('title,summary,style,created_at').order('created_at', { ascending: false }).limit(limit)),
    log: async (tool) => { const { error } = await db.rpc('log_mcp_call', { _tool: tool, _client: clientId }); if (error) throw new Error(error.message); },
  };
}

/** Reads the client_id claim (OAuth clients) without trusting it for anything but the audit log. */
const clientIdOf = (token: string): string | null => {
  try { return JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).client_id ?? null; } catch { return null; }
};

Deno.serve(async (req) => {
  const url = new URL(req.url);
  const base = `${url.origin}${url.pathname.replace(/\/\.well-known\/oauth-protected-resource$/, '').replace(/\/$/, '')}`;
  const metadataUrl = `${base}/.well-known/oauth-protected-resource`;
  if (req.method === 'GET' && url.pathname.endsWith('/.well-known/oauth-protected-resource')) {
    return json(200, protectedResourceMetadata(base, SUPABASE_URL));
  }
  if (req.method !== 'POST') return json(405, { error: 'method_not_allowed' }, { Allow: 'POST' });

  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) return json(401, { error: 'unauthorized' }, { 'WWW-Authenticate': wwwAuthenticate(metadataUrl) });
  const check = createClient(SUPABASE_URL, PUBLISHABLE, { auth: { persistSession: false } });
  const { data: who, error } = await check.auth.getUser(token);
  if (error || !who.user) return json(401, { error: 'invalid_token' }, { 'WWW-Authenticate': wwwAuthenticate(metadataUrl) + ', error="invalid_token"' });

  let body: unknown;
  try { body = await req.json(); } catch { return json(400, { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }); }
  const data = dataFor(token, who.user.id, clientIdOf(token));
  if (Array.isArray(body)) {
    const out = (await Promise.all(body.slice(0, 20).map((m) => handle(m, data)))).filter(Boolean);
    return out.length ? json(200, out) : new Response(null, { status: 202 });
  }
  const res = await handle(body, data);
  return res ? json(200, res) : new Response(null, { status: 202 });
});
