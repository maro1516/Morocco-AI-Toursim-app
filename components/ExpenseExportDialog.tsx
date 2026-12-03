import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, Printer, X } from 'lucide-react';
import type { Expense } from '../types';
import { buildCsv, ColumnId, EXPORT_COLUMNS, filterByDate, loadTemplate, saveTemplate, totalsByCurrency } from '../services/expenseExport';

/** Export dialog for expenses: columns (remembered as a template), date range, CSV or PDF. */
export const ExpenseExportDialog: React.FC<{ open: boolean; onClose: () => void; expenses: Expense[]; owner: string; onNotify?: (m: string, t?: 'success' | 'error' | 'info') => void }> = ({ open, onClose, expenses, owner, onNotify }) => {
  const [cols, setCols] = useState<ColumnId[]>(loadTemplate);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [printing, setPrinting] = useState(false);
  const rows = filterByDate(expenses, from || undefined, to || undefined).slice().sort((a, b) => a.date.localeCompare(b.date));

  useEffect(() => {
    if (!printing) return undefined;
    const done = () => setPrinting(false);
    window.addEventListener('afterprint', done);
    const t = setTimeout(() => window.print(), 50); // let the report render first
    return () => { clearTimeout(t); window.removeEventListener('afterprint', done); };
  }, [printing]);

  if (!open && !printing) return null;
  const toggle = (c: ColumnId) => setCols((cur) => (cur.includes(c) ? cur.filter((x) => x !== c) : EXPORT_COLUMNS.map((x) => x.id).filter((id) => id === c || cur.includes(id))));

  const csv = () => {
    if (!rows.length || !cols.length) { onNotify?.(rows.length ? 'Pick at least one column.' : 'No expenses in this period.', 'error'); return; }
    saveTemplate(cols);
    const url = URL.createObjectURL(new Blob([buildCsv(rows, cols)], { type: 'text/csv;charset=utf-8' }));
    Object.assign(document.createElement('a'), { href: url, download: `morocco-ai-tour-expenses-${from || 'all'}-${to || new Date().toISOString().slice(0, 10)}.csv` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    onNotify?.(`${rows.length} expense${rows.length === 1 ? '' : 's'} exported.`, 'success');
    onClose();
  };
  const pdf = () => {
    if (!rows.length || !cols.length) { onNotify?.(rows.length ? 'Pick at least one column.' : 'No expenses in this period.', 'error'); return; }
    saveTemplate(cols);
    onClose();
    setPrinting(true);
  };

  const defs = EXPORT_COLUMNS.filter((c) => cols.includes(c.id));
  const totals = totalsByCurrency(rows);
  return (
    <>
      {open && (
        <div className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center bg-slate-900/40 p-4 print:hidden" onClick={onClose}>
          <div role="dialog" aria-modal="true" aria-labelledby="export-title" onClick={(e) => e.stopPropagation()} className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between">
              <h2 id="export-title" className="text-lg font-bold text-slate-900">Export expenses</h2>
              <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"><X className="h-5 w-5" /></button>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <label className="text-sm font-semibold text-slate-700">From<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-normal" /></label>
              <label className="text-sm font-semibold text-slate-700">To<input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-normal" /></label>
            </div>
            <fieldset className="mt-4">
              <legend className="text-sm font-semibold text-slate-700">Columns <span className="font-normal text-slate-500">(remembered on this device)</span></legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {EXPORT_COLUMNS.map((c) => (
                  <label key={c.id} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm">
                    <input type="checkbox" checked={cols.includes(c.id)} onChange={() => toggle(c.id)} /> {c.label}
                  </label>
                ))}
              </div>
            </fieldset>
            <p className="mt-3 text-xs text-slate-500">{rows.length} expense{rows.length === 1 ? '' : 's'} in this period.</p>
            <div className="mt-5 flex flex-col gap-2 sm:flex-row">
              <button type="button" onClick={csv} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-slate-900 py-2.5 text-sm font-bold text-white hover:bg-cedar"><Download className="h-4 w-4" aria-hidden="true" /> CSV (opens in Excel)</button>
              <button type="button" onClick={pdf} className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 py-2.5 text-sm font-bold text-slate-800 hover:border-gold"><Printer className="h-4 w-4" aria-hidden="true" /> Print or save as PDF</button>
            </div>
          </div>
        </div>
      )}
      {printing && createPortal(
        <section id="print-report" className="hidden print:block p-8 text-black">
          <h1 className="text-2xl font-bold">Expense report</h1>
          <p className="text-sm">{owner} · {from || 'start'} to {to || new Date().toISOString().slice(0, 10)} · {rows.length} expense{rows.length === 1 ? '' : 's'} · printed {new Date().toLocaleString()}</p>
          <table className="mt-4 w-full border-collapse text-sm">
            <thead><tr>{defs.map((d) => <th key={d.id} className="border-b border-black py-1 text-start">{d.label}</th>)}</tr></thead>
            <tbody>{rows.map((e) => <tr key={e.id}>{defs.map((d) => <td key={d.id} className="border-b border-gray-300 py-1">{String(d.get(e))}</td>)}</tr>)}</tbody>
          </table>
          <p className="mt-4 text-sm font-bold">Total: {Object.entries(totals).map(([cur, v]) => `${v.toFixed(2)} ${cur}`).join(' · ')}</p>
          <p className="mt-2 text-xs">Morocco AI Tour · moroccoaitour.com</p>
        </section>,
        document.body,
      )}
    </>
  );
};
