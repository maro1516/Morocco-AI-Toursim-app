// Company cards with their balance, and freeze / unfreeze. Card data is metadata only (last four digits,
// expiry, limit, spent): no card number is stored or shown. Issuing new cards needs a card-issuing
// partner, which is not connected yet, so cards are added by finance from the admin side.
import React from 'react';
import { CreditCard, Snowflake, Play } from 'lucide-react';
import type { VirtualCard } from '../types';
import { cardBalance, cardTotals } from '../services/cards';

const mad = (n: number) => `${n.toLocaleString(undefined, { maximumFractionDigits: 2 })} MAD`;

export const CardsPanel: React.FC<{ cards: VirtualCard[]; onToggle: (c: VirtualCard) => void; busyId: string | null }> = ({ cards, onToggle, busyId }) => {
  if (!cards.length) {
    return (
      <div className="text-center py-12 max-w-md mx-auto">
        <CreditCard className="w-10 h-10 mx-auto text-slate-300" aria-hidden="true" />
        <p className="mt-4 font-bold text-slate-900">No company card yet</p>
        <p className="mt-2 text-sm text-slate-500">Cards are issued by your finance team. Once one is assigned to you, its balance and limit appear here, and you can freeze it at any time.</p>
      </div>
    );
  }
  const t = cardTotals(cards);
  return (
    <div className="space-y-8">
      <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4" data-testid="card-totals">
        <div className="bg-slate-50 rounded-2xl p-5"><dt className="text-xs font-bold uppercase tracking-wider text-slate-500">Available balance</dt><dd className="mt-2 text-2xl font-bold text-slate-900">{mad(t.available)}</dd></div>
        <div className="bg-slate-50 rounded-2xl p-5"><dt className="text-xs font-bold uppercase tracking-wider text-slate-500">Spent / limit</dt><dd className="mt-2 text-2xl font-bold text-slate-900">{mad(t.spent)} <span className="text-base text-slate-500">/ {mad(t.limit)}</span></dd></div>
        <div className="bg-slate-50 rounded-2xl p-5"><dt className="text-xs font-bold uppercase tracking-wider text-slate-500">Cards</dt><dd className="mt-2 text-2xl font-bold text-slate-900">{t.active} active{t.frozen ? <span className="text-base text-slate-500"> · {t.frozen} frozen</span> : null}</dd></div>
      </dl>
      <ul className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {cards.map((card) => {
          const b = cardBalance(card);
          const active = card.status === 'active';
          return (
            <li key={card.id} className="space-y-3">
              <div className={`p-6 rounded-[28px] text-white min-h-52 flex flex-col justify-between shadow-xl ${active ? 'bg-gradient-to-br from-slate-900 to-slate-800' : 'bg-slate-500'}`}>
                <div className="flex justify-between items-start">
                  <CreditCard className="w-8 h-8 opacity-60" aria-hidden="true" />
                  <span className={`text-[11px] uppercase tracking-widest font-bold px-2 py-1 rounded-full ${active ? 'bg-emerald-500/20 text-emerald-300' : 'bg-white/20 text-white'}`}>{active ? 'Active' : 'Frozen'}</span>
                </div>
                <div>
                  <p className="text-xl font-mono tracking-widest mb-3" aria-label={`Card ending ${card.lastFour}`}>•••• {card.lastFour}</p>
                  <div className="flex justify-between items-end gap-4">
                    <div><p className="text-[11px] uppercase opacity-70">Expires</p><p className="font-bold">{card.expiry}</p></div>
                    <div className="text-end"><p className="text-[11px] uppercase opacity-70">Available</p><p className="font-bold">{mad(b.available)}</p></div>
                  </div>
                </div>
              </div>
              <div>
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden" role="progressbar" aria-valuenow={b.usedPct} aria-valuemin={0} aria-valuemax={100} aria-label={`${b.usedPct}% of the limit used`}>
                  <div className={`h-full ${b.nearLimit ? 'bg-red-600' : 'bg-emerald-600'}`} style={{ width: `${b.usedPct}%` }} />
                </div>
                <p className="mt-1 text-xs text-slate-600">{mad(card.spent)} spent of {mad(card.limit)} ({b.usedPct}%){b.nearLimit ? ' · close to the limit' : ''}</p>
              </div>
              <button
                type="button"
                onClick={() => onToggle(card)}
                disabled={busyId === card.id}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700 hover:border-slate-400 disabled:opacity-50"
              >
                {active ? <><Snowflake className="w-4 h-4" aria-hidden="true" />Freeze card</> : <><Play className="w-4 h-4" aria-hidden="true" />Unfreeze card</>}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
};
