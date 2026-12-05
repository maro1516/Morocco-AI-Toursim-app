// MSJ-222: the scheduled spend report, as pure functions (no Deno, no network) so it is unit-tested with Vitest.
// One CSV per company, built only from that company's claims. Amounts in different currencies are never added.

export interface ReportRow {
  expense_date: string; merchant: string; category: string; amount: number | string; currency: string;
  status: string; is_compliant: boolean; cost_centre_code: string | null; kind?: string | null;
}

const cell = (v: string) => (/[",;\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
/** A leading = + - @ would let a spreadsheet run the cell as a formula; prefix it with an apostrophe. */
const safe = (v: string) => (/^[=+\-@\t\r]/.test(v) ? `'${v}` : v);

export const REPORT_HEADER = ['Date', 'Merchant', 'Category', 'Type', 'Amount', 'Currency', 'Status', 'Compliant', 'ERP code'];

export function buildReportCsv(rows: ReportRow[]): string {
  const lines = [REPORT_HEADER.join(',')];
  for (const r of rows) {
    lines.push([
      r.expense_date, safe(r.merchant), safe(r.category), r.kind ?? 'standard', Number(r.amount).toFixed(2), r.currency,
      r.status, r.is_compliant ? 'Yes' : 'No', safe(r.cost_centre_code ?? ''),
    ].map((v) => cell(String(v))).join(','));
  }
  return '﻿' + lines.join('\r\n');
}

export function totalsByCurrency(rows: ReportRow[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const r of rows) if (r.status !== 'rejected') out[r.currency] = Math.round(((out[r.currency] ?? 0) + Number(r.amount)) * 100) / 100;
  return out;
}

/** The period a report covers: the 7 days or the calendar month before `now`. */
export function reportPeriod(frequency: 'weekly' | 'monthly', now: Date): { from: string; to: string } {
  const day = (d: Date) => d.toISOString().slice(0, 10);
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 1));
  if (frequency === 'weekly') {
    return { from: day(new Date(end.getTime() - 6 * 86_400_000)), to: day(end) };
  }
  const first = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
  const last = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 0));
  return { from: day(first), to: day(last) };
}

/** The e-mail body: totals only, no names; the detail is in the attached CSV of the company's own claims. */
export function reportText(company: string, period: { from: string; to: string }, rows: ReportRow[]): string {
  const totals = Object.entries(totalsByCurrency(rows)).map(([c, n]) => `${n.toFixed(2)} ${c}`).join(' · ') || '0.00 MAD';
  return `Spend report for ${company}, ${period.from} to ${period.to}.\n${rows.length} claims. Total (rejected left out): ${totals}.\n` +
    'The attached CSV lists your company\'s claims with their ERP codes. Sent by Morocco AI Tour; change or stop it under Company tools › Spend dashboard and reports.';
}

/** Constant-time comparison for the cron secret. */
export function sameSecret(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
