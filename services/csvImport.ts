// Bulk expense import (MSJ-77). Reads the same columns the Export CSV button writes
// (Merchant, Category, Date, Amount, Currency; Status and Compliant are ignored because
// the database decides them), so an exported file can be re-imported.

export interface ImportedExpense { merchant: string; category: string; date: string; amount: number; currency: string }
export interface ImportResult { rows: ImportedExpense[]; errors: string[] }

export const MAX_IMPORT_ROWS = 200;

/** Splits one CSV line, honouring double quotes ("a, b" and "" escapes). */
export function splitCsvLine(line: string, delim = ','): string[] {
  const out: string[] = [];
  let cur = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cur += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === delim) { out.push(cur.trim()); cur = ''; }
    else cur += ch;
  }
  out.push(cur.trim());
  return out;
}

export function parseExpenseCsv(text: string): ImportResult {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim());
  if (!lines.length) return { rows: [], errors: ['The file is empty.'] };
  // Excel in French locales writes ";" (and decimal commas); detect it from the header.
  const delim = lines[0].includes(';') && !lines[0].includes(',') ? ';' : ',';
  const head = splitCsvLine(lines[0], delim).map((h) => h.toLowerCase());
  const col = (name: string) => head.indexOf(name);
  const need = ['merchant', 'category', 'date', 'amount'];
  const missing = need.filter((n) => col(n) < 0);
  if (missing.length) return { rows: [], errors: [`Missing column(s): ${missing.join(', ')}. Expected: Merchant, Category, Date, Amount, Currency.`] };

  const rows: ImportedExpense[] = [];
  const errors: string[] = [];
  const body = lines.slice(1);
  if (body.length > MAX_IMPORT_ROWS) errors.push(`Only the first ${MAX_IMPORT_ROWS} rows are imported.`);
  body.slice(0, MAX_IMPORT_ROWS).forEach((line, i) => {
    const c = splitCsvLine(line, delim);
    const n = i + 2; // line number in the file
    const amount = Number(String(c[col('amount')] ?? '').replace(/\s/g, '').replace(',', '.'));
    const date = c[col('date')] ?? '';
    const currency = (col('currency') >= 0 ? c[col('currency')] : 'MAD')?.toUpperCase() || 'MAD';
    const merchant = (c[col('merchant')] ?? '').slice(0, 200) || 'Unknown';
    const category = (c[col('category')] ?? '').slice(0, 100);
    if (!(amount > 0)) return void errors.push(`Line ${n}: amount must be a number above 0.`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) return void errors.push(`Line ${n}: date must be YYYY-MM-DD.`);
    if (!/^[A-Z]{3}$/.test(currency)) return void errors.push(`Line ${n}: currency must be a 3-letter code such as MAD.`);
    if (!category) return void errors.push(`Line ${n}: category is empty.`);
    rows.push({ merchant, category, date, amount: Math.round(amount * 100) / 100, currency });
  });
  return { rows, errors };
}
