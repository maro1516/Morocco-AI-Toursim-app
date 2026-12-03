import { describe, expect, it } from 'vitest';
import { settle } from '../services/splitCosts';

describe('group cost splitting (MSJ-54)', () => {
  it('settles three people with the fewest transfers', () => {
    const r = settle([{ name: 'Amina', paid: 900 }, { name: 'Ben', paid: 300 }, { name: 'Chloé', paid: 0 }]);
    expect(r.share).toBe(400);
    expect(r.balances).toEqual({ Amina: 500, Ben: -100, Chloé: -400 });
    expect(r.transfers).toEqual([{ from: 'Chloé', to: 'Amina', amount: 400 }, { from: 'Ben', to: 'Amina', amount: 100 }]);
  });
  it('never loses a cent when the total does not divide evenly', () => {
    const r = settle([{ name: 'A', paid: 100 }, { name: 'B', paid: 0 }, { name: 'C', paid: 0 }]);
    const moved = r.transfers.reduce((s, t) => s + t.amount, 0);
    expect(Math.round(moved * 100)).toBe(6666);
  });
  it('ignores empty names and negative amounts', () => {
    expect(settle([{ name: '', paid: 50 }, { name: 'X', paid: -5 }]).transfers).toEqual([]);
  });
});
