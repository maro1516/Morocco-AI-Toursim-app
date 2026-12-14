// MSJ-108: CoinGate adapter logic (Edge Function crypto-pay) and the off-by-default switch.
import { describe, it, expect } from 'vitest';
import {
  readConfig, configProblem, validateCreate, buildOrderBody, parseCallback, checkOrder, newToken, sha256Hex, safeEqualHex,
  SANDBOX_API, LIVE_API,
} from '../supabase/functions/crypto-pay/coingate';
import { FEATURES, featureOn } from '../config/features';
import { canPay, latestByRef, validatePaymentForm, cryptoPaymentsOn, fetchPaymentsForTokens, CRYPTO_COPY } from '../services/cryptoPayments';

const env = (vars: Record<string, string>) => (name: string) => vars[name];

describe('crypto payments are off by default', () => {
  it('the server refuses to create orders unless CRYPTO_PAYMENTS_ENABLED is exactly true', () => {
    expect(configProblem(readConfig(env({})))).toBe('disabled');
    expect(configProblem(readConfig(env({ CRYPTO_PAYMENTS_ENABLED: 'yes', COINGATE_API_TOKEN: 'x', SUPABASE_URL: 'https://p.supabase.co' })))).toBe('disabled');
    expect(configProblem(readConfig(env({ CRYPTO_PAYMENTS_ENABLED: 'true', SUPABASE_URL: 'https://p.supabase.co' })))).toBe('missing_api_token');
    expect(configProblem(readConfig(env({ CRYPTO_PAYMENTS_ENABLED: 'true', COINGATE_API_TOKEN: 'x' })))).toBe('missing_function_url');
    expect(configProblem(readConfig(env({ CRYPTO_PAYMENTS_ENABLED: 'true', COINGATE_API_TOKEN: 'x', SUPABASE_URL: 'https://p.supabase.co' })))).toBeNull();
  });
  it('uses the CoinGate sandbox unless COINGATE_ENV=live', () => {
    expect(readConfig(env({})).apiBase).toBe(SANDBOX_API);
    expect(readConfig(env({ COINGATE_ENV: 'live' })).apiBase).toBe(LIVE_API);
    expect(readConfig(env({ SUPABASE_URL: 'https://p.supabase.co/' })).publicFunctionUrl).toBe('https://p.supabase.co/functions/v1/crypto-pay');
  });
  it('the screens are off in every environment', () => {
    expect(FEATURES.find((f) => f.id === 'crypto_payments')?.envs).toEqual([]);
    for (const e of ['development', 'preprod', 'production'] as const) expect(featureOn('crypto_payments', e)).toBe(false);
    expect(cryptoPaymentsOn()).toBe(false);
  });
  it('the client asks nothing from the server while off', async () => {
    await expect(fetchPaymentsForTokens(['a'.repeat(64)])).resolves.toEqual([]);
  });
});

describe('order creation', () => {
  it('validates what the admin sends', () => {
    expect(validateCreate({ ref: 'mat-1a2b3c4d', amount: '120,5', currency: 'eur' })).toEqual({ ok: true, value: { ref: 'MAT-1A2B3C4D', amount: 120.5, currency: 'EUR' } });
    expect(validateCreate({ ref: 'X', amount: 1, currency: 'EUR' })).toEqual({ ok: false, error: 'invalid_ref' });
    expect(validateCreate({ ref: 'MAT-1A2B3C4D', amount: 0, currency: 'EUR' })).toEqual({ ok: false, error: 'invalid_amount' });
    expect(validateCreate({ ref: 'MAT-1A2B3C4D', amount: 1.234, currency: 'EUR' })).toEqual({ ok: false, error: 'invalid_amount' });
    expect(validateCreate({ ref: 'MAT-1A2B3C4D', amount: 100001, currency: 'EUR' })).toEqual({ ok: false, error: 'invalid_amount' });
    expect(validateCreate({ ref: 'MAT-1A2B3C4D', amount: 10, currency: 'MAD' })).toEqual({ ok: false, error: 'invalid_currency' });
  });
  it('builds the CoinGate order with our payment id, a callback token and the return pages', () => {
    const cfg = readConfig(env({ SUPABASE_URL: 'https://p.supabase.co', PUBLIC_SITE_URL: 'https://pp.moroccoaitour.com' }));
    const body = buildOrderBody(cfg, { paymentId: 'pid-1', token: 'f'.repeat(64), ref: 'MAT-1A2B3C4D', amount: 120, currency: 'EUR' });
    expect(body).toMatchObject({ order_id: 'pid-1', price_amount: 120, price_currency: 'EUR', receive_currency: 'EUR', token: 'f'.repeat(64) });
    expect(body.callback_url).toBe(`https://p.supabase.co/functions/v1/crypto-pay?action=webhook&pid=pid-1&t=${'f'.repeat(64)}`);
    expect(body.success_url).toBe('https://pp.moroccoaitour.com/my-bookings?paid=MAT-1A2B3C4D');
  });
});

describe('webhook', () => {
  const stored = { id: 'pid-1', provider_order_id: '777', amount: 120, currency: 'EUR' };
  it('reads JSON and form callbacks, and refuses junk', () => {
    expect(parseCallback('application/json', '{"id":777,"status":"paid","token":"t"}')).toEqual({ id: '777', token: 't' });
    expect(parseCallback('application/x-www-form-urlencoded', 'id=777&status=paid')).toEqual({ id: '777', token: undefined });
    expect(parseCallback('application/json', '{bad')).toBeNull();
    expect(parseCallback('application/json', '{"id":"../admin"}')).toBeNull();
  });
  it('accepts an order read back from CoinGate only when it matches the stored payment', () => {
    const order = { id: 777, order_id: 'pid-1', status: 'paid', price_amount: '120.0', price_currency: 'EUR', pay_amount: '0.002', pay_currency: 'BTC', receive_amount: '118.8', receive_currency: 'EUR' };
    expect(checkOrder(order, stored)).toEqual({ ok: true, status: 'paid', orderId: '777', payAmount: 0.002, payCurrency: 'BTC', receiveAmount: 118.8, receiveCurrency: 'EUR' });
    expect(checkOrder({ ...order, id: 778 }, stored)).toEqual({ ok: false, error: 'order_mismatch' });
    expect(checkOrder({ ...order, order_id: 'other' }, stored)).toEqual({ ok: false, error: 'payment_mismatch' });
    expect(checkOrder({ ...order, price_amount: '1' }, stored)).toEqual({ ok: false, error: 'amount_mismatch' });
    expect(checkOrder({ ...order, price_currency: 'USD' }, stored)).toEqual({ ok: false, error: 'currency_mismatch' });
    expect(checkOrder({ ...order, status: 'hacked' }, stored)).toEqual({ ok: false, error: 'unknown_status' });
  });
  it('per-payment tokens: random, hashed, compared in constant time', async () => {
    const a = newToken(); const b = newToken();
    expect(a).toMatch(/^[0-9a-f]{64}$/); expect(a).not.toBe(b);
    const h = await sha256Hex('abc');
    expect(h).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    expect(safeEqualHex(h, h)).toBe(true);
    expect(safeEqualHex(h, h.slice(0, -1) + '0')).toBe(false);
    expect(safeEqualHex(h, 'short')).toBe(false);
  });
});

describe('client helpers', () => {
  it('only offers the payment page while the order can be paid', () => {
    expect(canPay({ status: 'pending', payment_url: 'https://x' })).toBe(true);
    expect(canPay({ status: 'paid', payment_url: 'https://x' })).toBe(false);
    expect(canPay({ status: 'new', payment_url: null })).toBe(false);
  });
  it('keeps the newest payment per booking', () => {
    const rows = [
      { ref: 'MAT-1', status: 'paid', amount: 1, currency: 'EUR', payment_url: null, updated_at: '2' },
      { ref: 'MAT-1', status: 'expired', amount: 1, currency: 'EUR', payment_url: null, updated_at: '1' },
    ] as const;
    expect(latestByRef([...rows])['MAT-1']?.status).toBe('paid');
  });
  it('checks the admin form before calling the server', () => {
    expect(validatePaymentForm({ ref: 'MAT-1A2B3C4D', amount: '99.90', currency: 'USD' })).toBeNull();
    expect(validatePaymentForm({ ref: 'MAT-1', amount: '1', currency: 'EUR' })).toBe('ref');
    expect(validatePaymentForm({ ref: 'MAT-1A2B3C4D', amount: 'abc', currency: 'EUR' })).toBe('amount');
    expect(validatePaymentForm({ ref: 'MAT-1A2B3C4D', amount: '1', currency: 'MAD' })).toBe('currency');
  });
  it('has copy for every status in every language', () => {
    for (const lang of ['en', 'fr', 'ar'] as const) expect(Object.keys(CRYPTO_COPY[lang].status)).toHaveLength(11);
  });
});
