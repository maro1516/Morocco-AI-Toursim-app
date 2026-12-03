// MSJ-34: Moroccan VAT report. The rates and deductibility are decided in Postgres
// (public.vat_rules, view public.vat_lines); this module only groups, totals and exports
// what the view returns. Nothing here invents a figure: no lines means an empty report.

export interface VatLine {
  id: string;
  userId: string;
  date: string;
  merchant: string;
  category: string;
  amount: number;
  currency: string;
  status: 'pending' | 'approved' | 'rejected';
  supplierIce: string | null;
  rate: number;
  vat: number;
  vatFromReceipt: boolean;
  deductible: boolean;
  reason: string;
  noRule: boolean;
}

export type VatRow = Record<string, unknown>;

export const toVatLine = (r: VatRow): VatLine => ({
  id: String(r.id),
  userId: String(r.user_id),
  date: String(r.expense_date),
  merchant: String(r.merchant ?? ''),
  category: String(r.category ?? ''),
  amount: Number(r.amount),
  currency: String(r.currency),
  status: r.status as VatLine['status'],
  supplierIce: (r.supplier_ice as string | null) ?? null,
  rate: Number(r.vat_rate),
  vat: Number(r.vat_amount),
  vatFromReceipt: Boolean(r.vat_from_receipt),
  deductible: Boolean(r.deductible),
  reason: String(r.reason ?? ''),
  noRule: Boolean(r.no_rule),
});

/** The report period: a calendar month (YYYY-MM) or a quarter (YYYY-Qn). Morocco files monthly or quarterly. */
export function periodRange(period: string): { from: string; to: string } {
  const q = /^(\d{4})-Q([1-4])$/.exec(period);
  if (q) {
    const y = Number(q[1]);
    const first = (Number(q[2]) - 1) * 3 + 1;
    return { from: `${y}-${String(first).padStart(2, '0')}-01`, to: lastDay(y, first + 2) };
  }
  const m = /^(\d{4})-(\d{2})$/.exec(period);
  if (!m) throw new Error(`Unknown period ${period}`);
  return { from: `${period}-01`, to: lastDay(Number(m[1]), Number(m[2])) };
}
function lastDay(y: number, month: number): string {
  const d = new Date(Date.UTC(y, month, 0)).getUTCDate();
  return `${y}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function inPeriod(lines: VatLine[], period: string): VatLine[] {
  const { from, to } = periodRange(period);
  return lines.filter((l) => l.date >= from && l.date <= to);
}

/** Recent periods to choose from, newest first: this quarter, the last 3 quarters, the last 6 months. */
export function periodOptions(today = new Date()): string[] {
  const y = today.getUTCFullYear();
  const m = today.getUTCMonth() + 1;
  const quarters: string[] = [];
  let qy = y, qn = Math.ceil(m / 3);
  for (let i = 0; i < 4; i++) {
    quarters.push(`${qy}-Q${qn}`);
    qn -= 1; if (qn === 0) { qn = 4; qy -= 1; }
  }
  const months: string[] = [];
  for (let i = 0; i < 6; i++) {
    const d = new Date(Date.UTC(y, m - 1 - i, 1));
    months.push(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`);
  }
  return [...quarters, ...months];
}

export interface VatTotals {
  lines: number;
  vatPaid: number;       // Moroccan VAT on MAD expenses
  deductible: number;    // approved, deductible category, supplier ICE present
  excluded: number;      // excluded by CGI art. 106 (hotels, meals, transport, reception)
  toFix: number;         // deductible category but missing ICE or not yet approved
  foreignLines: number;  // paid in another currency: no Moroccan VAT
  byRate: Record<string, number>;
}

const r2 = (n: number) => Math.round(n * 100) / 100;

export function summarize(lines: VatLine[]): VatTotals {
  const t: VatTotals = { lines: lines.length, vatPaid: 0, deductible: 0, excluded: 0, toFix: 0, foreignLines: 0, byRate: {} };
  for (const l of lines) {
    if (l.status === 'rejected') continue;
    if (l.currency !== 'MAD') { t.foreignLines += 1; continue; }
    t.vatPaid += l.vat;
    t.byRate[`${l.rate}%`] = (t.byRate[`${l.rate}%`] ?? 0) + l.vat;
    if (l.deductible) t.deductible += l.vat;
    else if (l.reason.startsWith('Excluded')) t.excluded += l.vat;
    else t.toFix += l.vat;
  }
  t.vatPaid = r2(t.vatPaid); t.deductible = r2(t.deductible); t.excluded = r2(t.excluded); t.toFix = r2(t.toFix);
  for (const k of Object.keys(t.byRate)) t.byRate[k] = r2(t.byRate[k]);
  return t;
}

const cell = (v: string) => (/[",;\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

/** CSV for the accountant (UTF-8 with BOM so Excel shows accents). Rejected claims are left out. */
export function vatCsv(lines: VatLine[]): string {
  const head = ['Date', 'Supplier', 'Supplier ICE', 'Category', 'Amount incl. VAT', 'Currency', 'VAT rate', 'VAT', 'VAT source', 'Deductible', 'Reason', 'Status'];
  const rows = lines
    .filter((l) => l.status !== 'rejected')
    .map((l) => [
      l.date, l.merchant, l.supplierIce ?? '', l.category, l.amount.toFixed(2), l.currency, `${l.rate}%`,
      l.vat.toFixed(2), l.vatFromReceipt ? 'Receipt' : 'Computed from rate', l.deductible ? 'Yes' : 'No', l.reason, l.status,
    ].map((v) => cell(String(v))).join(','));
  return '﻿' + [head.join(','), ...rows].join('\r\n');
}

/** A supplier ICE is 15 digits. Spaces are tolerated while typing and removed before saving. */
export function normaliseIce(v: string): string | null {
  const d = v.replace(/\s+/g, '');
  return d === '' ? null : d;
}
export const isValidIce = (v: string | null) => v === null || /^[0-9]{15}$/.test(v);

/** True when the database does not have the VAT view yet (migration 024 not applied). */
export function isVatNotEnabled(err: unknown): boolean {
  const m = err instanceof Error ? err.message : String(err);
  return /vat_lines|PGRST205|42P01|schema cache/i.test(m);
}
