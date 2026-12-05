import { describe, it, expect } from 'vitest';
// @ts-expect-error plain ESM script without types
import { fieldOk, score } from '../scripts/receipt-accuracy.mjs';

describe('receipt accuracy check (MSJ-224)', () => {
  it('compares fields leniently but honestly', () => {
    expect(fieldOk('total', 180.004, 180)).toBe(true);
    expect(fieldOk('total', 181, 180)).toBe(false);
    expect(fieldOk('merchant', 'CAFE CLOCK FES', 'Café Clock')).toBe(true);
    expect(fieldOk('tax', null, null)).toBe(true);
    expect(fieldOk('date', null, '2026-11-20')).toBe(false);
  });
  it('needs at least 20 receipts and the thresholds to pass', () => {
    const good = { got: { merchant: 'A', date: 'd', total: 1, currency: 'MAD', tax: null }, want: { merchant: 'A', date: 'd', total: 1, currency: 'MAD', tax: null } };
    expect(score(Array(19).fill(good)).pass).toBe(false);
    expect(score(Array(20).fill(good)).pass).toBe(true);
    const bad = { ...good, got: { ...good.got, total: 2 } };
    expect(score([...Array(17).fill(good), ...Array(3).fill(bad)]).pass).toBe(false); // total 85 %
  });
});
