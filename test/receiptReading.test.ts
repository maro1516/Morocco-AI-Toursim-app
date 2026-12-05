import { describe, it, expect } from 'vitest';
import { normalizeReceipt, receiptReadingAllowed, RECEIPT_TYPES } from '../supabase/functions/ai/receipt';

const today = '2026-12-05';

describe('normalizeReceipt (MSJ-224)', () => {
  it('cleans a typical Moroccan receipt', () => {
    expect(normalizeReceipt({ merchant: ' Café  Clock ', date: '2026-11-30', total: '180,00', currency: 'DH', tax: 18, category: 'Meal', invoiceNumber: ' T-77 ', supplierIce: '001234567000089' }, today))
      .toEqual({ merchant: 'Café Clock', date: '2026-11-30', total: 180, currency: 'MAD', tax: 18, category: 'Meal', invoiceNumber: 'T-77', supplierIce: '001234567000089' });
  });
  it('returns empty fields instead of doubtful values (never guesses)', () => {
    const r = normalizeReceipt({ merchant: '', date: '2027-01-01', total: -5, currency: 'dollars', tax: 999, category: 'Spa', supplierIce: '123' }, today);
    expect(r).toEqual({ merchant: null, date: null, total: null, currency: null, tax: null, category: 'Other', invoiceNumber: null, supplierIce: null });
  });
  it('drops a tax that is not smaller than the total, and bad dates', () => {
    expect(normalizeReceipt({ total: 100, tax: 100, date: '30/11/2026' }, today)).toMatchObject({ total: 100, tax: null, date: null });
  });
  it('survives garbage from the model', () => {
    expect(normalizeReceipt(null, today).category).toBe('Other');
    expect(normalizeReceipt('text', today).total).toBeNull();
  });
  it('accepts PDF invoices as well as photos', () => {
    expect(RECEIPT_TYPES).toContain('application/pdf');
  });
  it('runs only when the paid Gemini tier is declared (personal data)', () => {
    expect(receiptReadingAllowed(() => undefined)).toBe(false);
    expect(receiptReadingAllowed((k) => (k === 'GEMINI_PAID_TIER' ? 'true' : undefined))).toBe(true);
  });
});
