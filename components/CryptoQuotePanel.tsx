import React, { useEffect, useState } from 'react';
import type { Lang } from '../services/experienceTaxonomy';
import {
  CRYPTO_COPY, CRYPTO_CURRENCIES, HostQuote, clearHostQuote, cryptoPaymentsOn, loadHostQuote, saveHostQuote, validateQuote,
} from '../services/cryptoPayments';

// MSJ-108: on the host's answer page, once the request is accepted, the host can set the price a traveller pays
// online in crypto. Optional: without a price the traveller pays on site as before. Hidden while crypto is off.
export const CryptoQuotePanel: React.FC<{ by: { token?: string; ref?: string }; lang: Lang }> = ({ by, lang }) => {
  const on = cryptoPaymentsOn();
  const [quote, setQuote] = useState<HostQuote | null>(null);
  const [form, setForm] = useState({ amount: '', currency: 'EUR' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!on) return;
    let alive = true;
    loadHostQuote(by)
      .then((q) => {
        if (!alive) return;
        setQuote(q);
        if (q.amount != null) setForm({ amount: String(q.amount), currency: q.currency ?? 'EUR' });
      })
      .catch(() => { if (alive) setQuote({ amount: null, currency: null, locked: false }); });
    return () => { alive = false; };
  }, [on, by.token, by.ref]);

  if (!on || !quote) return null;
  const c = CRYPTO_COPY[lang];
  const field = 'mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900';

  const run = async (fn: () => Promise<HostQuote>) => {
    setBusy(true); setError(null); setSaved(false);
    try { const q = await fn(); setQuote(q); setSaved(true); if (q.amount == null) setForm({ amount: '', currency: 'EUR' }); }
    catch (err) { setError(err instanceof Error ? err.message : String(err)); }
    finally { setBusy(false); }
  };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const bad = validateQuote(form.amount, form.currency);
    if (bad) { setError(bad === 'amount' ? c.errAmount : c.errCurrency); return; }
    void run(() => saveHostQuote(by, form.amount, form.currency));
  };

  return (
    <section className="mt-4 rounded-2xl border border-slate-200 p-4 text-sm" data-testid="crypto-quote">
      <h2 className="font-bold text-slate-900">{c.quoteTitle}</h2>
      <p className="mt-1 text-xs text-slate-500">{c.quoteHint}</p>
      {quote.locked ? (
        <p className="mt-3 rounded-lg bg-slate-100 p-2 text-xs text-slate-700">
          {quote.amount != null ? `${quote.amount} ${quote.currency} · ` : ''}{c.quoteLocked}
        </p>
      ) : (
        <form onSubmit={submit} noValidate className="mt-3 space-y-2">
          <div className="grid grid-cols-3 gap-2">
            <label className="col-span-2 text-xs font-bold text-slate-500">{c.amountLabel}
              <input type="text" inputMode="decimal" className={field} value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })} />
            </label>
            <label className="text-xs font-bold text-slate-500">{c.currency}
              <select className={field} value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })}>
                {CRYPTO_CURRENCIES.map((cur) => <option key={cur} value={cur}>{cur}</option>)}
              </select>
            </label>
          </div>
          {error && <p role="alert" className="rounded-lg bg-red-50 p-2 text-xs font-bold text-red-700">{error}</p>}
          {saved && !error && <p className="text-xs font-bold text-emerald-700">{c.savedQuote}</p>}
          {quote.amount == null && !saved && <p className="text-xs text-slate-500">{c.noQuote}</p>}
          <div className="flex gap-2">
            <button type="submit" disabled={busy} className="rounded-xl bg-gold px-3 py-2 text-xs font-bold text-white disabled:opacity-60">{c.saveQuote}</button>
            {quote.amount != null && (
              <button type="button" disabled={busy} onClick={() => void run(() => clearHostQuote(by))}
                className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700 disabled:opacity-60">{c.clearQuote}</button>
            )}
          </div>
        </form>
      )}
    </section>
  );
};
