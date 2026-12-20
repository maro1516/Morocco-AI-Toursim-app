import React, { useEffect, useState } from 'react';
import { Bitcoin, ExternalLink } from 'lucide-react';
import type { Lang } from '../services/experienceTaxonomy';
import {
  CRYPTO_COPY, CryptoQuote, TravelerPayment, canPay, canStartCheckout, cryptoPaymentsOn, fetchPaymentsForTokens,
  fetchQuotesForTokens, latestByRef, startCryptoCheckout,
} from '../services/cryptoPayments';

// MSJ-108: crypto as a payment option for one booking request in My Bookings.
//   * the host set an online price and nothing is paid yet → "Pay {amount} in crypto" (the server opens the order);
//   * a payment exists → its status, and the payment page while it can still be paid.
// Renders nothing while crypto payments are off (config/features.ts) or when the request has no price and no payment.
export const CryptoPayButton: React.FC<{ token?: string; refId: string; lang: Lang }> = ({ token, refId, lang }) => {
  const [payment, setPayment] = useState<TravelerPayment | null>(null);
  const [quote, setQuote] = useState<CryptoQuote | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const on = cryptoPaymentsOn();

  useEffect(() => {
    if (!on || !token) return;
    let alive = true;
    Promise.all([fetchPaymentsForTokens([token]), fetchQuotesForTokens([token])])
      .then(([payments, quotes]) => {
        if (!alive) return;
        setPayment(latestByRef(payments)[refId] ?? null);
        setQuote(quotes.find((q) => q.ref === refId) ?? null);
      })
      .catch(() => { /* status unavailable: show nothing rather than a guess */ });
    return () => { alive = false; };
  }, [on, token, refId]);

  if (!on || !token || (!payment && !quote)) return null;
  const c = CRYPTO_COPY[lang];
  const startable = canStartCheckout(quote, payment);

  const start = async () => {
    setBusy(true); setError(null);
    const res = await startCryptoCheckout(token);
    if (res.ok === true) { window.location.assign(res.url); return; }
    setError(c.checkoutErrors[res.error]);
    setBusy(false);
  };

  return (
    <div className="mt-3 rounded-lg border border-slate-200 p-3" data-testid="crypto-payment">
      {payment && !startable && (
        <>
          <p className="text-xs font-bold text-slate-800">{c.status[payment.status] ?? payment.status}</p>
          <p className="text-xs text-slate-600">{c.amount}: {payment.amount} {payment.currency}</p>
          {canPay(payment) && (
            <a href={payment.payment_url!} target="_blank" rel="noopener noreferrer"
              className="mt-2 inline-flex items-center gap-2 rounded-xl bg-gold px-3 py-2 text-xs font-bold text-white">
              <Bitcoin className="h-4 w-4" />{c.pay}<ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </>
      )}
      {startable && quote && (
        <>
          {payment && <p className="mb-1 text-xs text-slate-600">{c.status[payment.status] ?? payment.status}</p>}
          <button type="button" onClick={start} disabled={busy}
            className="inline-flex items-center gap-2 rounded-xl bg-gold px-3 py-2 text-xs font-bold text-white disabled:opacity-60">
            <Bitcoin className="h-4 w-4" />
            {busy ? c.opening : c.payAmount.replace('{amount}', String(quote.amount)).replace('{currency}', quote.currency)}
          </button>
          <p className="mt-1 text-xs text-slate-500">{c.orOnSite}</p>
        </>
      )}
      {error && <p role="alert" className="mt-2 text-xs font-bold text-red-700">{error}</p>}
    </div>
  );
};
