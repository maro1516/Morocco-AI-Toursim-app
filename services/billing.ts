// MSJ-500: what each partner pays the platform (supabase/migrations/20261212100000_partner_billing_terms.sql).
// Mixed model chosen by the owner on 2026-12-12: a monthly subscription for shops, a commission on each confirmed
// booking for the others. No amount lives here: an admin enters each partner's terms, and with none the partner
// is in the free pilot.
import { supabase, isSupabaseConfigured } from './supabaseClient';

export const BILLING_MODELS = ['pilot_free', 'commission', 'subscription'] as const;
export type BillingModel = (typeof BILLING_MODELS)[number];

/** Mirror of private.default_billing_model(kind). */
export function defaultBillingModel(kind: string): BillingModel | 'none' {
  if (kind === 'bazaar' || kind === 'restaurant') return 'subscription';
  if (kind === 'client_company') return 'none';
  return 'commission';
}

export interface CurrentTerms {
  organisation_id: string;
  kind: string;
  default_model: BillingModel | 'none';
  model: BillingModel;
  commission_bps: number | null;
  monthly_fee_mad: number | null;
  starts_on: string | null;
  ends_on: string | null;
  next_starts_on: string | null;
  next_model: BillingModel | null;
}

/** The database caps a commission at 50 percent (5000 basis points). */
export const MAX_COMMISSION_BPS = 5000;

/** "8" or "8,5" or "8.5" percent to basis points; null when it is not a valid rate. */
export function percentToBps(input: string): number | null {
  const n = Number(input.trim().replace(',', '.'));
  if (!input.trim() || !Number.isFinite(n) || n < 0) return null;
  const bps = Math.round(n * 100);
  return bps <= MAX_COMMISSION_BPS ? bps : null;
}

/** A monthly amount in dirhams, two decimals at most; null when it is not valid. */
export function parseMonthlyFee(input: string): number | null {
  const n = Number(input.trim().replace(',', '.'));
  if (!input.trim() || !Number.isFinite(n) || n < 0 || n > 100000) return null;
  return Math.round(n * 100) / 100;
}

export const formatRate = (bps: number, lang: string) =>
  new Intl.NumberFormat(lang, { style: 'percent', maximumFractionDigits: 2 }).format(bps / 10000);

export const formatMad = (amount: number, lang: string) =>
  new Intl.NumberFormat(lang, { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(amount);

function ensure() {
  if (!isSupabaseConfigured) throw new Error('Supabase is not configured');
}

export async function loadCurrentTerms(orgIds: string[]): Promise<CurrentTerms[]> {
  ensure();
  if (!orgIds.length) return [];
  const { data, error } = await supabase
    .from('billing_terms_current')
    .select('organisation_id, kind, default_model, model, commission_bps, monthly_fee_mad, starts_on, ends_on, next_starts_on, next_model')
    .in('organisation_id', orgIds);
  if (error) throw new Error(error.message);
  return ((data ?? []) as CurrentTerms[]).map((t) => ({
    ...t, monthly_fee_mad: t.monthly_fee_mad === null ? null : Number(t.monthly_fee_mad),
  }));
}

export async function setBillingTerms(orgId: string, model: BillingModel,
  opts: { commissionBps?: number | null; monthlyFeeMad?: number | null; startsOn?: string | null; note?: string | null } = {}): Promise<void> {
  ensure();
  const { error } = await supabase.rpc('admin_set_billing_terms', {
    _org: orgId,
    _model: model,
    _commission_bps: model === 'commission' ? opts.commissionBps ?? null : null,
    _monthly_fee_mad: model === 'subscription' ? opts.monthlyFeeMad ?? null : null,
    _starts_on: opts.startsOn || null,
    _note: opts.note?.trim() || null,
  });
  if (error) throw new Error(error.message);
}
