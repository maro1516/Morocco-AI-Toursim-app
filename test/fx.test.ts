import { describe, expect, it } from 'vitest';
import { applyRates, convertLive, getFx } from '../services/fx';
import { convertCurrency } from '../services/budgetUtils';

describe('live exchange rates (MSJ-31)', () => {
  it('uses the fixed approximate rates until live rates arrive', () => {
    expect(getFx().live).toBe(false);
    expect(convertLive(100, 'USD', 'MAD')).toBeNull();
    expect(convertCurrency(100, 'USD', 'MAD')).toBe(1012);
  });
  it('rejects a bad response and applies a good one', () => {
    expect(applyRates({ result: 'error' })).toBe(false);
    expect(applyRates({ result: 'success', rates: { USD: 0.1, EUR: 0.09, MAD: 1 }, time_last_update_utc: 'Tue, 01 Dec 2026 00:00:01 +0000' })).toBe(true);
    expect(getFx().live).toBe(true);
    expect(convertCurrency(100, 'USD', 'MAD')).toBe(1000);
    expect(convertCurrency(90, 'EUR', 'USD')).toBe(100);
  });
});
