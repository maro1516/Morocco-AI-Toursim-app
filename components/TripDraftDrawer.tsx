import React from 'react';
import { X, Bookmark, Trash2, Minus, Plus } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTripDraft } from '../hooks/useTripDraft';
import { useI18n } from '../services/i18n';
import { openBookingRequest, requestButtonLabel } from '../services/bookingRequest';
import { removeTripItem, setTripDates, setTripGuests, tripCityName } from '../services/tripDraft';

interface TripDraftDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

// Slide-over for the shared trip draft (MSJ-417). The CTA opens the zero-payment request drawer (MSJ-419).
export const TripDraftDrawer: React.FC<TripDraftDrawerProps> = ({ isOpen, onClose }) => {
  const draft = useTripDraft();
  const { t } = useI18n();

  const requestReservation = () => {
    openBookingRequest({ kind: 'trip' });
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex justify-end" role="dialog" aria-label={t('trip.draft')}>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
          />
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="relative w-full max-w-md bg-white h-full shadow-2xl flex flex-col"
          >
            <div className="p-6 border-b border-slate-100 flex justify-between items-center">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-gold rounded-xl flex items-center justify-center text-white">
                  <Bookmark className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-xl font-serif font-bold text-slate-900">{t('trip.draft')}</h3>
                  <p className="text-xs text-slate-500">{t('trip.savedCount', { n: String(draft.items.length) })}</p>
                </div>
              </div>
              <button onClick={onClose} aria-label={t('trip.close')} className="p-2 hover:bg-slate-100 rounded-full transition-all">
                <X className="w-6 h-6 text-slate-400" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              <section>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">{t('trip.cities')}</h4>
                {draft.cities.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {draft.cities.map(c => (
                      <span key={c} className="rounded-full bg-gold/10 px-3 py-1 text-xs font-bold text-slate-700">{tripCityName(c)}</span>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-slate-400">{t('trip.noCities')}</p>
                )}
              </section>

              <section className="grid grid-cols-2 gap-3">
                <label className="text-xs font-bold text-slate-500">
                  {t('trip.checkIn')}
                  <input
                    type="date"
                    value={draft.startDate ?? ''}
                    onChange={e => setTripDates(e.target.value || undefined, draft.endDate)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-normal text-slate-700"
                  />
                </label>
                <label className="text-xs font-bold text-slate-500">
                  {t('trip.checkOut')}
                  <input
                    type="date"
                    min={draft.startDate}
                    value={draft.endDate ?? ''}
                    onChange={e => setTripDates(draft.startDate, e.target.value || undefined)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-normal text-slate-700"
                  />
                </label>
                <div className="col-span-2 flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2">
                  <span className="text-xs font-bold text-slate-500">{t('trip.guests')}</span>
                  <div className="flex items-center gap-3">
                    <button type="button" aria-label={t('trip.fewerGuests')} onClick={() => setTripGuests(draft.guests - 1)} disabled={draft.guests <= 1} className="p-1 rounded-full border border-slate-200 disabled:opacity-40"><Minus className="w-4 h-4" /></button>
                    <span className="w-6 text-center text-sm font-bold">{draft.guests}</span>
                    <button type="button" aria-label={t('trip.moreGuests')} onClick={() => setTripGuests(draft.guests + 1)} disabled={draft.guests >= 20} className="p-1 rounded-full border border-slate-200 disabled:opacity-40"><Plus className="w-4 h-4" /></button>
                  </div>
                </div>
              </section>

              <section>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">{t('trip.savedItems')}</h4>
                {draft.items.length > 0 ? (
                  <ul className="space-y-3">
                    {draft.items.map(item => (
                      <li key={item.id} className="flex items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50 p-4">
                        <div>
                          <p className="text-sm font-bold text-slate-900">{item.name}</p>
                          <p className="text-xs text-slate-500">
                            {[item.city, item.type].filter(Boolean).join(' \u00b7 ')}
                          </p>
                        </div>
                        <button type="button" aria-label={t('trip.remove', { name: item.name })} onClick={() => removeTripItem(item.id)} className="p-2 text-slate-400 hover:text-red-500">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-slate-400">{t('trip.nothingSaved')}</p>
                )}
              </section>
            </div>

            <div className="p-6 border-t border-slate-100 space-y-3">
              {/* MSJ-297: no subtotal until partner-confirmed prices exist (seed prices are never shown). */}
              <button
                type="button"
                disabled={draft.items.length === 0}
                onClick={requestReservation}
                className="w-full rounded-2xl bg-gold py-3 font-bold text-white transition-all hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {requestButtonLabel('trip')}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

// Mobile bottom bar: appears once an item is saved.
export const TripDraftMobileBar: React.FC<{ onOpen: () => void; hidden?: boolean }> = ({ onOpen, hidden }) => {
  const draft = useTripDraft();
  const { t } = useI18n();
  if (hidden || draft.items.length === 0) return null;
  return (
    <button
      type="button"
      onClick={onOpen}
      className="sm:hidden fixed bottom-0 inset-x-0 z-[90] flex items-center justify-center gap-2 bg-gold py-3 text-sm font-bold text-white shadow-2xl"
    >
      <Bookmark className="w-4 h-4" />
      {t('trip.draft')} ({draft.items.length})
    </button>
  );
};
