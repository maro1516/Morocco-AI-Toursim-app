// Account self-service (S3-03): permanently delete the caller's account.
// Also, for admins only (MSJ-40): send the sign-up email for a company invite.
// Removes receipt files, then the auth user; database rows cascade (on delete cascade)
// or are anonymised (on delete set null) as defined in the schema.
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';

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

Deno.serve(withCors(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return reply(405, { error: 'method_not_allowed' });

  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '') ?? '';
  const { data: auth } = token.startsWith('eyJ') ? await admin.auth.getUser(token) : { data: { user: null } };
  const user = auth.user;
  if (!user) return reply(401, { error: 'sign_in_required' });

  const body = await req.json().catch(() => ({}));

  // Admins: email an invitation to join (the company and role were recorded by admin_invite_to_company).
  if (body?.action === 'invite') {
    const { data: isAdmin } = await admin.from('user_roles').select('role').eq('user_id', user.id).eq('role', 'admin').maybeSingle();
    if (!isAdmin) return reply(403, { error: 'admins_only' });
    const email = String(body.email ?? '').trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 254) return reply(400, { error: 'invalid_email' });
    const { data: pending } = await admin.from('company_invites').select('id').eq('email', email).is('accepted_at', null).limit(1);
    if (!pending?.length) return reply(400, { error: 'no_pending_invite' });
    const { error: invError } = await admin.auth.admin.inviteUserByEmail(email, { redirectTo: 'https://moroccoaitour.com/' });
    if (invError) return reply(502, { error: 'invite_failed', detail: invError.message.slice(0, 200) });
    return reply(200, { invited: true });
  }

  if (body?.action !== 'delete' || body?.confirm !== 'DELETE') return reply(400, { error: 'confirmation_required' });

  // 1. Receipt files in the user's folder (paged; storage does not cascade).
  for (;;) {
    const { data: files, error } = await admin.storage.from('receipts').list(user.id, { limit: 100 });
    if (error) return reply(500, { error: 'storage_list_failed' });
    if (!files?.length) break;
    const { error: rmError } = await admin.storage.from('receipts').remove(files.map((f) => `${user.id}/${f.name}`));
    if (rmError) return reply(500, { error: 'storage_delete_failed' });
  }

  // 1b. Profile pictures (MSJ-18).
  {
    const { data: pics } = await admin.storage.from('avatars').list(user.id, { limit: 100 });
    if (pics?.length) await admin.storage.from('avatars').remove(pics.map((f) => `${user.id}/${f.name}`));
  }

  // 2. Audit entry (kept, but no longer linked to a person once the user is gone).
  await admin.from('audit_logs').insert({ user_id: user.id, action: 'ACCOUNT_DELETED', details: 'Self-service deletion', status: 'success' });

  // 3. The auth user; profile, roles, bookings, expenses, itineraries... cascade.
  const { error: delError } = await admin.auth.admin.deleteUser(user.id);
  if (delError) return reply(500, { error: 'delete_failed' });
  return reply(200, { deleted: true });
}));
