// Card balances: what is left on each company card and in total. Amounts are in MAD (spend_limit and spent).
import type { VirtualCard } from '../types';

export interface CardBalance { available: number; usedPct: number; nearLimit: boolean }

/** Balance of one card; "near limit" from 80% used. */
export function cardBalance(c: VirtualCard): CardBalance {
  const available = Math.max(0, Math.round((c.limit - c.spent) * 100) / 100);
  const usedPct = c.limit > 0 ? Math.min(100, Math.round((c.spent / c.limit) * 100)) : 100;
  return { available, usedPct, nearLimit: usedPct >= 80 };
}

/** Totals over active cards only: a frozen card cannot be spent. */
export function cardTotals(cards: VirtualCard[]) {
  const active = cards.filter((c) => c.status === 'active');
  const limit = active.reduce((s, c) => s + c.limit, 0);
  const spent = active.reduce((s, c) => s + c.spent, 0);
  return { active: active.length, frozen: cards.length - active.length, limit, spent, available: Math.max(0, Math.round((limit - spent) * 100) / 100) };
}
