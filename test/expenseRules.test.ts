import { describe, expect, it } from 'vitest';
import { auditFindings, policyCategory, valueExpense, vatSummary } from '../services/expenseRules';
import type { Expense, TravelPolicy } from '../types';

const e = (o: Partial<Expense>): Expense => ({ id: '1', userId: 'u', amount: 500, currency: 'MAD', category: 'Accommodation', date: '2026-11-20', merchant: 'Riad', status: 'pending', isCompliant: true, taxAmount: 0, ...o });
const policy: TravelPolicy = { id: 'p', companyId: 'c', maxHotelPricePerNight: 800, maxFlightPrice: 3000, allowedCategories: ['Hotel', 'Meal', 'Flight'] };
const noFx = () => null;

describe('expense eligibility and valuation', () => {
  it('maps categories like the database', () => {
    expect(policyCategory('Accommodation')).toBe('Hotel');
    expect(policyCategory('client entertainment')).toBe('Meal');
    expect(policyCategory('taxi')).toBe('Taxi');
  });
  it('values a hotel under the cap', () => {
    const v = valueExpense(e({}), policy, noFx);
    expect(v).toMatchObject({ eligible: true, capMad: 800, capUsePct: 63, overCapMad: 0, reimbursableMad: 500 });
  });
  it('explains a hotel over the cap and caps the reimbursable part', () => {
    const v = valueExpense(e({ amount: 1200 }), policy, noFx);
    expect(v.eligible).toBe(false);
    expect(v.reasons[0]).toBe('400 MAD above the hotel cap of 800 MAD');
    expect(v.reimbursableMad).toBe(800);
  });
  it('flags a category outside the policy, with nothing reimbursable', () => {
    const v = valueExpense(e({ category: 'Transport', amount: 90 }), policy, noFx);
    expect(v.reasons).toEqual(['Transport is not an allowed category']);
    expect(v.reimbursableMad).toBe(0);
  });
  it('converts other currencies before comparing with the MAD cap', () => {
    const v = valueExpense(e({ amount: 100, currency: 'EUR' }), policy, (a) => a * 10.9);
    expect(v.amountMad).toBeCloseTo(1090);
    expect(v.eligible).toBe(false);
  });
  it('recovers VAT only from eligible claims with a receipt and a tax amount', () => {
    const rows = [
      e({ id: 'a', taxAmount: 50, receiptUrl: 'u/a.jpg' }),
      e({ id: 'b', taxAmount: 40 }),
      e({ id: 'c', receiptUrl: 'u/c.jpg' }),
      e({ id: 'd', amount: 1500, taxAmount: 100, receiptUrl: 'u/d.jpg' }),
    ].map((x) => ({ e: x, v: valueExpense(x, policy, noFx) }));
    const s = vatSummary(rows);
    expect(s.byCurrency).toEqual([{ currency: 'MAD', claims: 1, vat: 50 }]);
    expect(s.missingReceipt.map((x) => x.id)).toEqual(['b']);
    expect(s.missingTax.map((x) => x.id)).toEqual(['c']);
  });
  it('lists audit findings', () => {
    const rows = [e({ id: 'a', amount: 1200 }), e({ id: 'b', status: 'approved' }), e({ id: 'c', date: '2026-10-01' })]
      .map((x) => ({ e: x, v: valueExpense(x, policy, noFx) }));
    const f = auditFindings(rows, new Date('2026-12-02'));
    expect(f.hotelOverCap.map((r) => r.e.id)).toEqual(['a']);
    expect(f.approvedNoReceipt.map((r) => r.e.id)).toEqual(['b']);
    expect(f.stalePending.map((r) => r.e.id)).toEqual(['a', 'c']);
  });
});
