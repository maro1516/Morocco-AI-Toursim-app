import { describe, expect, it } from 'vitest';
import { parseExpenseCsv, splitCsvLine } from '../services/csvImport';

describe('expense CSV import (MSJ-77)', () => {
  it('reads the file the Export CSV button writes', () => {
    const csv = 'Merchant,Category,Date,Amount,Currency,Status,Compliant\n"Riad Dar, Fès",Accommodation,2026-11-20,850,MAD,pending,Yes\n"Petit Taxi",Transport,2026-11-21,40.5,mad,approved,Yes';
    const { rows, errors } = parseExpenseCsv(csv);
    expect(errors).toEqual([]);
    expect(rows).toEqual([
      { merchant: 'Riad Dar, Fès', category: 'Accommodation', date: '2026-11-20', amount: 850, currency: 'MAD' },
      { merchant: 'Petit Taxi', category: 'Transport', date: '2026-11-21', amount: 40.5, currency: 'MAD' },
    ]);
  });
  it('reports bad lines and keeps the good ones', () => {
    const { rows, errors } = parseExpenseCsv('merchant;category;date;amount\nA;Meals;2026-01-02;0\nB;Meals;02/01/2026;10\nC;Meals;2026-01-03;12,5');
    expect(rows).toHaveLength(1);
    expect(rows[0].amount).toBe(12.5);
    expect(errors).toEqual(['Line 2: amount must be a number above 0.', 'Line 3: date must be YYYY-MM-DD.']);
  });
  it('explains missing columns', () => {
    expect(parseExpenseCsv('foo,bar\n1,2').errors[0]).toMatch(/Missing column/);
  });
  it('handles quotes', () => {
    expect(splitCsvLine('"say ""hi""",x')).toEqual(['say "hi"', 'x']);
  });
});
