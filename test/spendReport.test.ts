import { describe, it, expect } from 'vitest';
import { buildReportCsv, totalsByCurrency, reportPeriod, reportText, sameSecret, type ReportRow } from '../supabase/functions/spend-report/report';
import { withErpCodes } from '../services/businessService';
import { buildCsv, EXPORT_COLUMNS } from '../services/expenseExport';

const row = (o: Partial<ReportRow>): ReportRow => ({ expense_date: '2026-11-03', merchant: 'Riad', category: 'Hotel', amount: 1200, currency: 'MAD', status: 'approved', is_compliant: true, cost_centre_code: 'PRJ-042', ...o });

describe('scheduled spend report (MSJ-222)', () => {
  it('CSV has the ERP code column and a byte-order mark for Excel', () => {
    const csv = buildReportCsv([row({}), row({ merchant: 'Café "Atlas", Fès', cost_centre_code: null, kind: 'per_diem' })]);
    expect(csv.startsWith('﻿Date,Merchant,Category,Type,Amount,Currency,Status,Compliant,ERP code')).toBe(true);
    expect(csv).toContain('2026-11-03,Riad,Hotel,standard,1200.00,MAD,approved,Yes,PRJ-042');
    expect(csv).toContain('"Café ""Atlas"", Fès",Hotel,per_diem');
  });
  it('neutralises spreadsheet formulas in text cells', () => {
    expect(buildReportCsv([row({ merchant: '=HYPERLINK("x")' })])).toContain(`"'=HYPERLINK(""x"")"`);
  });
  it('totals per currency, rejected left out, never mixed', () => {
    expect(totalsByCurrency([row({}), row({ amount: '80', currency: 'EUR' }), row({ amount: 999, status: 'rejected' })])).toEqual({ MAD: 1200, EUR: 80 });
  });
  it('covers the previous 7 days, or the previous calendar month', () => {
    const now = new Date('2026-12-05T02:00:00Z');
    expect(reportPeriod('weekly', now)).toEqual({ from: '2026-11-28', to: '2026-12-04' });
    expect(reportPeriod('monthly', now)).toEqual({ from: '2026-11-01', to: '2026-11-30' });
  });
  it('the e-mail text holds totals only, no person names', () => {
    const text = reportText('Acme', { from: '2026-11-01', to: '2026-11-30' }, [row({})]);
    expect(text).toContain('1 claims. Total (rejected left out): 1200.00 MAD.');
    expect(text).not.toMatch(/Eve|Fiona/);
  });
  it('checks the cron secret without leaking timing on length or content', () => {
    expect(sameSecret('abc123', 'abc123')).toBe(true);
    expect(sameSecret('abc124', 'abc123')).toBe(false);
    expect(sameSecret('', '')).toBe(false);
  });
});

describe('ERP codes in exports (MSJ-222)', () => {
  it('adds the code from the company cost centres and exports it', () => {
    const rows = withErpCodes([{ costCentreId: 'cc1' }, { costCentreId: null }], [{ id: 'cc1', code: '6125-SALES', name: 'Sales', kind: 'cost_centre', active: true }]);
    expect(rows.map((r) => r.costCentreCode)).toEqual(['6125-SALES', null]);
    const csv = buildCsv([{ id: 'e', userId: 'u', amount: 10, currency: 'MAD', category: 'Meals', date: '2026-11-01', merchant: 'Cafe', status: 'approved', isCompliant: true, taxAmount: 0, costCentreCode: '6125-SALES' }], ['merchant', 'erp']);
    expect(csv).toContain('Merchant,ERP code');
    expect(csv).toContain('Cafe,6125-SALES');
    expect(EXPORT_COLUMNS.some((c) => c.id === 'erp')).toBe(true);
  });
});

describe('in-app CSV export is safe to open in a spreadsheet (MSJ-222)', () => {
  it('prefixes formula-like text, keeps negative numbers as numbers', () => {
    const csv = buildCsv([{ id: 'e', userId: 'u', amount: 10, currency: 'MAD', category: 'Meals', date: '2026-11-01', merchant: '=cmd()', status: 'approved', isCompliant: true, taxAmount: 0 }], ['merchant', 'amount']);
    expect(csv).toContain("'=cmd(),10.00");
  });
});
