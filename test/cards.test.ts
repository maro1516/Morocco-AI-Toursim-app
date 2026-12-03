import { describe, it, expect } from 'vitest';
import { cardBalance, cardTotals } from '../services/cards';
import type { VirtualCard } from '../types';

const card = (p: Partial<VirtualCard>): VirtualCard => ({ id: 'c', userId: 'u', lastFour: '1234', expiry: '12/28', limit: 1000, spent: 0, status: 'active', ...p });

describe('card balances', () => {
  it('computes what is left and flags cards near their limit', () => {
    expect(cardBalance(card({ spent: 250 }))).toEqual({ available: 750, usedPct: 25, nearLimit: false });
    expect(cardBalance(card({ spent: 850 })).nearLimit).toBe(true);
  });
  it('never shows a negative balance', () => {
    expect(cardBalance(card({ spent: 1200 }))).toEqual({ available: 0, usedPct: 100, nearLimit: true });
  });
  it('treats a zero limit as fully used', () => {
    expect(cardBalance(card({ limit: 0 })).usedPct).toBe(100);
  });
  it('totals only active cards', () => {
    const t = cardTotals([card({ spent: 100 }), card({ id: 'f', status: 'frozen', limit: 5000 })]);
    expect(t).toEqual({ active: 1, frozen: 1, limit: 1000, spent: 100, available: 900 });
  });
});
