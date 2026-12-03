import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Calculator, Download, RefreshCw, AlertCircle, CheckCircle, XCircle, Clock, Info } from 'lucide-react';
import { dataService } from '../services/dataService';
import { reportError } from '../services/telemetry';
import { inPeriod, isVatNotEnabled, periodOptions, summarize, vatCsv, type VatLine } from '../services/vat';

// MSJ-34: Moroccan VAT report from the real expenses the user may see (RLS). The rates and the
// deductibility rules live in Postgres (public.vat_rules, view public.vat_lines). Replaces the old
// mock "VAT recovery" screen, which showed invented figures.

const mad = (n: number) => `${n.toLocaleString('fr-MA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} MAD`;

type Load = { kind: 'loading' } | { kind: 'error'; message: string } | { kind: 'off' } | { kind: 'ok'; lines: VatLine[] };

export const VatRecovery: React.FC = () => {
  const periods = useMemo(() => periodOptions(), []);
  const [period, setPeriod] = useState(periods[0]);
  const [state, setState] = useState<Load>({ kind: 'loading' });

  const load = useCallback(async () => {
    setState({ kind: 'loading' });
    try {
      setState({ kind: 'ok', lines: await dataService.getVatLines() });
    } catch (err) {
      if (isVatNotEnabled(err)) { setState({ kind: 'off' }); return; }
      reportError(err, 'VAT report');
      setState({ kind: 'error', message: 'The VAT report could not be loaded. Check your connection and try again.' });
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const lines = state.kind === 'ok' ? inPeriod(state.lines, period) : [];
  const totals = summarize(lines);

  const download = () => {
    const blob = new Blob([vatCsv(lines)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vat-report-${period}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 md:px-6 py-8 md:py-12">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
        <div>
          <div className="flex items-center gap-2 text-emerald-800 font-bold text-sm uppercase tracking-widest mb-2">
            <Calculator className="w-5 h-5" aria-hidden="true" /> Finance
          </div>
          <h1 className="text-3xl md:text-4xl font-bold font-serif text-slate-900 mb-2">VAT report</h1>
          <p className="text-slate-600 max-w-2xl">
            The VAT (TVA) included in your expenses for a period, and which part can be deducted under the Moroccan tax code.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label htmlFor="vat-period" className="text-sm font-medium text-slate-700">Period</label>
          <select
            id="vat-period"
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            className="min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-slate-900"
          >
            {periods.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
          <button
            type="button"
            onClick={download}
            disabled={state.kind !== 'ok' || lines.length === 0}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 rounded-xl bg-emerald-800 text-white font-bold disabled:opacity-50"
          >
            <Download className="w-4 h-4" aria-hidden="true" /> Download CSV
          </button>
        </div>
      </div>

      {state.kind === 'loading' && (
        <p role="status" className="flex items-center gap-2 text-slate-600"><RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" /> Loading your expenses…</p>
      )}

      {state.kind === 'off' && (
        <div role="status" className="rounded-2xl border border-amber-300 bg-amber-50 p-5 text-amber-900">
          <p className="font-bold mb-1">The VAT report is not switched on yet.</p>
          <p className="text-sm">It needs a database update that the administrator applies. Your expenses are safe and nothing is lost.</p>
        </div>
      )}

      {state.kind === 'error' && (
        <div role="alert" className="rounded-2xl border border-red-300 bg-red-50 p-5 text-red-900 flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
          <p className="flex items-center gap-2"><AlertCircle className="w-5 h-5" aria-hidden="true" /> {state.message}</p>
          <button type="button" onClick={() => void load()} className="min-h-[44px] px-4 rounded-xl border border-red-400 font-bold">Try again</button>
        </div>
      )}

      {state.kind === 'ok' && lines.length === 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-slate-700">
          <p className="font-bold mb-1">No expenses in {period}.</p>
          <p className="text-sm">Add expenses in Expenses; their VAT appears here for the month or quarter they were paid.</p>
        </div>
      )}

      {state.kind === 'ok' && lines.length > 0 && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4 mb-4">
            <Tile label="VAT paid" value={mad(totals.vatPaid)} />
            <Tile label="Deductible" value={mad(totals.deductible)} tone="ok" icon={<CheckCircle className="w-4 h-4" aria-hidden="true" />} />
            <Tile label="To complete" value={mad(totals.toFix)} tone="warn" icon={<Clock className="w-4 h-4" aria-hidden="true" />} hint="Missing ICE or not approved yet" />
            <Tile label="Not deductible" value={mad(totals.excluded)} tone="muted" icon={<XCircle className="w-4 h-4" aria-hidden="true" />} hint="Hotels, meals, travel, reception (CGI art. 106)" />
          </div>
          <p className="text-sm text-slate-600 mb-6">
            {lines.length} expense{lines.length > 1 ? 's' : ''}
            {Object.keys(totals.byRate).length > 0 && <> · by rate: {Object.entries(totals.byRate).map(([r, v]) => `${r} ${mad(v)}`).join(' · ')}</>}
            {totals.foreignLines > 0 && <> · {totals.foreignLines} paid in another currency (no Moroccan VAT)</>}
          </p>

          <ul className="space-y-3" aria-label={`VAT lines for ${period}`}>
            {lines.map((l) => (
              <li key={l.id} className="rounded-2xl border border-slate-200 bg-white p-4 grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2">
                <div className="min-w-0">
                  <p className="font-bold text-slate-900 truncate">{l.merchant}</p>
                  <p className="text-sm text-slate-600">
                    {l.date} · {l.category} · {l.amount.toFixed(2)} {l.currency}
                    {l.status !== 'approved' && <> · <span className="capitalize">{l.status}</span></>}
                  </p>
                  <p className={`text-sm mt-1 ${l.deductible ? 'text-emerald-800' : 'text-slate-600'}`}>{l.reason}{l.noRule && ' · category has no VAT rule, 20 % assumed'}</p>
                </div>
                <div className="sm:text-right">
                  <p className="font-bold text-slate-900">{l.currency === 'MAD' ? mad(l.vat) : '—'}</p>
                  {l.currency === 'MAD' && <p className="text-xs text-slate-500">{l.rate}% · {l.vatFromReceipt ? 'from the receipt' : 'computed from the rate'}</p>}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      <div className="mt-8 rounded-2xl bg-slate-50 border border-slate-200 p-4 text-sm text-slate-700 flex gap-3">
        <Info className="w-5 h-5 shrink-0 text-slate-500" aria-hidden="true" />
        <p>
          Rules used (Code Général des Impôts 2026): rates of 20 % and 10 % (art. 98-99); VAT on hotel stays, restaurant meals,
          passenger transport and reception costs is not deductible (art. 106); deduction needs an invoice with the supplier ICE (art. 101).
          When a receipt shows the VAT, that amount is used. This report helps prepare your return; it is not tax advice. Check it with your accountant.
        </p>
      </div>
    </div>
  );
};

const Tile: React.FC<{ label: string; value: string; tone?: 'ok' | 'warn' | 'muted'; icon?: React.ReactNode; hint?: string }> = ({ label, value, tone, icon, hint }) => {
  const color = tone === 'ok' ? 'text-emerald-800' : tone === 'warn' ? 'text-amber-800' : tone === 'muted' ? 'text-slate-600' : 'text-slate-900';
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <p className={`text-sm font-medium flex items-center gap-1 ${color}`}>{icon}{label}</p>
      <p className="text-xl md:text-2xl font-bold text-slate-900 mt-1">{value}</p>
      {hint && <p className="text-xs text-slate-500 mt-1">{hint}</p>}
    </div>
  );
};
