// MSJ-108 follow-up: crypto as a payment option the traveller picks. The host sets the price; the browser only
// sends the request token; the server decides whether to open, reuse or refuse an order.
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { decideCheckout, validateCheckout, STALE_OPEN_SECONDS, type CheckoutTarget } from '../supabase/functions/crypto-pay/coingate';

const rpc = vi.fn();
const invoke = vi.fn();
let on = true;
vi.mock('../services/supabaseClient', () => ({ supabase: { rpc: (...a: unknown[]) => rpc(...a), functions: { invoke: (...a: unknown[]) => invoke(...a) } }, isSupabaseConfigured: true }));
vi.mock('../config/features', async (orig) => ({ ...(await orig<typeof import('../config/features')>()), featureOn: () => on }));

import { canStartCheckout, validateQuote, startCryptoCheckout, CRYPTO_COPY } from '../services/cryptoPayments';
import { CryptoPayButton } from '../components/CryptoPayButton';
import { CryptoQuotePanel } from '../components/CryptoQuotePanel';

const TOKEN = 'b'.repeat(64);
const target = (over: Partial<CheckoutTarget> = {}): CheckoutTarget => ({
  request_id: 'r1', ref: 'MAT-1A2B3C4D', status: 'approved', amount: '180.50', currency: 'EUR',
  open_payment_id: null, open_payment_url: null, open_payment_age_s: null, paid: false, ...over,
});

describe('server decision for a traveller checkout', () => {
  it('needs a 64-hex token and nothing else', () => {
    expect(validateCheckout({ token: TOKEN })).toEqual({ ok: true, token: TOKEN });
    expect(validateCheckout({ token: 'x', amount: 1 })).toEqual({ ok: false, error: 'bad_token' });
  });
  it('opens an order for exactly the price the host set', () => {
    expect(decideCheckout(target())).toEqual({ kind: 'create', requestId: 'r1', ref: 'MAT-1A2B3C4D', amount: 180.5, currency: 'EUR' });
  });
  it('reuses an open payment page instead of opening a second order', () => {
    expect(decideCheckout(target({ open_payment_id: 'p1', open_payment_url: 'https://pay.example/1' }))).toEqual({ kind: 'reuse', url: 'https://pay.example/1', ref: 'MAT-1A2B3C4D' });
  });
  it('replaces an order left half-open, waits on a fresh one', () => {
    expect(decideCheckout(target({ open_payment_id: 'p1', open_payment_age_s: STALE_OPEN_SECONDS + 1 }))).toEqual({ kind: 'replace', stalePaymentId: 'p1' });
    expect(decideCheckout(target({ open_payment_id: 'p1', open_payment_age_s: 5 }))).toMatchObject({ kind: 'refuse', error: 'payment_in_progress' });
  });
  it('refuses without a price, before acceptance, after payment, or for an unknown token', () => {
    expect(decideCheckout(target({ amount: null, currency: null }))).toMatchObject({ kind: 'refuse', error: 'no_price_yet' });
    expect(decideCheckout(target({ status: 'requested' }))).toMatchObject({ kind: 'refuse', error: 'request_not_accepted' });
    expect(decideCheckout(target({ paid: true }))).toMatchObject({ kind: 'refuse', error: 'already_paid' });
    expect(decideCheckout(null)).toMatchObject({ kind: 'refuse', status: 404 });
  });
});

describe('client helpers', () => {
  it('a checkout can start with a price and no open or paid payment', () => {
    const q = { ref: 'MAT-1A2B3C4D', amount: 100, currency: 'EUR' };
    expect(canStartCheckout(q, null)).toBe(true);
    expect(canStartCheckout(q, { ref: q.ref, status: 'expired', amount: 100, currency: 'EUR', payment_url: null, updated_at: '' })).toBe(true);
    expect(canStartCheckout(q, { ref: q.ref, status: 'pending', amount: 100, currency: 'EUR', payment_url: 'https://x', updated_at: '' })).toBe(false);
    expect(canStartCheckout(q, { ref: q.ref, status: 'paid', amount: 100, currency: 'EUR', payment_url: null, updated_at: '' })).toBe(false);
    expect(canStartCheckout(null, null)).toBe(false);
  });
  it('checks a price before sending it', () => {
    expect(validateQuote('180,50', 'EUR')).toBeNull();
    expect(validateQuote('0', 'EUR')).toBe('amount');
    expect(validateQuote('1.234', 'USD')).toBe('amount');
    expect(validateQuote('10', 'MAD')).toBe('currency');
  });
  it('sends only the token and reads the server error code', async () => {
    invoke.mockResolvedValueOnce({ data: null, error: { context: { json: async () => ({ error: 'no_price_yet' }) } } });
    expect(await startCryptoCheckout(TOKEN)).toEqual({ ok: false, error: 'no_price_yet' });
    expect(invoke).toHaveBeenCalledWith('crypto-pay', { body: { action: 'checkout', token: TOKEN } });
  });
  it('has every checkout message in every language', () => {
    for (const lang of ['en', 'fr', 'ar'] as const) {
      expect(Object.values(CRYPTO_COPY[lang].checkoutErrors).every(Boolean)).toBe(true);
      expect(CRYPTO_COPY[lang].payAmount).toContain('{amount}');
    }
  });
});

describe('screens', () => {
  beforeEach(() => { rpc.mockReset(); invoke.mockReset(); on = true; });

  it('My Bookings: the traveller sees "Pay 180.5 EUR in crypto" and the server opens the page', async () => {
    rpc.mockImplementation(async (fn: string) => ({
      data: fn === 'crypto_quotes_by_tokens' ? [{ ref: 'MAT-1A2B3C4D', amount: 180.5, currency: 'EUR' }] : [], error: null,
    }));
    invoke.mockResolvedValue({ data: { payment_url: 'https://pay.example/inv/9' }, error: null });
    const assign = vi.fn();
    Object.defineProperty(window, 'location', { configurable: true, value: { ...window.location, assign } });
    render(<CryptoPayButton token={TOKEN} refId="MAT-1A2B3C4D" lang="en" />);
    const btn = await screen.findByRole('button', { name: /Pay 180.5 EUR in crypto/ });
    expect(screen.getByText(/pay on site/)).toBeTruthy();
    fireEvent.click(btn);
    await waitFor(() => expect(assign).toHaveBeenCalledWith('https://pay.example/inv/9'));
  });

  it('My Bookings: a refused checkout shows a readable message', async () => {
    rpc.mockImplementation(async (fn: string) => ({
      data: fn === 'crypto_quotes_by_tokens' ? [{ ref: 'MAT-1A2B3C4D', amount: 50, currency: 'USD' }] : [], error: null,
    }));
    invoke.mockResolvedValue({ data: null, error: { context: { json: async () => ({ error: 'already_paid' }) } } });
    render(<CryptoPayButton token={TOKEN} refId="MAT-1A2B3C4D" lang="fr" />);
    fireEvent.click(await screen.findByRole('button', { name: /Payer 50 USD en crypto/ }));
    expect((await screen.findByRole('alert')).textContent).toBe('Cette réservation est déjà payée.');
  });

  it('host page: the host saves an online price with their link', async () => {
    rpc.mockImplementation(async (_fn: string, args: Record<string, unknown>) => ({
      data: [{ amount: args._amount ?? null, currency: args._currency ?? null, locked: false }], error: null,
    }));
    render(<CryptoQuotePanel by={{ token: 'c'.repeat(64) }} lang="en" />);
    await screen.findByText('No online price yet.');
    fireEvent.change(screen.getByLabelText('Amount'), { target: { value: '120' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save price' }));
    await screen.findByText('Price saved');
    expect(rpc).toHaveBeenLastCalledWith('host_quote_booking', expect.objectContaining({ _token: 'c'.repeat(64), _amount: 120, _currency: 'EUR', _clear: false }));
  });

  it('host page: a locked price cannot be edited, and nothing shows while off', async () => {
    rpc.mockResolvedValue({ data: [{ amount: 120, currency: 'EUR', locked: true }], error: null });
    render(<CryptoQuotePanel by={{ token: 'c'.repeat(64) }} lang="en" />);
    await screen.findByText(/price can no longer change/);
    expect(screen.queryByRole('button', { name: 'Save price' })).toBeNull();
    on = false;
    const { container } = render(<CryptoQuotePanel by={{ token: 'd'.repeat(64) }} lang="en" />);
    expect(container.innerHTML).toBe('');
  });
});
