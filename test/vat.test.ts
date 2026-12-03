import { describe, it, expect } from 'vitest';
import { inPeriod, isValidIce, isVatNotEnabled, normaliseIce, periodOptions, periodRange, summarize, toVatLine, vatCsv } from '../services/vat';

const row = (o: Record<string, unknown>) => toVatLine({
  id: '1', user_id: 'u', expense_date: '2026-11-10', merchant: 'M', category: 'Other', amount: 120, currency: 'MAD',
  status: 'approved', supplier_ice: '001234567000089', vat_rate: 20, vat_amount: 20, vat_from_receipt: false,
  deductible: true, reason: 'Deductible (CGI art. 98)', no_rule: false, ...o,
});

describe('vat service (MSJ-34)', () => {
  it('maps periods to date ranges', () => {
    expect(periodRange('2026-Q4')).toEqual({ from: '2026-10-01', to: '2026-12-31' });
    expect(periodRange('2026-02')).toEqual({ from: '2026-02-01', to: '2026-02-28' });
    expect(periodRange('2024-02')).toEqual({ from: '2024-02-01', to: '2024-02-29' });
  });
  it('lists 4 quarters then 6 months, newest first', () => {
    const p = periodOptions(new Date(Date.UTC(2026, 0, 15)));
    expect(p.slice(0, 4)).toEqual(['2026-Q1', '2025-Q4', '2025-Q3', '2025-Q2']);
    expect(p.slice(4, 6)).toEqual(['2026-01', '2025-12']);
  });
  it('filters by period', () => {
    expect(inPeriod([row({}), row({ id: '2', expense_date: '2026-09-30' })], '2026-Q4').map((l) => l.id)).toEqual(['1']);
  });
  it('totals deductible, excluded and to-complete VAT; skips rejected and foreign lines', () => {
    const t = summarize([
      row({}),
      row({ id: '2', category: 'Meals', vat_rate: 10, vat_amount: 10, deductible: false, reason: 'Excluded from deduction (art. 106)' }),
      row({ id: '3', supplier_ice: null, deductible: false, reason: 'Missing supplier ICE on the invoice' }),
      row({ id: '4', status: 'rejected' }),
      row({ id: '5', currency: 'EUR', vat_amount: 0, deductible: false, reason: 'Paid in EUR: not Moroccan VAT' }),
    ]);
    expect(t).toMatchObject({ vatPaid: 50, deductible: 20, excluded: 10, toFix: 20, foreignLines: 1 });
    expect(t.byRate).toEqual({ '20%': 40, '10%': 10 });
  });
  it('exports a CSV with BOM, quoting, and no rejected lines', () => {
    const csv = vatCsv([row({ merchant: 'Café, Fès' }), row({ id: '2', status: 'rejected' })]);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    const lines = csv.slice(1).split('\r\n');
    expect(lines).toHaveLength(2);
    expect(lines[1]).toContain('"Café, Fès"');
    expect(lines[1]).toContain('001234567000089');
  });
  it('validates the supplier ICE (15 digits, optional)', () => {
    expect(normaliseIce(' 001 234 567 000 089 ')).toBe('001234567000089');
    expect(normaliseIce('  ')).toBeNull();
    expect(isValidIce('001234567000089')).toBe(true);
    expect(isValidIce(null)).toBe(true);
    expect(isValidIce('12345')).toBe(false);
  });
  it('recognises a database without the VAT view', () => {
    expect(isVatNotEnabled(new Error("Could not find the table 'public.vat_lines' in the schema cache"))).toBe(true);
    expect(isVatNotEnabled(new Error('network down'))).toBe(false);
  });
});
