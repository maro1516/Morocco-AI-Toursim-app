import { describe, it, expect } from 'vitest';
import { matchTransactions, merchantSimilar, normMerchant, overdueTransactions, parseCardCsv, type CardTxn, type ClaimLite } from '../services/cardMatching';

const txn = (o: Partial<CardTxn>): CardTxn => ({ id: 't', cardId: 'c', amount: 240, currency: 'MAD', merchant: 'CAFE ATLAS', date: '2026-11-10', expenseId: null, ...o });
const claim = (o: Partial<ClaimLite>): ClaimLite => ({ id: 'e', amount: 240, currency: 'MAD', merchant: 'Café Atlas Marrakech', date: '2026-11-09', ...o });

describe('merchant names (MSJ-220)', () => {
  it('folds accents and punctuation, keeps Arabic letters', () => {
    expect(normMerchant('  Café-Atlas,  MARRAKECH ')).toBe('cafe atlas marrakech');
    expect(normMerchant('مقهى الأطلس')).toBe('مقهى الأطلس');
  });
  it('matches containment or a shared first word, not unrelated names', () => {
    expect(merchantSimilar('CAFE ATLAS', 'Café Atlas Marrakech')).toBe(true);
    expect(merchantSimilar('Marjane Hay Riad', 'MARJANE 0231')).toBe(true);
    expect(merchantSimilar('Riad Yasmine', 'Hotel Atlas')).toBe(false);
    expect(merchantSimilar('Al', 'Al Fassia')).toBe(true); // containment still works for short names
    expect(merchantSimilar('', 'x')).toBe(false);
  });
});

describe('matchTransactions (MSJ-220)', () => {
  it('matches same amount and currency within ±2 days and a similar merchant', () => {
    expect([...matchTransactions([txn({ id: 't1' })], [claim({ id: 'e1' })])]).toEqual([['t1', 'e1']]);
  });
  it.each([
    ['3 days apart', claim({ id: 'e1', date: '2026-11-07' })],
    ['other amount', claim({ id: 'e1', amount: 241 })],
    ['other currency', claim({ id: 'e1', currency: 'EUR' })],
    ['other merchant', claim({ id: 'e1', merchant: 'Riad Yasmine' })],
    ['rejected claim', claim({ id: 'e1', status: 'rejected' })],
  ])('does not match: %s', (_why, c) => {
    expect(matchTransactions([txn({ id: 't1' })], [c]).size).toBe(0);
  });
  it('uses a claim once and prefers the closest date', () => {
    const m = matchTransactions(
      [txn({ id: 't1', date: '2026-11-10' }), txn({ id: 't2', date: '2026-11-12' })],
      [claim({ id: 'far', date: '2026-11-12' }), claim({ id: 'near', date: '2026-11-10' })],
    );
    expect(Object.fromEntries(m)).toEqual({ t1: 'near', t2: 'far' });
  });
  it('leaves already matched transactions and their claims alone', () => {
    expect(matchTransactions([txn({ id: 't1', expenseId: 'e1' }), txn({ id: 't2' })], [claim({ id: 'e1' })]).size).toBe(0);
  });
});

describe('overdueTransactions (MSJ-220)', () => {
  const today = new Date('2026-11-20T12:00:00Z');
  it('lists charges older than the limit without a claim or without a receipt', () => {
    const txns = [txn({ id: 'old-none', date: '2026-11-01' }), txn({ id: 'old-noreceipt', date: '2026-11-01', expenseId: 'e1' }),
      txn({ id: 'old-ok', date: '2026-11-01', expenseId: 'e2' }), txn({ id: 'recent', date: '2026-11-18' })];
    const claims = [claim({ id: 'e1', hasReceipt: false }), claim({ id: 'e2', hasReceipt: true })];
    expect(overdueTransactions(txns, claims, 7, today).map((t) => t.id)).toEqual(['old-none', 'old-noreceipt']);
  });
  it('never pauses a card when the company has no rule', () => {
    expect(overdueTransactions([txn({ date: '2020-01-01' })], [], null, today)).toEqual([]);
  });
});

describe('parseCardCsv (MSJ-220)', () => {
  it('reads last4,date,amount,currency,merchant with a header', () => {
    const r = parseCardCsv('last4,date,amount,currency,merchant\n4417,2026-11-10,240.00,MAD,Cafe Atlas\n4417,2026-11-11,"98,5",mad,"Petit Taxi, Fes"');
    expect(r.refused).toBe(false);
    expect(r.problems).toEqual([]);
    expect(r.rows).toEqual([
      { lastFour: '4417', date: '2026-11-10', amount: 240, currency: 'MAD', merchant: 'Cafe Atlas' },
      { lastFour: '4417', date: '2026-11-11', amount: 98.5, currency: 'MAD', merchant: 'Petit Taxi, Fes' },
    ]);
  });
  it('refuses the whole file when a full card number appears anywhere', () => {
    for (const pan of ['4111111111111111', '4111 1111 1111 1111', '4111-1111-1111-1111']) {
      const r = parseCardCsv(`last4,date,amount,currency,merchant\n${pan},2026-11-10,240,MAD,Cafe`);
      expect(r).toEqual({ rows: [], problems: [{ line: 0, reason: 'card_number' }], refused: true });
    }
  });
  it('reports each bad line with its reason and keeps the good ones', () => {
    const r = parseCardCsv('last4,date,amount,currency,merchant\n44,2026-11-10,1,MAD,A\n4417,10/11/2026,1,MAD,A\n4417,2026-11-10,0,MAD,A\n4417,2026-11-10,5,MAD,Ok');
    expect(r.problems.map((p) => p.reason)).toEqual(['last_four', 'date', 'amount']);
    expect(r.rows).toHaveLength(1);
  });
});
