// MSJ-108 crypto adapter: pure CoinGate logic, shared by the Edge Function (Deno) and the unit tests (Node).
// No Deno APIs here, so vitest can import it (test/cryptoPay.test.ts).
//
// CoinGate (API v2) facts this relies on, checked 2026-12-11 on developer.coingate.com:
//   * POST {base}/orders with `Authorization: Token <api token>` creates an order and returns `payment_url`.
//   * Live base https://api.coingate.com/v2, sandbox https://api-sandbox.coingate.com/v2 (separate credentials).
//   * Callbacks are POSTed to `callback_url` when the order status changes, form-encoded or JSON. They are NOT
//     signed. CoinGate's own advice: a unique token per order, then read the order back with GET /orders/:id.
//   * Statuses: new, pending, confirming, paid, invalid, expired, canceled, refunded, partially_refunded.

export const PROVIDER = 'coingate' as const;
export const CURRENCIES = ['EUR', 'USD'] as const;
export type Currency = (typeof CURRENCIES)[number];
export const MAX_AMOUNT = 100_000;

export const COINGATE_STATUSES = [
  'new', 'pending', 'confirming', 'paid', 'invalid', 'expired', 'canceled', 'refunded', 'partially_refunded',
] as const;
export type CoinGateStatus = (typeof COINGATE_STATUSES)[number];

export interface CryptoPayConfig {
  enabled: boolean;
  apiToken: string;
  apiBase: string;
  publicFunctionUrl: string; // https://<project>.supabase.co/functions/v1/crypto-pay
  siteUrl: string;           // where the traveller comes back after paying
  receiveCurrency: string;   // what CoinGate settles to the merchant: EUR, USD, USDC, DO_NOT_CONVERT...
}

export const LIVE_API = 'https://api.coingate.com/v2';
export const SANDBOX_API = 'https://api-sandbox.coingate.com/v2';

/** Reads the configuration from environment variables. Off unless CRYPTO_PAYMENTS_ENABLED is exactly "true". */
export function readConfig(env: (name: string) => string | undefined): CryptoPayConfig {
  const sandbox = (env('COINGATE_ENV') ?? 'sandbox').trim().toLowerCase() !== 'live';
  const supabaseUrl = (env('SUPABASE_URL') ?? '').replace(/\/+$/, '');
  return {
    enabled: (env('CRYPTO_PAYMENTS_ENABLED') ?? '').trim().toLowerCase() === 'true',
    apiToken: (env('COINGATE_API_TOKEN') ?? '').trim(),
    apiBase: sandbox ? SANDBOX_API : LIVE_API,
    publicFunctionUrl: (env('CRYPTO_PAY_FUNCTION_URL') ?? (supabaseUrl ? `${supabaseUrl}/functions/v1/crypto-pay` : '')).replace(/\/+$/, ''),
    siteUrl: (env('PUBLIC_SITE_URL') ?? 'https://moroccoaitour.com').replace(/\/+$/, ''),
    receiveCurrency: (env('COINGATE_RECEIVE_CURRENCY') ?? 'EUR').trim().toUpperCase() || 'EUR',
  };
}

/** Why the function may not create an order now, or null when it can. */
export function configProblem(c: CryptoPayConfig): 'disabled' | 'missing_api_token' | 'missing_function_url' | null {
  if (!c.enabled) return 'disabled';
  if (!c.apiToken) return 'missing_api_token';
  if (!/^https:\/\//.test(c.publicFunctionUrl)) return 'missing_function_url';
  return null;
}

export interface CreateInput { ref: string; amount: number; currency: string }

/** Validates what an admin sends. The database checks the same limits again. */
export function validateCreate(body: unknown): { ok: true; value: CreateInput } | { ok: false; error: string } {
  const b = (body ?? {}) as Record<string, unknown>;
  const ref = String(b.ref ?? '').trim().toUpperCase();
  if (!/^MAT-[0-9A-F]{8}$/.test(ref)) return { ok: false, error: 'invalid_ref' };
  const amount = typeof b.amount === 'number' ? b.amount : Number(String(b.amount ?? '').replace(',', '.'));
  if (!Number.isFinite(amount) || amount <= 0 || amount > MAX_AMOUNT) return { ok: false, error: 'invalid_amount' };
  if (Math.abs(Math.round(amount * 100) - amount * 100) > 1e-6) return { ok: false, error: 'invalid_amount' }; // cents at most
  const currency = String(b.currency ?? '').trim().toUpperCase();
  if (!(CURRENCIES as readonly string[]).includes(currency)) return { ok: false, error: 'invalid_currency' };
  return { ok: true, value: { ref, amount: Math.round(amount * 100) / 100, currency } };
}

/** Body of POST /orders. The callback URL carries the payment id and its one-time token. */
export function buildOrderBody(c: CryptoPayConfig, p: { paymentId: string; token: string; ref: string; amount: number; currency: string }) {
  const callback = `${c.publicFunctionUrl}?action=webhook&pid=${encodeURIComponent(p.paymentId)}&t=${encodeURIComponent(p.token)}`;
  return {
    order_id: p.paymentId,
    price_amount: p.amount,
    price_currency: p.currency,
    receive_currency: c.receiveCurrency,
    title: `Morocco AI Tour ${p.ref}`,
    description: `Booking ${p.ref} on moroccoaitour.com`,
    callback_url: callback,
    success_url: `${c.siteUrl}/my-bookings?paid=${encodeURIComponent(p.ref)}`,
    cancel_url: `${c.siteUrl}/my-bookings`,
    token: p.token,
  };
}

export const STALE_OPEN_SECONDS = 120;

/** Traveller checkout: the body only carries the private request token (64 hex). The amount never comes from it. */
export function validateCheckout(body: unknown): { ok: true; token: string } | { ok: false; error: string } {
  const b = (body ?? {}) as Record<string, unknown>;
  const token = typeof b.token === 'string' ? b.token.trim().toLowerCase() : '';
  return /^[0-9a-f]{64}$/.test(token) ? { ok: true, token } : { ok: false, error: 'bad_token' };
}

/** Row of public.crypto_checkout_target. */
export interface CheckoutTarget {
  request_id: string; ref: string; status: string; amount: number | string | null; currency: string | null;
  open_payment_id: string | null; open_payment_url: string | null; open_payment_age_s: number | null; paid: boolean;
}

/** What to do with a traveller's press on "Pay in crypto". */
export function decideCheckout(t: CheckoutTarget | null):
  | { kind: 'reuse'; url: string; ref: string }
  | { kind: 'replace'; stalePaymentId: string }
  | { kind: 'create'; requestId: string; ref: string; amount: number; currency: Currency }
  | { kind: 'refuse'; status: number; error: string } {
  if (!t) return { kind: 'refuse', status: 404, error: 'request_not_found' };
  if (!['approved', 'confirmed'].includes(t.status)) return { kind: 'refuse', status: 409, error: 'request_not_accepted' };
  if (t.paid) return { kind: 'refuse', status: 409, error: 'already_paid' };
  if (t.open_payment_id) {
    if (t.open_payment_url?.startsWith('https://')) return { kind: 'reuse', url: t.open_payment_url, ref: t.ref };
    // An order left half-open (no page after 2 minutes) is marked failed so the traveller can try again.
    if ((t.open_payment_age_s ?? 0) > STALE_OPEN_SECONDS) return { kind: 'replace', stalePaymentId: t.open_payment_id };
    return { kind: 'refuse', status: 409, error: 'payment_in_progress' };
  }
  const amount = Number(t.amount);
  if (t.amount == null || !Number.isFinite(amount) || amount <= 0 || amount > MAX_AMOUNT) return { kind: 'refuse', status: 409, error: 'no_price_yet' };
  if (!(CURRENCIES as readonly string[]).includes(t.currency ?? '')) return { kind: 'refuse', status: 409, error: 'no_price_yet' };
  return { kind: 'create', requestId: t.request_id, ref: t.ref, amount, currency: t.currency as Currency };
}

export function isCoinGateStatus(s: unknown): s is CoinGateStatus {
  return typeof s === 'string' && (COINGATE_STATUSES as readonly string[]).includes(s);
}

/** Reads a callback body, JSON or form-encoded. Only the order id is trusted enough to read the order back. */
export function parseCallback(contentType: string | null, raw: string): { id: string; token?: string } | null {
  let data: Record<string, unknown> = {};
  try {
    if ((contentType ?? '').includes('application/json')) data = JSON.parse(raw || '{}');
    else data = Object.fromEntries(new URLSearchParams(raw));
  } catch { return null; }
  const id = String(data.id ?? '').trim();
  if (!/^[0-9]{1,20}$/.test(id)) return null;
  return { id, token: typeof data.token === 'string' ? data.token : undefined };
}

export interface CoinGateOrder {
  id: number | string; status: string; order_id?: string; price_amount?: string | number; price_currency?: string;
  pay_amount?: string | number | null; pay_currency?: string | null;
  receive_amount?: string | number | null; receive_currency?: string | null; payment_url?: string;
}

const num = (v: unknown): number | null => {
  const n = typeof v === 'number' ? v : Number(v);
  return v === null || v === undefined || v === '' || !Number.isFinite(n) ? null : n;
};

/**
 * Checks an order read back from CoinGate against the payment we stored: same order, our payment id,
 * same price and currency. Returns the fields to record, or the reason to refuse.
 */
export function checkOrder(
  order: CoinGateOrder,
  stored: { id: string; provider_order_id: string | null; amount: number; currency: string },
): { ok: true; status: CoinGateStatus; orderId: string; payAmount: number | null; payCurrency: string | null; receiveAmount: number | null; receiveCurrency: string | null }
  | { ok: false; error: string } {
  const orderId = String(order.id ?? '');
  if (!orderId) return { ok: false, error: 'order_without_id' };
  if (stored.provider_order_id && stored.provider_order_id !== orderId) return { ok: false, error: 'order_mismatch' };
  if (order.order_id !== undefined && String(order.order_id) !== stored.id) return { ok: false, error: 'payment_mismatch' };
  if (!isCoinGateStatus(order.status)) return { ok: false, error: 'unknown_status' };
  const price = num(order.price_amount);
  if (price !== null && Math.abs(price - Number(stored.amount)) > 0.005) return { ok: false, error: 'amount_mismatch' };
  if (order.price_currency && order.price_currency.toUpperCase() !== stored.currency) return { ok: false, error: 'currency_mismatch' };
  return {
    ok: true, status: order.status, orderId,
    payAmount: num(order.pay_amount), payCurrency: order.pay_currency ?? null,
    receiveAmount: num(order.receive_amount), receiveCurrency: order.receive_currency ?? null,
  };
}

// ---- Tokens (Web Crypto: available in Deno and Node 20+) ----

export function newToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Constant-time comparison of two hex strings of the same length. */
export function safeEqualHex(a: string, b: string): boolean {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
