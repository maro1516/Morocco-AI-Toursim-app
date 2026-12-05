// Finance exports (MSJ-39, MSJ-71): pick columns and a date range, download a CSV that Excel opens
// with the right characters, or print / save a PDF report. The chosen columns are remembered on the
// device as the user's export template.
import type { Expense } from '../types';

export const EXPORT_COLUMNS = [
  { id: 'merchant', label: 'Merchant', get: (e: Expense) => e.merchant },
  { id: 'category', label: 'Category', get: (e: Expense) => e.category },
  { id: 'date', label: 'Date', get: (e: Expense) => e.date },
  { id: 'amount', label: 'Amount', get: (e: Expense) => e.amount.toFixed(2) },
  { id: 'currency', label: 'Currency', get: (e: Expense) => e.currency },
  { id: 'tax', label: 'Tax', get: (e: Expense) => (e.taxAmount ?? 0).toFixed(2) },
  { id: 'status', label: 'Status', get: (e: Expense) => e.status },
  { id: 'compliant', label: 'Compliant', get: (e: Expense) => (e.isCompliant ? 'Yes' : 'No') },
  // MSJ-222: the ERP code of the cost centre or project, for the accounting import.
  { id: 'erp', label: 'ERP code', get: (e: Expense) => e.costCentreCode ?? '' },
] as const;
export type ColumnId = (typeof EXPORT_COLUMNS)[number]['id'];
/** The first five match the importer (MSJ-77), so a default export can be re-imported. */
export const DEFAULT_COLUMNS: ColumnId[] = ['merchant', 'category', 'date', 'amount', 'currency', 'status', 'compliant'];

const KEY = 'mat_export_template_v1';
export function loadTemplate(): ColumnId[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    const ok = Array.isArray(v) ? v.filter((c) => EXPORT_COLUMNS.some((x) => x.id === c)) : [];
    return ok.length ? ok : DEFAULT_COLUMNS;
  } catch { return DEFAULT_COLUMNS; }
}
export function saveTemplate(cols: ColumnId[]) {
  try { localStorage.setItem(KEY, JSON.stringify(cols)); } catch { /* not remembered */ }
}

export function filterByDate(rows: Expense[], from?: string, to?: string): Expense[] {
  return rows.filter((e) => (!from || e.date >= from) && (!to || e.date <= to));
}

/** A leading = + - @ would let a spreadsheet run the cell as a formula (CSV injection); prefix it with an apostrophe. */
const safe = (v: string) => (/^[=+\-@\t\r]/.test(v) && !/^-?\d+(\.\d+)?$/.test(v) ? `'${v}` : v);
const cell = (raw: string) => { const v = safe(raw); return /[",;\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; };

/** CSV with a UTF-8 byte-order mark so Excel shows accents (Fès, Café) correctly. */
export function buildCsv(rows: Expense[], cols: ColumnId[]): string {
  const defs = cols.map((c) => EXPORT_COLUMNS.find((x) => x.id === c)!).filter(Boolean);
  const lines = [defs.map((d) => d.label).join(','), ...rows.map((e) => defs.map((d) => cell(String(d.get(e)))).join(','))];
  return '﻿' + lines.join('\r\n');
}

/** Totals per currency (amounts in different currencies are never added together). */
export function totalsByCurrency(rows: Expense[]): Record<string, number> {
  return rows.reduce<Record<string, number>>((acc, e) => { acc[e.currency] = (acc[e.currency] ?? 0) + e.amount; return acc; }, {});
}
