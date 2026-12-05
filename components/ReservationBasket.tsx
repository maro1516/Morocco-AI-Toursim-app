// MSJ-308: the "Requests" panel. Bookings are requests until payments exist (MSJ-186): no cart, no checkout,
// no total. Each line goes to the partner as a pending booking request; the partner confirms price and availability.
import React, { useState } from 'react';
import { ReservationItem } from '../types';
import { X, Calendar, Trash2, ClipboardList, Send, CheckCircle, Loader2, Compass } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useI18n } from '../services/i18n';
import { canShowPrice, priceText } from '../services/pricing';
import { dataService } from '../services/dataService';
import { useAuth } from '../hooks/useAuth';
import { reportError, track } from '../services/telemetry';

interface ReservationBasketProps {
  isOpen: boolean;
  onClose: () => void;
  reservations: ReservationItem[];
  onRemove: (id: string) => void;
  onClear: () => void;
  /** Opens sign-in: requests are tied to an account so the partner can reply. */
  onSignIn?: () => void;
  /** Empty state action: go to the destinations list. */
  onBrowse?: () => void;
}

/** Booking type stored with the request, from the place category. */
export function requestType(category: string): 'hotel' | 'activity' | 'bazaar' {
  const c = category.toLowerCase();
  if (['hotel', 'camp', 'riad'].includes(c)) return 'hotel';
  if (['shop', 'bazaar', 'stall'].includes(c)) return 'bazaar';
  return 'activity';
}

export const ReservationBasket: React.FC<ReservationBasketProps> = ({
  isOpen,
  onClose,
  reservations,
  onRemove,
  onClear,
  onSignIn,
  onBrowse,
}) => {
  const { t } = useI18n();
  const { currentUser } = useAuth();
  const [adult, setAdult] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState<string[] | null>(null);
  const count = reservations.length;

  const close = () => { setSent(null); setError(''); onClose(); };

  const send = async () => {
    setError('');
    if (!currentUser) { setError(t('requests.signInFirst')); return; }
    if (!adult) { setError(t('requests.adultFirst')); return; }
    setSending(true);
    const done: string[] = [];
    try {
      for (const item of reservations) {
        await dataService.saveBooking({
          type: requestType(item.category),
          itemName: item.name,
          date: new Date(item.date || Date.now()).toISOString(),
          // Never store a seed price: the partner sets the price (MSJ-297).
          amount: canShowPrice(item) ? item.price : 0,
          customerName: currentUser.name,
          adultConfirmed: true,
        });
        done.push(item.id);
        track('booking_requested', { type: requestType(item.category), source: 'requests' });
      }
      setSent(reservations.map((r) => r.name));
      onClear();
    } catch (err) {
      reportError(err, 'send requests');
      done.forEach((id) => onRemove(id));
      setError(t('requests.sendFailed', { n: String(count - done.length) }));
    } finally {
      setSending(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={close}
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="requests-title"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="relative w-full max-w-md bg-white h-full shadow-2xl flex flex-col"
          >
            <div className="p-6 md:p-8 border-b border-slate-100 flex justify-between items-center">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-cedar rounded-xl flex items-center justify-center text-white">
                  <ClipboardList className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 id="requests-title" className="text-xl font-serif font-bold text-slate-900">{t('requests.title')}</h3>
                  {(sent || count > 0) && (
                    <p className="text-xs text-slate-600">
                      {sent ? t('requests.sentCount', { n: String(sent.length) }) : count === 1 ? t('requests.countOne') : t('requests.count', { n: String(count) })}
                    </p>
                  )}
                </div>
              </div>
              <button onClick={close} aria-label={t('common.close')} className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center hover:bg-slate-100 rounded-full transition-all">
                <X className="w-6 h-6 text-slate-500" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 md:p-8 space-y-4">
              {sent ? (
                <div className="h-full flex flex-col items-center justify-center text-center space-y-4" role="status">
                  <div className="w-20 h-20 bg-cedar/10 text-cedar rounded-full flex items-center justify-center">
                    <CheckCircle className="w-10 h-10" aria-hidden="true" />
                  </div>
                  <p className="text-xl font-serif font-bold text-slate-900">{t('requests.sentTitle')}</p>
                  <ul className="text-sm text-slate-700">{sent.map((n, i) => <li key={`${n}-${i}`}>{n}</li>)}</ul>
                  <p className="text-sm text-slate-600 max-w-xs">{t('requests.nextSteps')}</p>
                </div>
              ) : count > 0 ? (
                reservations.map((item) => (
                  <div key={item.id} className="flex gap-4 p-4 bg-slate-50 rounded-2xl border border-slate-100">
                    <div className="flex-1">
                      <div className="flex justify-between items-start gap-3 mb-1">
                        <h4 className="font-bold text-slate-900 text-sm">{item.name}</h4>
                        <span className="text-xs font-semibold text-slate-700 text-end">{priceText(item, t('price.onRequest'))}</span>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-slate-600 mb-1">
                        <span className="uppercase tracking-wider font-bold text-cedar">{item.category}</span>
                        <span aria-hidden="true">•</span>
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3" aria-hidden="true" /> {item.date}
                        </span>
                      </div>
                      <button
                        onClick={() => onRemove(item.id)}
                        aria-label={`${t('requests.remove')}: ${item.name}`}
                        className="min-h-[44px] -my-2 text-xs font-bold text-slate-600 hover:text-cedar inline-flex items-center gap-1 transition-all"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" /> {t('requests.remove')}
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-center space-y-4">
                  <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center text-slate-400">
                    <ClipboardList className="w-10 h-10" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="font-bold text-slate-900">{t('requests.emptyTitle')}</p>
                    <p className="text-sm text-slate-600 mt-1">{t('requests.emptyHint')}</p>
                  </div>
                  {onBrowse && (
                    <button type="button" onClick={() => { close(); onBrowse(); }}
                      className="inline-flex items-center gap-2 min-h-[44px] rounded-2xl bg-slate-900 px-5 text-sm font-bold text-white hover:bg-cedar">
                      <Compass className="w-4 h-4" aria-hidden="true" /> {t('requests.browse')}
                    </button>
                  )}
                </div>
              )}
            </div>

            {sent ? (
              <div className="p-6 md:p-8 border-t border-slate-100">
                <button type="button" onClick={close} className="w-full min-h-[48px] rounded-2xl bg-slate-900 text-white font-bold">{t('requests.done')}</button>
              </div>
            ) : count > 0 && (
              <div className="p-6 md:p-8 bg-slate-50 border-t border-slate-100 space-y-4">
                <p className="text-sm text-slate-700">{t('requests.noPayment')}</p>
                {currentUser ? (
                  <label className="flex items-start gap-3 cursor-pointer text-sm text-slate-800">
                    <input type="checkbox" checked={adult} onChange={(e) => setAdult(e.target.checked)} className="mt-0.5 h-5 w-5 accent-cedar" />
                    <span>{t('booking.adult')}</span>
                  </label>
                ) : (
                  <p className="text-sm text-slate-700">{t('requests.signInHint')}</p>
                )}
                {error && <p role="alert" className="text-sm font-medium text-rose-700">{error}</p>}
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={onClear}
                    className="min-h-[48px] rounded-2xl font-bold text-sm text-slate-600 hover:bg-slate-200 transition-all"
                  >
                    {t('requests.clear')}
                  </button>
                  {currentUser ? (
                    <button type="button" onClick={send} disabled={sending}
                      className="inline-flex items-center justify-center gap-2 min-h-[48px] bg-cedar text-white rounded-2xl font-bold text-sm hover:bg-slate-900 transition-all disabled:opacity-70">
                      {sending ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Send className="w-4 h-4" aria-hidden="true" />}
                      {t('requests.send', { n: String(count) })}
                    </button>
                  ) : (
                    <button type="button" onClick={() => { close(); onSignIn?.(); }}
                      className="min-h-[48px] bg-slate-900 text-white rounded-2xl font-bold text-sm hover:bg-cedar transition-all">
                      {t('requests.signIn')}
                    </button>
                  )}
                </div>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
