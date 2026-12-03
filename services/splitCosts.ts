// Group cost splitting (MSJ-54): who paid what → who pays whom, with the fewest transfers.
// Works in one currency at a time; amounts are rounded to the cent.

export interface Payer { name: string; paid: number }
export interface Transfer { from: string; to: string; amount: number }

const cents = (n: number) => Math.round(n * 100);

/** Equal shares; returns each person's balance (+ is owed money) and the transfers that settle it. */
export function settle(people: Payer[]): { share: number; balances: Record<string, number>; transfers: Transfer[] } {
  const valid = people.filter((p) => p.name.trim() && Number.isFinite(p.paid) && p.paid >= 0);
  if (!valid.length) return { share: 0, balances: {}, transfers: [] };
  const total = valid.reduce((s, p) => s + cents(p.paid), 0);
  const base = Math.floor(total / valid.length);
  let extra = total - base * valid.length; // leftover cents go to the first people, one each
  const bal = valid.map((p) => {
    const owe = base + (extra-- > 0 ? 1 : 0);
    return { name: p.name.trim(), c: cents(p.paid) - owe };
  });
  const balances = Object.fromEntries(bal.map((b) => [b.name, b.c / 100]));
  const debtors = bal.filter((b) => b.c < 0).map((b) => ({ ...b, c: -b.c })).sort((a, b) => b.c - a.c);
  const creditors = bal.filter((b) => b.c > 0).sort((a, b) => b.c - a.c);
  const transfers: Transfer[] = [];
  let i = 0, j = 0;
  while (i < debtors.length && j < creditors.length) {
    const amt = Math.min(debtors[i].c, creditors[j].c);
    transfers.push({ from: debtors[i].name, to: creditors[j].name, amount: amt / 100 });
    debtors[i].c -= amt; creditors[j].c -= amt;
    if (!debtors[i].c) i++;
    if (!creditors[j].c) j++;
  }
  return { share: total / valid.length / 100, balances, transfers };
}
