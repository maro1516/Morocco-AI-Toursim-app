// Eligibility and valuation of each expense against the company policy, and the VAT that can be
// reclaimed from it. Mirrors the database rule (private.expenses_policy_check), which stays the
// authority for "compliant"; this file explains *why* and *by how much*. No tax rates are assumed:
// recoverable VAT is the tax amount written on the receipt.
import type { Expense, TravelPolicy } from '../types';

/** Same mapping as private.policy_category in the database. */
export function policyCategory(category: string): string {
  const c = category.trim().toLowerCase();
  if (c === 'accommodation' || c === 'hotel') return 'Hotel';
  if (['meals', 'meal', 'client entertainment', 'restaurant'].includes(c)) return 'Meal';
  if (c === 'transport') return 'Transport';
  if (c === 'flight') return 'Flight';
  return c ? c[0].toUpperCase() + c.slice(1) : 'Other';
}

export interface Valuation {
  category: string;
  eligible: boolean;
  reasons: string[];
  /** Cap that applies in MAD, if any. */
  capMad: number | null;
  /** Amount in MAD (null when it cannot be converted). */
  amountMad: number | null;
  /** Share of the cap used, in percent (null without a cap). */
  capUsePct: number | null;
  /** Part of the claim above the cap, in MAD. */
  overCapMad: number;
  /** What policy allows to reimburse, in MAD. */
  reimbursableMad: number | null;
  /** VAT that can be reclaimed: receipt tax, only for eligible claims that have a receipt. */
  vatRecoverable: number;
}

/** `toMad` converts an amount to MAD; return null if no rate is available. */
export function valueExpense(e: Expense, policy: TravelPolicy | null, toMad: (amount: number, currency: string) => number | null): Valuation {
  const category = policyCategory(e.category);
  const amountMad = e.currency === 'MAD' ? e.amount : toMad(e.amount, e.currency);
  const reasons: string[] = [];
  let capMad: number | null = null;
  if (policy) {
    if (policy.allowedCategories.length && !policy.allowedCategories.includes(category)) reasons.push(`${category} is not an allowed category`);
    if (category === 'Hotel') capMad = policy.maxHotelPricePerNight;
    if (category === 'Flight') capMad = policy.maxFlightPrice;
  }
  const overCapMad = capMad !== null && amountMad !== null ? Math.max(0, amountMad - capMad) : 0;
  if (overCapMad > 0) reasons.push(`${round(overCapMad)} MAD above the ${category.toLowerCase()} cap of ${round(capMad!)} MAD`);
  if (capMad !== null && amountMad === null) reasons.push(`cannot compare with the MAD cap (no ${e.currency} rate)`);
  if (e.status === 'rejected') reasons.push('rejected by finance');
  const eligible = reasons.length === 0;
  const reimbursableMad = amountMad === null ? null : !policy || reasons.some((r) => r.includes('not an allowed') || r.includes('rejected')) ? (eligible ? amountMad : 0) : Math.min(amountMad, capMad ?? amountMad);
  return {
    category, eligible, reasons, capMad, amountMad,
    capUsePct: capMad && amountMad !== null ? Math.round((amountMad / capMad) * 100) : null,
    overCapMad: round(overCapMad), reimbursableMad: reimbursableMad === null ? null : round(reimbursableMad),
    vatRecoverable: eligible && e.receiptUrl && e.taxAmount > 0 ? e.taxAmount : 0,
  };
}

const round = (n: number) => Math.round(n * 100) / 100;

export interface VatClaim { currency: string; claims: number; vat: number }
/** Recoverable VAT per currency, and the claims that miss a receipt or a tax amount. */
export function vatSummary(rows: { e: Expense; v: Valuation }[]) {
  const by: Record<string, VatClaim> = {};
  const missingReceipt: Expense[] = [];
  const missingTax: Expense[] = [];
  for (const { e, v } of rows) {
    if (!v.eligible) continue;
    if (!e.receiptUrl) { missingReceipt.push(e); continue; }
    if (!(e.taxAmount > 0)) { missingTax.push(e); continue; }
    const c = (by[e.currency] ??= { currency: e.currency, claims: 0, vat: 0 });
    c.claims++; c.vat = round(c.vat + e.taxAmount);
  }
  return { byCurrency: Object.values(by), missingReceipt, missingTax };
}

/** Audit findings for finance: hotel claims over cap, approvals waiting too long, approved without receipt. */
export function auditFindings(rows: { e: Expense; v: Valuation }[], today = new Date(), pendingDays = 7) {
  const age = (d: string) => Math.floor((today.getTime() - new Date(d).getTime()) / 86_400_000);
  return {
    hotelOverCap: rows.filter(({ v }) => v.category === 'Hotel' && v.overCapMad > 0),
    stalePending: rows.filter(({ e }) => e.status === 'pending' && age(e.date) > pendingDays),
    approvedNoReceipt: rows.filter(({ e }) => e.status === 'approved' && !e.receiptUrl),
    approvedNonCompliant: rows.filter(({ e }) => e.status === 'approved' && !e.isCompliant),
  };
}
