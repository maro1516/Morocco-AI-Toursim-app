// Eligibility, valuation, VAT on receipts and audit views over the user's real expenses.
// The database rule stays the authority for "compliant"; these views explain why and by how much.
import React, { useEffect, useMemo } from 'react';
import { AlertCircle, CheckCircle2, FileWarning, Hotel, Clock, Receipt } from 'lucide-react';
import type { Expense, TravelPolicy } from '../types';
import { valueExpense, vatSummary, auditFindings, type Valuation } from '../services/expenseRules';
import { convertLive, loadRates, useFx } from '../services/fx';
import { convertCurrency } from '../services/budgetUtils';

const KNOWN = ['MAD', 'EUR', 'USD'];
/** Live rate when loaded, else the fixed reference rate; null for currencies we have no rate for. */
const toMad = (a: number, c: string): number | null =>
  convertLive(a, c, 'MAD') ?? (KNOWN.includes(c) ? convertCurrency(a, c as 'MAD', 'MAD') : null);

export type InsightView = 'valuation' | 'vat' | 'audit';

interface Props { view: InsightView; expenses: Expense[]; policy: TravelPolicy | null }

const fmt = (n: number | null, currency = 'MAD') => (n === null ? '—' : `${n.toLocaleString(undefined, { maximumFractionDigits: 2 })} ${currency}`);

const Empty: React.FC<{ text: string }> = ({ text }) => (
  <p className="text-sm text-slate-500 py-10 text-center">{text}</p>
);

export const ExpenseInsights: React.FC<Props> = ({ view, expenses, policy }) => {
  const fx = useFx();
  useEffect(() => { void loadRates(); }, []);
  const rows = useMemo(
    () => expenses.map((e) => ({ e, v: valueExpense(e, policy, toMad) })),
    // fx in deps: valuations refresh when live rates arrive.
    [expenses, policy, fx],
  );

  if (!expenses.length) return <Empty text="No expenses yet. Add one or import a CSV to see eligibility, VAT and audit checks." />;
  if (view === 'valuation') return <Valuations rows={rows} policy={policy} live={fx.live} />;
  if (view === 'vat') return <Vat rows={rows} />;
  return <Audit rows={rows} />;
};

type Row = { e: Expense; v: Valuation };

const Valuations: React.FC<{ rows: Row[]; policy: TravelPolicy | null; live: boolean }> = ({ rows, policy, live }) => {
  const eligible = rows.filter((r) => r.v.eligible).length;
  const claimed = rows.reduce((s, r) => s + (r.v.amountMad ?? 0), 0);
  const reimbursable = rows.reduce((s, r) => s + (r.v.reimbursableMad ?? 0), 0);
  return (
    <div className="space-y-6">
      {!policy && (
        <p className="flex gap-2 text-sm bg-amber-50 text-amber-900 rounded-xl p-3">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          No company policy is loaded, so no caps or allowed categories apply. Values are shown as claimed.
        </p>
      )}
      <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Stat label="Eligible claims" value={`${eligible} / ${rows.length}`} />
        <Stat label="Claimed (MAD)" value={fmt(Math.round(claimed * 100) / 100)} />
        <Stat label="Reimbursable under policy" value={fmt(Math.round(reimbursable * 100) / 100)} />
      </dl>
      <p className="text-xs text-slate-500">
        Other currencies are valued in MAD at {live ? 'today\'s published rate' : 'a fixed reference rate (live rates unavailable)'}.
        Finance makes the final decision.
      </p>
      <div className="overflow-x-auto" tabIndex={0} aria-label="Expense valuations">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs uppercase tracking-wider text-slate-500 border-b border-slate-100">
              <th className="py-3 pe-4">Expense</th>
              <th className="py-3 pe-4">Value (MAD)</th>
              <th className="py-3 pe-4 hidden md:table-cell">Cap use</th>
              <th className="py-3 pe-4">Reimbursable</th>
              <th className="py-3">Eligibility</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ e, v }) => (
              <tr key={e.id} className="border-b border-slate-50 align-top">
                <td className="py-3 pe-4">
                  <p className="font-bold text-slate-900">{e.merchant}</p>
                  <p className="text-xs text-slate-500">{v.category} · {e.date} · {fmt(e.amount, e.currency)}</p>
                </td>
                <td className="py-3 pe-4 font-mono">{fmt(v.amountMad)}</td>
                <td className="py-3 pe-4 hidden md:table-cell">
                  {v.capUsePct === null ? <span className="text-slate-500">no cap</span> : (
                    <div className="w-28">
                      <div className="h-2 rounded-full bg-slate-100 overflow-hidden" role="progressbar" aria-valuenow={v.capUsePct} aria-valuemin={0} aria-valuemax={100} aria-label={`${v.capUsePct}% of the cap`}>
                        <div className={`h-full ${v.capUsePct > 100 ? 'bg-red-600' : 'bg-emerald-600'}`} style={{ width: `${Math.min(100, v.capUsePct)}%` }} />
                      </div>
                      <p className="text-xs text-slate-600 mt-1">{v.capUsePct}% of {fmt(v.capMad)}</p>
                    </div>
                  )}
                </td>
                <td className="py-3 pe-4 font-mono">{fmt(v.reimbursableMad)}</td>
                <td className="py-3">
                  {v.eligible ? (
                    <span className="inline-flex items-center gap-1 text-emerald-700 font-bold"><CheckCircle2 className="w-4 h-4" aria-hidden="true" />Eligible</span>
                  ) : (
                    <span className="text-red-700">
                      <span className="inline-flex items-center gap-1 font-bold"><AlertCircle className="w-4 h-4" aria-hidden="true" />Not fully eligible</span>
                      <ul className="text-xs mt-1 list-disc ps-4">{v.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

const Vat: React.FC<{ rows: Row[] }> = ({ rows }) => {
  const s = vatSummary(rows);
  return (
    <div className="space-y-6">
      <p className="text-sm text-slate-600 max-w-2xl">
        The tax amount written on each receipt of an eligible claim. Whether it can be deducted is shown in the VAT report:
        in Morocco, VAT on hotel stays, meals, passenger transport and reception costs is not deductible (CGI art. 106).
      </p>
      {s.byCurrency.length === 0 ? (
        <Empty text="No eligible claim has both a receipt and a tax amount yet." />
      ) : (
        <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {s.byCurrency.map((c) => (
            <Stat key={c.currency} label={`VAT on receipts · ${c.claims} claim${c.claims > 1 ? 's' : ''}`} value={fmt(c.vat, c.currency)} />
          ))}
        </dl>
      )}
      <FindingList icon={Receipt} title="Eligible claims missing a receipt" hint="Add the receipt so the VAT is documented." items={s.missingReceipt.map((e) => ({ e }))} />
      <FindingList icon={FileWarning} title="Receipts without a tax amount" hint="Enter the tax shown on the receipt, or leave it at zero if there was none." items={s.missingTax.map((e) => ({ e }))} />
    </div>
  );
};

const Audit: React.FC<{ rows: Row[] }> = ({ rows }) => {
  const a = auditFindings(rows);
  const total = a.hotelOverCap.length + a.stalePending.length + a.approvedNoReceipt.length + a.approvedNonCompliant.length;
  return (
    <div className="space-y-6">
      <p className={`flex gap-2 text-sm rounded-xl p-3 ${total ? 'bg-amber-50 text-amber-900' : 'bg-emerald-50 text-emerald-800'}`}>
        {total ? <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" /> : <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />}
        {total ? `${total} finding${total > 1 ? 's' : ''} to review.` : 'No findings: hotel caps respected, approvals up to date, receipts attached.'}
      </p>
      <FindingList icon={Hotel} title="Hotel nights above the policy cap" hint="Over the nightly cap set by the travel manager." items={a.hotelOverCap} showOver />
      <FindingList icon={Clock} title="Waiting for manager approval for more than 7 days" hint="Remind the approver or escalate." items={a.stalePending} />
      <FindingList icon={Receipt} title="Approved without a receipt" hint="Approved claims should carry their receipt." items={a.approvedNoReceipt} />
      <FindingList icon={FileWarning} title="Approved although outside policy" hint="Check that the exception was intended." items={a.approvedNonCompliant} />
    </div>
  );
};

const Stat: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="bg-slate-50 rounded-2xl p-5">
    <dt className="text-xs font-bold uppercase tracking-wider text-slate-500">{label}</dt>
    <dd className="mt-2 text-2xl font-bold text-slate-900">{value}</dd>
  </div>
);

const FindingList: React.FC<{ icon: React.ElementType; title: string; hint: string; items: { e: Expense; v?: Valuation }[]; showOver?: boolean }> = ({ icon: Icon, title, hint, items, showOver }) => {
  if (!items.length) return null;
  return (
    <section>
      <h4 className="font-bold text-slate-900 flex items-center gap-2"><Icon className="w-4 h-4 text-red-600" aria-hidden="true" />{title} ({items.length})</h4>
      <p className="text-xs text-slate-500 mb-2">{hint}</p>
      <ul className="divide-y divide-slate-100 border border-slate-100 rounded-2xl">
        {items.map(({ e, v }) => (
          <li key={e.id} className="flex flex-wrap justify-between gap-2 px-4 py-3 text-sm">
            <span><span className="font-bold text-slate-900">{e.merchant}</span> <span className="text-slate-500">· {e.date}</span></span>
            <span className="font-mono">{fmt(e.amount, e.currency)}{showOver && v ? <span className="text-red-700"> (+{fmt(v.overCapMad)})</span> : null}</span>
          </li>
        ))}
      </ul>
    </section>
  );
};
