import React, { useState } from 'react';
import { Plus, Trash2, Users, X } from 'lucide-react';
import { settle } from '../services/splitCosts';

/** "Split costs with your group": who paid what → who pays whom (MSJ-54). Nothing is saved or sent. */
export const SplitCostsDialog: React.FC<{ open: boolean; onClose: () => void; currency: string }> = ({ open, onClose, currency }) => {
  const [people, setPeople] = useState([{ name: '', paid: '' }, { name: '', paid: '' }]);
  if (!open) return null;
  const parsed = people.map((p) => ({ name: p.name, paid: p.paid === '' ? 0 : Number(p.paid.replace(',', '.')) }));
  const { share, transfers } = settle(parsed);
  const named = parsed.filter((p) => p.name.trim()).length;
  const set = (i: number, k: 'name' | 'paid', v: string) => setPeople((ps) => ps.map((p, j) => (j === i ? { ...p, [k]: v } : p)));
  const fmt = (n: number) => `${n.toFixed(2)} ${currency}`;

  return (
    <div className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center bg-slate-900/40 p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="split-title" onClick={(e) => e.stopPropagation()} className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between">
          <h2 id="split-title" className="flex items-center gap-2 text-lg font-bold text-slate-900"><Users className="h-5 w-5 text-gold-deep" aria-hidden="true" /> Split costs with your group</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"><X className="h-5 w-5" /></button>
        </div>
        <p className="mt-1 text-sm text-slate-600">Enter what each person paid. Costs are shared equally; this stays on your screen and is not saved.</p>
        <ul className="mt-4 space-y-2">
          {people.map((p, i) => (
            <li key={i} className="flex items-end gap-2">
              <label className="flex-1 text-xs font-semibold text-slate-700">Name
                <input value={p.name} maxLength={40} onChange={(e) => set(i, 'name', e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-normal" />
              </label>
              <label className="w-32 text-xs font-semibold text-slate-700">Paid ({currency})
                <input inputMode="decimal" value={p.paid} onChange={(e) => set(i, 'paid', e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-normal" />
              </label>
              <button type="button" disabled={people.length <= 2} onClick={() => setPeople((ps) => ps.filter((_, j) => j !== i))} aria-label={`Remove ${p.name || `person ${i + 1}`}`} className="mb-1 rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-30"><Trash2 className="h-4 w-4" /></button>
            </li>
          ))}
        </ul>
        <button type="button" disabled={people.length >= 20} onClick={() => setPeople((ps) => [...ps, { name: '', paid: '' }])} className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-gold-deep hover:underline disabled:opacity-40"><Plus className="h-4 w-4" aria-hidden="true" /> Add a person</button>
        <div role="status" className="mt-5 rounded-2xl bg-slate-50 p-4 text-sm">
          {named < 2 ? <p className="text-slate-600">Add at least two names.</p> : (
            <>
              <p className="font-semibold text-slate-900">Each person's share: {fmt(share)}</p>
              {transfers.length === 0 ? <p className="mt-1 text-slate-600">Everyone is even.</p> : (
                <ul className="mt-2 space-y-1 text-slate-700">{transfers.map((t, i) => <li key={i}><strong>{t.from}</strong> pays <strong>{t.to}</strong> {fmt(t.amount)}</li>)}</ul>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
