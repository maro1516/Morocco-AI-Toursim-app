// Single entry point for every AI feature (ADR-004): the Gemini key stays in
// Supabase secrets, each call is rate limited and recorded in ai_usage.
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { isConfigured, MODEL } from './gemini.ts';
import { BadRequest, TASKS } from './tasks.ts';
import { clientIp, decide } from './ratelimit.ts';

// Browsers may call this function only from our own sites (MSJ-9); other sites get our origin back and are refused.
const ALLOWED_ORIGINS = new Set([
  'https://moroccoaitour.com', 'https://www.moroccoaitour.com',
  'https://gen-lang-client-0843107815.web.app', 'https://gen-lang-client-0843107815.firebaseapp.com',
]);
const allowOrigin = (o: string | null) =>
  o && (ALLOWED_ORIGINS.has(o) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o)) ? o : 'https://moroccoaitour.com';
const withCors = (handler: (req: Request) => Promise<Response>) => async (req: Request) => {
  const res = await handler(req);
  const headers = new Headers(res.headers);
  headers.set('Access-Control-Allow-Origin', allowOrigin(req.headers.get('Origin')));
  headers.set('Vary', 'Origin');
  return new Response(res.body, { status: res.status, headers });
};
const cors = {
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
});

async function sha256(text: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Signed-in user id from the bearer token, or null for guests. */
async function userFrom(req: Request): Promise<string | null> {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
  if (!token || !token.startsWith('eyJ')) return null; // publishable key, not a session
  const { data } = await admin.auth.getUser(token);
  return data.user?.id ?? null;
}

Deno.serve(withCors(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return reply(405, { error: 'method_not_allowed' });

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return reply(400, { error: 'invalid_json' });
  }
  const name = String(body.task ?? '');
  const task = TASKS[name];
  if (!task) return reply(400, { error: 'unknown_task' });

  const userId = await userFrom(req);
  if (!userId && !task.guestAllowed) return reply(401, { error: 'sign_in_required' });
  if (!isConfigured()) return reply(503, { error: 'not_configured' });

  // MSJ-266: key guests on the platform-added hop (never the client-sent one), cap all guests together,
  // and refuse the call if the counters cannot be read (fail closed).
  const clientKey = userId ? null : await sha256(`${clientIp(req.headers)}:${Deno.env.get('SUPABASE_URL')}`);
  const since = new Date(Date.now() - 3600_000).toISOString();
  const counter = () => admin.from('ai_usage').select('id', { count: 'exact', head: true }).gte('created_at', since);
  const own = await (userId ? counter().eq('user_id', userId) : counter().eq('client_key', clientKey));
  const allGuests = userId ? undefined : await counter().is('user_id', null);
  const verdict = decide(Boolean(userId), own, allGuests);
  if (!verdict.ok) {
    if (verdict.status === 503) console.error('rate-limit count failed', String((own.error ?? allGuests?.error) ?? 'null count'));
    return reply(verdict.status, { error: verdict.error });
  }

  try {
    const { data, tokens } = await task.run(body);
    const { error } = await admin.from('ai_usage').insert({
      user_id: userId, client_key: clientKey, endpoint: `${name}:${MODEL}`, tokens: tokens ?? null,
    });
    if (error) console.error('ai_usage insert failed', error.message);
    return reply(200, data);
  } catch (err) {
    if (err instanceof BadRequest) return reply(400, { error: err.message });
    console.error(`task ${name} failed`, err);
    return reply(502, { error: 'ai_failed' });
  }
}));
