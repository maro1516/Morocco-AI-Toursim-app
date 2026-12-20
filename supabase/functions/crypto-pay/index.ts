// MSJ-108 crypto adapter (CoinGate hosted checkout). Switched OFF unless CRYPTO_PAYMENTS_ENABLED=true.
//   POST {action:'create', ref, amount, currency}   admin only (JWT): creates the CoinGate order for one booking
//                                                   request and returns its hosted payment page.
//   POST {action:'checkout', token}                 traveller (no account): opens or reuses the CoinGate order for
//                                                   the price the host set on an accepted request (migration
//                                                   20261220000100). The amount is read from the database only.
//   POST ?action=webhook&pid=<payment id>&t=<token> CoinGate callback (no JWT: deploy with verify_jwt = false).
//                                                   Checks the per-payment token, reads the order back from the
//                                                   CoinGate API (callbacks are not signed), then records the
//                                                   status through public.record_payment_event (idempotent).
// Secrets live in Supabase function secrets only: COINGATE_API_TOKEN (never in the frontend or the repo).
// Legal note and switch-on steps: docs/runbooks/crypto-payments.md.
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import {
  PROVIDER, buildOrderBody, checkOrder, configProblem, newToken, parseCallback, readConfig, safeEqualHex, sha256Hex,
  validateCreate, validateCheckout, decideCheckout, isCoinGateStatus, type CheckoutTarget, type CoinGateOrder,
} from './coingate.ts';

const ALLOWED_ORIGINS = new Set([
  'https://moroccoaitour.com', 'https://www.moroccoaitour.com', 'https://pp.moroccoaitour.com',
  'https://gen-lang-client-0843107815.web.app', 'https://gen-lang-client-0843107815.firebaseapp.com',
]);
const allowOrigin = (o: string | null) =>
  o && (ALLOWED_ORIGINS.has(o) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o)) ? o : 'https://moroccoaitour.com';
const cors = {
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (status: number, body: unknown, origin: string | null = null) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': allowOrigin(origin), Vary: 'Origin' },
  });

const config = readConfig((name) => Deno.env.get(name));
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
});

async function coingate(path: string, init: RequestInit = {}): Promise<{ ok: boolean; status: number; data: unknown }> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15_000);
  try {
    const res = await fetch(`${config.apiBase}${path}`, {
      ...init,
      signal: ctrl.signal,
      headers: { Authorization: `Token ${config.apiToken}`, Accept: 'application/json', 'Content-Type': 'application/json', ...(init.headers ?? {}) },
    });
    const data = await res.json().catch(() => null);
    return { ok: res.ok, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: null };
  } finally {
    clearTimeout(timer);
  }
}

async function createPayment(req: Request, body: unknown): Promise<Response> {
  const origin = req.headers.get('Origin');
  const problem = configProblem(config);
  if (problem) return reply(problem === 'disabled' ? 403 : 503, { error: problem === 'disabled' ? 'crypto_payments_disabled' : problem }, origin);

  const jwt = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '') ?? '';
  const { data: auth } = jwt.startsWith('eyJ') ? await db.auth.getUser(jwt) : { data: { user: null } };
  const user = auth.user;
  if (!user) return reply(401, { error: 'sign_in_required' }, origin);
  const { data: isAdmin } = await db.from('user_roles').select('role').eq('user_id', user.id).eq('role', 'admin').maybeSingle();
  if (!isAdmin) return reply(403, { error: 'admins_only' }, origin);

  const parsed = validateCreate(body);
  if (!parsed.ok) return reply(400, { error: parsed.error }, origin);
  const { ref, amount, currency } = parsed.value;

  const { data: request } = await db.from('guest_booking_requests').select('id, status').eq('ref', ref).maybeSingle();
  if (!request) return reply(404, { error: 'request_not_found' }, origin);
  // Only a request the host has accepted can be paid: the amount comes from that answer, never from us.
  if (!['approved', 'confirmed'].includes(request.status)) return reply(409, { error: 'request_not_accepted' }, origin);

  return openOrder({ requestId: request.id, ref, amount, currency, createdBy: user.id }, origin);
}

// Inserts the payment, then opens the CoinGate order for it. A unique index allows one open payment per request,
// so two presses at once give one order: the second one gets the first one's page.
async function openOrder(
  p: { requestId: string; ref: string; amount: number; currency: string; createdBy: string | null }, origin: string | null,
): Promise<Response> {
  const token = newToken();
  const { data: payment, error: insError } = await db.from('payments').insert({
    booking_request_id: p.requestId, provider: PROVIDER, amount: p.amount, currency: p.currency,
    callback_token_hash: await sha256Hex(token), created_by: p.createdBy,
  }).select('id').single();
  if (insError?.code === '23505') return reply(409, { error: 'payment_in_progress' }, origin);
  if (insError || !payment) return reply(500, { error: 'payment_insert_failed' }, origin);

  const order = await coingate('/orders', {
    method: 'POST',
    body: JSON.stringify(buildOrderBody(config, { paymentId: payment.id, token, ref: p.ref, amount: p.amount, currency: p.currency })),
  });
  const o = order.data as CoinGateOrder | null;
  if (!order.ok || !o?.id || typeof o.payment_url !== 'string' || !o.payment_url.startsWith('https://')) {
    await db.from('payments').update({ status: 'failed' }).eq('id', payment.id);
    return reply(502, { error: 'provider_order_failed', provider_status: order.status }, origin);
  }
  const status = isCoinGateStatus(o.status) ? o.status : 'new';
  await db.from('payments').update({ provider_order_id: String(o.id), payment_url: o.payment_url, status }).eq('id', payment.id);
  return reply(200, { ref: p.ref, payment_url: o.payment_url, status }, origin);
}

// Traveller press on "Pay in crypto" (no account: the private request token proves who they are).
async function travellerCheckout(req: Request, body: unknown): Promise<Response> {
  const origin = req.headers.get('Origin');
  const problem = configProblem(config);
  if (problem) return reply(problem === 'disabled' ? 403 : 503, { error: problem === 'disabled' ? 'crypto_payments_disabled' : problem }, origin);
  const parsed = validateCheckout(body);
  if (!parsed.ok) return reply(400, { error: parsed.error }, origin);
  const { data, error } = await db.rpc('crypto_checkout_target', { _token: parsed.token });
  if (error) return reply(500, { error: 'lookup_failed' }, origin);
  let decision = decideCheckout(((data ?? []) as CheckoutTarget[])[0] ?? null);
  if (decision.kind === 'replace') {
    await db.from('payments').update({ status: 'failed' }).eq('id', decision.stalePaymentId).is('payment_url', null);
    const again = await db.rpc('crypto_checkout_target', { _token: parsed.token });
    decision = decideCheckout(((again.data ?? []) as CheckoutTarget[])[0] ?? null);
    if (decision.kind === 'replace') return reply(409, { error: 'payment_in_progress' }, origin);
  }
  if (decision.kind === 'refuse') return reply(decision.status, { error: decision.error }, origin);
  if (decision.kind === 'reuse') return reply(200, { ref: decision.ref, payment_url: decision.url, status: 'new' }, origin);
  return openOrder({ requestId: decision.requestId, ref: decision.ref, amount: decision.amount, currency: decision.currency, createdBy: null }, origin);
}

async function webhook(req: Request, url: URL): Promise<Response> {
  if (!config.apiToken) return reply(503, { error: 'missing_api_token' });
  const pid = url.searchParams.get('pid') ?? '';
  const token = url.searchParams.get('t') ?? '';
  if (!/^[0-9a-f-]{36}$/i.test(pid) || !/^[0-9a-f]{64}$/.test(token)) return reply(400, { error: 'bad_callback_url' });

  const raw = await req.text();
  const callback = parseCallback(req.headers.get('Content-Type'), raw.slice(0, 20_000));
  if (!callback) return reply(400, { error: 'bad_callback_body' });

  const { data: payment } = await db.from('payments')
    .select('id, provider, provider_order_id, amount, currency, callback_token_hash').eq('id', pid).maybeSingle();
  if (!payment || payment.provider !== PROVIDER) return reply(404, { error: 'payment_not_found' });
  if (!safeEqualHex(await sha256Hex(token), payment.callback_token_hash)) return reply(401, { error: 'bad_token' });
  if (callback.token && callback.token !== token) return reply(401, { error: 'bad_token' });

  // Never trust the callback body: read the order back from CoinGate.
  const orderId = payment.provider_order_id ?? callback.id;
  const fetched = await coingate(`/orders/${encodeURIComponent(orderId)}`, { method: 'GET' });
  if (!fetched.ok || !fetched.data) return reply(502, { error: 'provider_read_failed', provider_status: fetched.status });
  const checked = checkOrder(fetched.data as CoinGateOrder, { ...payment, amount: Number(payment.amount) });
  if (!checked.ok) return reply(409, { error: checked.error });

  const { data: result, error } = await db.rpc('record_payment_event', {
    _payment_id: payment.id, _provider: PROVIDER, _provider_order_id: checked.orderId, _status: checked.status,
    _payload: { id: checked.orderId, status: checked.status, source: 'api_read_back' },
    _pay_amount: checked.payAmount, _pay_currency: checked.payCurrency,
    _receive_amount: checked.receiveAmount, _receive_currency: checked.receiveCurrency,
  });
  if (error) return reply(500, { error: 'record_failed' });
  return reply(200, { result });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: { ...cors, 'Access-Control-Allow-Origin': allowOrigin(req.headers.get('Origin')) } });
  if (req.method !== 'POST') return reply(405, { error: 'method_not_allowed' });
  const url = new URL(req.url);
  if (url.searchParams.get('action') === 'webhook') return webhook(req, url);
  const body = await req.json().catch(() => ({}));
  if ((body as Record<string, unknown>)?.action === 'checkout') return travellerCheckout(req, body);
  return createPayment(req, body);
});
