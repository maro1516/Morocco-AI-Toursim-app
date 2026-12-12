import React, { useEffect, useState } from 'react';

import {
  BILLING_MODELS, defaultBillingModel, formatMad, formatRate, loadCurrentTerms, parseMonthlyFee, percentToBps, setBillingTerms,
  type BillingModel, type CurrentTerms,
} from '../services/billing';
import { usePartnerI18n, type PartnerKey } from '../services/i18nPartner';

// MSJ-500: platform fees, read from billing_terms_current. The partner sees what applies to them today and any
// planned change; the admin sets new terms through admin_set_billing_terms(), which the database checks again.

const modelKey = (m: string) => `b.model.${m}` as PartnerKey;
const today = () => new Date().toISOString().slice(0, 10);
const fmtDate = (d: string, lang: string) => new Date(`${d}T00:00:00`).toLocaleDateString(lang, { dateStyle: 'medium' });

/** One sentence for the terms in force: the free pilot, a rate or a monthly amount. */
export function useTermsText() {
  const { pt, lang } = usePartnerI18n();
  return (t: CurrentTerms): string => {
    if (t.model === 'commission' && t.commission_bps !== null && t.starts_on)
      return pt('b.commission', { rate: formatRate(t.commission_bps, lang), date: fmtDate(t.starts_on, lang) });
    if (t.model === 'subscription' && t.monthly_fee_mad !== null && t.starts_on)
      return pt('b.subscription', { amount: formatMad(t.monthly_fee_mad, lang), date: fmtDate(t.starts_on, lang) });
    return pt('b.pilot');
  };
}

export const BillingSummary: React.FC<{ orgId: string }> = ({ orgId }) => {
  const { pt, lang } = usePartnerI18n();
  const text = useTermsText();
  const [terms, setTerms] = useState<CurrentTerms | null | undefined>(undefined);
  useEffect(() => {
    loadCurrentTerms([orgId]).then((r) => setTerms(r[0] ?? null)).catch(() => setTerms(null));
  }, [orgId]);
  // Nothing readable (older database, or a client company): say nothing rather than guess.
  if (!terms) return null;
  return (
    <section className="mt-5" aria-label={pt('b.title')}>
      <h4 className="mb-1 text-sm font-bold text-slate-900">{pt('b.title')}</h4>
      <p className="text-sm text-slate-800">{text(terms)}</p>
      {terms.model === 'pilot_free' && !terms.next_model && terms.default_model !== 'none' && terms.default_model !== 'pilot_free' && (
        <p className="mt-1 text-sm text-slate-600">{pt(terms.default_model === 'subscription' ? 'b.after.subscription' : 'b.after.commission')}</p>
      )}
      {terms.next_model && terms.next_starts_on && (
        <p className="mt-1 text-sm text-slate-600">{pt('b.next', { date: fmtDate(terms.next_starts_on, lang), model: pt(modelKey(terms.next_model)) })}</p>
      )}
    </section>
  );
};

export const BillingEditor: React.FC<{ orgId: string; orgName: string; kind: string; onDone: (m: string) => void }> = ({ orgId, orgName, kind, onDone }) => {
  const { pt } = usePartnerI18n();
  const text = useTermsText();
  const usual = defaultBillingModel(kind);
  const [terms, setTerms] = useState<CurrentTerms | null>(null);
  const [model, setModel] = useState<BillingModel>(usual === 'none' ? 'pilot_free' : usual);
  const [rate, setRate] = useState('');
  const [fee, setFee] = useState('');
  const [startsOn, setStartsOn] = useState(today());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    loadCurrentTerms([orgId]).then((r) => setTerms(r[0] ?? null)).catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, [orgId]);

  if (usual === 'none') return null;

  const save = async () => {
    const bps = model === 'commission' ? percentToBps(rate) : null;
    const amount = model === 'subscription' ? parseMonthlyFee(fee) : null;
    if ((model === 'commission' && bps === null) || (model === 'subscription' && amount === null)) {
      setError(pt('b.amountNeeded')); return;
    }
    setBusy(true); setError('');
    try {
      await setBillingTerms(orgId, model, { commissionBps: bps, monthlyFeeMad: amount, startsOn });
      onDone(pt('b.saved', { name: orgName }));
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  };

  return (
    <fieldset className="mt-5 rounded-2xl border border-slate-200 p-4">
      <legend className="px-1 text-sm font-bold text-slate-900">{pt('b.edit')}</legend>
      {terms && <p className="text-sm text-slate-800">{pt('b.current', { terms: text(terms) })}</p>}
      <p className="text-sm text-slate-600">{pt('b.usual', { model: pt(modelKey(usual)) })}</p>
      <div className="mt-3 flex flex-wrap items-end gap-3">
        <label className="text-sm text-slate-800">
          {pt('b.model')}
          <select value={model} onChange={(e) => setModel(e.target.value as BillingModel)}
            className="mt-1 block min-h-[44px] rounded-lg border border-slate-300 bg-white px-2 text-sm">
            {BILLING_MODELS.map((m) => <option key={m} value={m}>{pt(modelKey(m))}</option>)}
          </select>
        </label>
        {model === 'commission' && (
          <label className="text-sm text-slate-800">
            {pt('b.rate')}
            <input inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)}
              className="mt-1 block min-h-[44px] w-28 rounded-lg border border-slate-300 px-2 text-sm" />
          </label>
        )}
        {model === 'subscription' && (
          <label className="text-sm text-slate-800">
            {pt('b.fee')}
            <input inputMode="decimal" value={fee} onChange={(e) => setFee(e.target.value)}
              className="mt-1 block min-h-[44px] w-32 rounded-lg border border-slate-300 px-2 text-sm" />
          </label>
        )}
        <label className="text-sm text-slate-800">
          {pt('b.startsOn')}
          <input type="date" min={today()} value={startsOn} onChange={(e) => setStartsOn(e.target.value)}
            className="mt-1 block min-h-[44px] rounded-lg border border-slate-300 px-2 text-sm" />
        </label>
        <button type="button" disabled={busy} onClick={save}
          className="min-h-[44px] rounded-xl bg-cedar px-4 text-sm font-bold text-white disabled:opacity-60">
          {pt('b.save')}
        </button>
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-rose-700">{error}</p>}
    </fieldset>
  );
};
