import React, { useEffect, useState } from 'react';
import { Bitcoin, ExternalLink } from 'lucide-react';
import type { Lang } from '../services/experienceTaxonomy';
import { CRYPTO_COPY, TravelerPayment, canPay, cryptoPaymentsOn, fetchPaymentsForTokens, latestByRef } from '../services/cryptoPayments';

// MSJ-108: payment status and "Pay in crypto" for one booking request in My Bookings.
// Renders nothing while crypto payments are off (config/features.ts) or when no payment was created for it.
export const CryptoPayButton: React.FC<{ token?: string; refId: string; lang: Lang }> = ({ token, refId, lang }) => {
  const [payment, setPayment] = useState<TravelerPayment | null>(null);
  const on = cryptoPaymentsOn();

  useEffect(() => {
    if (!on || !token) return;
    let alive = true;
    fetchPaymentsForTokens([token])
      .then((rows) => { if (alive) setPayment(latestByRef(rows)[refId] ?? null); })
      .catch(() => { /* status unavailable: show nothing rather than a guess */ });
    return () => { alive = false; };
  }, [on, token, refId]);

  if (!on || !payment) return null;
  const c = CRYPTO_COPY[lang];
  return (
    <div className="mt-3 rounded-lg border border-slate-200 p-3" data-testid="crypto-payment">
      <p className="text-xs font-bold text-slate-800">{c.status[payment.status] ?? payment.status}</p>
      <p className="text-xs text-slate-600">{c.amount}: {payment.amount} {payment.currency}</p>
      {canPay(payment) && (
        <a href={payment.payment_url!} target="_blank" rel="noopener noreferrer"
          className="mt-2 inline-flex items-center gap-2 rounded-xl bg-gold px-3 py-2 text-xs font-bold text-white">
          <Bitcoin className="h-4 w-4" />{c.pay}<ExternalLink className="h-3.5 w-3.5" />
        </a>
      )}
    </div>
  );
};
