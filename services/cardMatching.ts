// MSJ-220: card transaction ↔ expense matching and the card CSV import. The database runs the same matching rule
// (private.find_match / private.merchant_similar, migration 041); this copy previews matches and is unit-tested.

export interface CardTxn { id: string; cardId: string; amount: number; currency: string; merchant: string; date: string; expenseId: string | null }
export interface ClaimLite { id: string; amount: number; currency: string; merchant: string; date: string; status?: string; hasReceipt?: boolean }

/** Lower case, accents folded, ASCII punctuation dropped, single spaces. Letters of other scripts are kept. */
export function normMerchant(m: string): string {
  return m.normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').toLowerCase()
    .replace(/œ/g, 'o').replace(/[!-/:-@[-`{-~]/g, ' ').replace(/\s+/g, ' ').trim();
}

/** One name contains the other, or both start with the same word of 3+ letters. */
export function merchantSimilar(a: string, b: string): boolean {
  const x = normMerchant(a), y = normMerchant(b);
  if (!x || !y) return false;
  if (x.includes(y) || y.includes(x)) return true;
  const fx = x.split(' ')[0], fy = y.split(' ')[0];
  return fx.length >= 3 && fx === fy;
}

const dayDiff = (a: string, b: string) => Math.round(Math.abs(Date.parse(a) - Date.parse(b)) / 86_400_000);

/** Pairs each unmatched transaction with the closest-dated eligible claim; a claim is used at most once. */
export function matchTransactions(txns: CardTxn[], claims: ClaimLite[]): Map<string, string> {
  const taken = new Set(txns.map((t) => t.expenseId).filter(Boolean) as string[]);
  const out = new Map<string, string>();
  for (const t of txns) {
    if (t.expenseId) continue;
    const best = claims
      .filter((c) => !taken.has(c.id) && c.status !== 'rejected' && c.amount === t.amount && c.currency === t.currency
        && dayDiff(c.date, t.date) <= 2 && merchantSimilar(c.merchant, t.merchant))
      .sort((a, b) => dayDiff(a.date, t.date) - dayDiff(b.date, t.date))[0];
    if (best) { out.set(t.id, best.id); taken.add(best.id); }
  }
  return out;
}

/** Transactions older than `days` with no claim, or with a claim that has no receipt (what pauses the card). */
export function overdueTransactions(txns: CardTxn[], claims: ClaimLite[], days: number | null, today = new Date()): CardTxn[] {
  if (days == null) return [];
  const limit = new Date(today); limit.setUTCHours(0, 0, 0, 0); limit.setUTCDate(limit.getUTCDate() - days);
  const byId = new Map(claims.map((c) => [c.id, c]));
  return txns.filter((t) => Date.parse(t.date) < limit.getTime() && !(t.expenseId && byId.get(t.expenseId)?.hasReceipt));
}

export interface CardCsvRow { lastFour: string; date: string; amount: number; currency: string; merchant: string }
export type CsvProblem = { line: number; reason: 'columns' | 'card_number' | 'last_four' | 'date' | 'amount' | 'currency' | 'merchant' };

/** Header: last4,date,amount,currency,merchant. Any run of 12+ digits (a full card number) rejects the whole file. */
export function parseCardCsv(text: string): { rows: CardCsvRow[]; problems: CsvProblem[]; refused: boolean } {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  // Dates (YYYY-MM-DD) are removed first so they never look like part of a number.
  if (lines.some((l) => /(?:\d[ -]?){12,}/.test(l.replace(/\d{4}-\d{2}-\d{2}/g, ' ')))) {
    return { rows: [], problems: [{ line: 0, reason: 'card_number' }], refused: true };
  }
  const rows: CardCsvRow[] = [];
  const problems: CsvProblem[] = [];
  const body = lines[0] && /last\s*4|last_?four/i.test(lines[0]) ? lines.slice(1) : lines;
  const offset = body === lines ? 1 : 2;
  body.forEach((line, i) => {
    const cols = line.split(/[;,](?=(?:[^"]*"[^"]*")*[^"]*$)/).map((c) => c.trim().replace(/^"|"$/g, ''));
    const n = i + offset;
    if (cols.length < 5) return problems.push({ line: n, reason: 'columns' });
    const [lastFour, date, amountRaw, currencyRaw, ...rest] = cols;
    const merchant = rest.join(', ').trim();
    const amount = Number(amountRaw.replace(',', '.'));
    const currency = (currencyRaw || 'MAD').toUpperCase();
    if (!/^\d{4}$/.test(lastFour)) return problems.push({ line: n, reason: 'last_four' });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) return problems.push({ line: n, reason: 'date' });
    if (!(amount > 0)) return problems.push({ line: n, reason: 'amount' });
    if (!/^[A-Z]{3}$/.test(currency)) return problems.push({ line: n, reason: 'currency' });
    if (!merchant) return problems.push({ line: n, reason: 'merchant' });
    rows.push({ lastFour, date, amount, currency, merchant });
  });
  return { rows, problems, refused: false };
}
