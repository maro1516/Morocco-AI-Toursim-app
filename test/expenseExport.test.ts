import { describe, expect, it } from 'vitest';
import { buildCsv, filterByDate, totalsByCurrency } from '../services/expenseExport';
import { parseExpenseCsv } from '../services/csvImport';
import type { Expense } from '../types';

const e = (o: Partial<Expense>): Expense => ({ id: '1', userId: 'u', amount: 10, currency: 'MAD', category: 'Meals', date: '2026-11-01', merchant: 'A', status: 'pending', isCompliant: true, taxAmount: 0, ...o });

describe('finance export (MSJ-39, MSJ-71)', () => {
  const rows = [e({ merchant: 'Café "Clock", Fès', amount: 120.5, date: '2026-11-20' }), e({ id: '2', merchant: 'Taxi', currency: 'EUR', amount: 15, date: '2026-10-02' })];
  it('escapes quotes and commas, adds the Excel byte-order mark, and re-imports', () => {
    const csv = buildCsv(rows, ['merchant', 'category', 'date', 'amount', 'currency']);
    expect(csv.startsWith('﻿')).toBe(true);
    expect(csv).toContain('"Café ""Clock"", Fès"');
    const back = parseExpenseCsv(csv.replace(/^﻿/, ''));
    expect(back.errors).toEqual([]);
    expect(back.rows[0]).toMatchObject({ merchant: 'Café "Clock", Fès', amount: 120.5 });
  });
  it('filters by date and totals per currency', () => {
    expect(filterByDate(rows, '2026-11-01', '2026-11-30')).toHaveLength(1);
    expect(totalsByCurrency(rows)).toEqual({ MAD: 120.5, EUR: 15 });
  });
});
