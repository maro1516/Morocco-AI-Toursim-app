import React, { useState } from 'react';
import type { Lang } from '../services/experienceTaxonomy';
import { CRYPTO_COPY, CRYPTO_CURRENCIES, createCryptoPayment, cryptoPaymentsOn, validatePaymentForm } from '../services/cryptoPayments';

// MSJ-108: admin form in the /partner/review console. Creates the hosted crypto payment page for a request
// the host has accepted, with the amount the host confirmed. Hidden while crypto payments are off.
// Shape of a booking reference, shown as a hint (not translated text).
const REF_SAMPLE = 'MAT-1A2B3C4D';

export const CryptoPaymentAdminPanel: React.FC<{ lang: Lang }> = ({ lang }) => {
  const [form, setForm] = useState({ ref: '', amount: '', currency: 'EUR' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  if (!cryptoPaymentsOn()) return null;
  const c = CRYPTO_COPY[lang];
  const field = 'mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900';

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const bad = validatePaymentForm(form);
    if (bad) { setError(bad === 'ref' ? c.errRef : bad === 'amount' ? c.errAmount : c.errCurrency); return; }
    setBusy(true); setError(null); setLink(null); setCopied(false);
    try { setLink((await createCryptoPayment(form)).payment_url); }
    catch (err) { setError(`${c.failed}: ${err instanceof Error ? err.message : String(err)}`); }
    finally { setBusy(false); }
  };
  const copy = async () => {
    if (!link) return;
    try { await navigator.clipboard.writeText(link); setCopied(true); } catch { /* clipboard blocked: the link stays visible */ }
  };

  return (
    <form onSubmit={submit} className="mt-6 space-y-3 rounded-2xl border border-slate-200 p-4" aria-label={c.adminTitle}>
      <h2 className="text-sm font-bold text-slate-900">{c.adminTitle}</h2>
      <p className="text-xs text-slate-500">{c.adminHint}</p>
      <label className="block text-xs font-bold text-slate-500">{c.ref}
        <input type="text" className={field} value={form.ref} onChange={(e) => setForm({ ...form, ref: e.target.value })} placeholder={REF_SAMPLE} />
      </label>
      <div className="flex gap-2">
        <label className="block flex-1 text-xs font-bold text-slate-500">{c.amountLabel}
          <input type="text" inputMode="decimal" className={field} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
        </label>
        <label className="block text-xs font-bold text-slate-500">{c.currency}
          <select className={field} value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })}>
            {CRYPTO_CURRENCIES.map((cur) => <option key={cur} value={cur}>{cur}</option>)}
          </select>
        </label>
      </div>
      {error && <p role="alert" className="rounded-lg bg-red-50 p-2 text-xs font-bold text-red-700">{error}</p>}
      <button type="submit" disabled={busy} className="w-full rounded-2xl bg-gold py-3 text-sm font-bold text-white disabled:opacity-60">{busy ? c.working : c.create}</button>
      {link && (
        <div className="rounded-lg bg-emerald-50 p-2 text-xs text-emerald-800">
          <p className="font-bold">{c.created}</p>
          <p className="break-all">{link}</p>
          <button type="button" onClick={copy} className="mt-1 font-bold text-gold hover:underline">{copied ? c.copied : c.copy}</button>
        </div>
      )}
    </form>
  );
};
