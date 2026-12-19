// MSJ-500: platform fees (migration 20261212100000): mixed model, terms set by an admin, free pilot by default.
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const rpc = vi.fn();
const tables: Record<string, unknown[]> = {};
vi.mock('../services/supabaseClient', () => {
  const query = (table: string) => {
    const q: any = new Proxy({}, {
      get: (_t, op: string) => (op === 'then' ? (res: (v: unknown) => void) => res({ data: tables[table] ?? [], error: null }) : () => q),
    });
    return q;
  };
  return { isSupabaseConfigured: true, supabase: { rpc: (...a: unknown[]) => rpc(...a), from: (t: string) => query(t) } };
});

import { defaultBillingModel, formatRate, parseMonthlyFee, percentToBps } from '../services/billing';
import { BillingEditor, BillingSummary } from '../components/BillingTerms';
import { PARTNER_DICTS } from '../services/i18nPartner';

const pilot = { organisation_id: 'o1', kind: 'riad', default_model: 'commission', model: 'pilot_free', commission_bps: null,
  monthly_fee_mad: null, starts_on: null, ends_on: null, next_starts_on: null, next_model: null };

describe('billing rules mirror the database', () => {
  it('gives shops a subscription and the others a commission', () => {
    expect(defaultBillingModel('bazaar')).toBe('subscription');
    expect(defaultBillingModel('restaurant')).toBe('subscription');
    expect(defaultBillingModel('riad')).toBe('commission');
    expect(defaultBillingModel('agency')).toBe('commission');
    expect(defaultBillingModel('chauffeur')).toBe('commission');
    expect(defaultBillingModel('client_company')).toBe('none');
  });
  it('reads rates and amounts the way the database stores them', () => {
    expect(percentToBps('8')).toBe(800);
    expect(percentToBps('8,5')).toBe(850);
    expect(percentToBps('50')).toBe(5000);
    expect(percentToBps('50.01')).toBeNull();
    expect(percentToBps('-1')).toBeNull();
    expect(percentToBps('')).toBeNull();
    expect(parseMonthlyFee('150')).toBe(150);
    expect(parseMonthlyFee('99,999')).toBe(100);
    expect(parseMonthlyFee('abc')).toBeNull();
    expect(formatRate(850, 'en')).toBe('8.5%');
  });
  it('has every fee string in English, French and Arabic', () => {
    const keys = Object.keys(PARTNER_DICTS.en).filter((k) => k.startsWith('b.') || k === 'ev.billing.terms_set');
    expect(keys.length).toBeGreaterThan(15);
    for (const l of ['fr', 'ar'] as const) for (const k of keys) expect((PARTNER_DICTS[l] as Record<string, string>)[k], `${l} ${k}`).toBeTruthy();
  });
});

describe('BillingSummary', () => {
  beforeEach(() => { rpc.mockReset(); });

  it('shows the free pilot and what comes after it for a riad', async () => {
    tables.billing_terms_current = [pilot];
    render(<BillingSummary orgId="o1" />);
    expect(await screen.findByText('Free during the pilot. Nothing is charged.')).toBeTruthy();
    expect(screen.getByText(/After the pilot: a commission on each confirmed booking/)).toBeTruthy();
  });

  it('shows the monthly amount set for a bazaar, and the planned change', async () => {
    tables.billing_terms_current = [{ ...pilot, kind: 'bazaar', default_model: 'subscription', model: 'subscription', monthly_fee_mad: '150.00',
      starts_on: '2027-01-01', next_starts_on: '2027-03-01', next_model: 'commission' }];
    render(<BillingSummary orgId="o1" />);
    expect(await screen.findByText(/Subscription: 150 MAD a month/)).toBeTruthy();
    expect(screen.getByText(/Commission per booking/)).toBeTruthy();
  });

  it('says nothing when the database returns no terms', async () => {
    tables.billing_terms_current = [];
    const { container } = render(<BillingSummary orgId="o1" />);
    await waitFor(() => expect(container.textContent).toBe(''));
  });
});

describe('BillingEditor', () => {
  beforeEach(() => { rpc.mockReset(); tables.billing_terms_current = [pilot]; });

  it('starts on the usual model for the kind and sends the rate in basis points', async () => {
    rpc.mockResolvedValue({ data: 't1', error: null });
    const done = vi.fn();
    render(<BillingEditor orgId="o1" orgName="Riad Atlas" kind="riad" onDone={done} />);
    expect(await screen.findByText(/Now: Free during the pilot/)).toBeTruthy();
    expect((screen.getByLabelText('Model') as HTMLSelectElement).value).toBe('commission');
    fireEvent.click(screen.getByRole('button', { name: 'Save the fees' }));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(rpc).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('Rate in percent'), { target: { value: '8,5' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save the fees' }));
    await waitFor(() => expect(done).toHaveBeenCalledWith('Fees saved for Riad Atlas.'));
    expect(rpc).toHaveBeenCalledWith('admin_set_billing_terms', expect.objectContaining({
      _org: 'o1', _model: 'commission', _commission_bps: 850, _monthly_fee_mad: null }));
  });

  it('offers a monthly amount for a bazaar and shows a database refusal', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'new terms must start after 2026-12-12' } });
    render(<BillingEditor orgId="o2" orgName="Bazaar Fes" kind="bazaar" onDone={vi.fn()} />);
    expect((await screen.findByLabelText('Model') as HTMLSelectElement).value).toBe('subscription');
    fireEvent.change(screen.getByLabelText('Monthly amount in MAD'), { target: { value: '150' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save the fees' }));
    expect(await screen.findByText('new terms must start after 2026-12-12')).toBeTruthy();
    expect(rpc).toHaveBeenCalledWith('admin_set_billing_terms', expect.objectContaining({ _model: 'subscription', _monthly_fee_mad: 150, _commission_bps: null }));
  });

  it('is not offered for a client company', () => {
    const { container } = render(<BillingEditor orgId="o3" orgName="ACME" kind="client_company" onDone={vi.fn()} />);
    expect(container.textContent).toBe('');
  });
});
