import React from 'react';
import { X, Bookmark, Trash2, Minus, Plus } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTripDraft } from '../hooks/useTripDraft';
import { openBookingRequest, requestButtonLabel } from '../services/bookingRequest';
import { removeTripItem, setTripDates, setTripGuests, tripNights, tripSubtotal } from '../services/tripDraft';

interface TripDraftDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

// Slide-over for the shared trip draft (MSJ-417). The CTA opens the zero-payment request drawer (MSJ-419).
export const TripDraftDrawer: React.FC<TripDraftDrawerProps> = ({ isOpen, onClose }) => {
  const draft = useTripDraft();
  const nights = tripNights(draft);
  const subtotal = tripSubtotal(draft);

  const requestReservation = () => {
    openBookingRequest({ kind: 'trip' });
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex justify-end" role="dialog" aria-label="My Trip Draft">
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
                  <h3 className="text-xl font-serif font-bold text-slate-900">My Trip Draft</h3>
                  <p className="text-xs text-slate-500">{draft.items.length} saved items</p>
                </div>
              </div>
              <button onClick={onClose} aria-label="Close" className="p-2 hover:bg-slate-100 rounded-full transition-all">
                <X className="w-6 h-6 text-slate-400" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              <section>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Cities</h4>
                {draft.cities.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {draft.cities.map(c => (
                      <span key={c} className="rounded-full bg-gold/10 px-3 py-1 text-xs font-bold text-slate-700">{c}</span>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-slate-400">No cities yet. Save a riad or plan a trip to add one.</p>
                )}
              </section>

              <section className="grid grid-cols-2 gap-3">
                <label className="text-xs font-bold text-slate-500">
                  Check-in
                  <input
                    type="date"
                    value={draft.startDate ?? ''}
                    onChange={e => setTripDates(e.target.value || undefined, draft.endDate)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-normal text-slate-700"
                  />
                </label>
                <label className="text-xs font-bold text-slate-500">
                  Check-out
                  <input
                    type="date"
                    min={draft.startDate}
                    value={draft.endDate ?? ''}
                    onChange={e => setTripDates(draft.startDate, e.target.value || undefined)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-normal text-slate-700"
                  />
                </label>
                <div className="col-span-2 flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2">
                  <span className="text-xs font-bold text-slate-500">Guests</span>
                  <div className="flex items-center gap-3">
                    <button type="button" aria-label="Fewer guests" onClick={() => setTripGuests(draft.guests - 1)} disabled={draft.guests <= 1} className="p-1 rounded-full border border-slate-200 disabled:opacity-40"><Minus className="w-4 h-4" /></button>
                    <span className="w-6 text-center text-sm font-bold">{draft.guests}</span>
                    <button type="button" aria-label="More guests" onClick={() => setTripGuests(draft.guests + 1)} disabled={draft.guests >= 20} className="p-1 rounded-full border border-slate-200 disabled:opacity-40"><Plus className="w-4 h-4" /></button>
                  </div>
                </div>
              </section>

              <section>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Saved items</h4>
                {draft.items.length > 0 ? (
                  <ul className="space-y-3">
                    {draft.items.map(item => (
                      <li key={item.id} className="flex items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50 p-4">
                        <div>
                          <p className="text-sm font-bold text-slate-900">{item.name}</p>
                          <p className="text-xs text-slate-500">
                            {[item.city, item.type].filter(Boolean).join(' \u00b7 ')}
                            {item.price != null && ` \u00b7 $${item.price}${item.type === 'riad' ? '/night' : ''}`}
                          </p>
                        </div>
                        <button type="button" aria-label={`Remove ${item.name}`} onClick={() => removeTripItem(item.id)} className="p-2 text-slate-400 hover:text-red-500">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-slate-400">Nothing saved yet. Use "+ Save to Trip" on a card.</p>
                )}
              </section>
            </div>

            <div className="p-6 border-t border-slate-100 space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-slate-500">Estimated subtotal ({nights} night{nights === 1 ? '' : 's'}, non-binding)</span>
                <span className="font-bold text-slate-900">${subtotal}</span>
              </div>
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
  if (hidden || draft.items.length === 0) return null;
  return (
    <button
      type="button"
      onClick={onOpen}
      className="sm:hidden fixed bottom-0 inset-x-0 z-[90] flex items-center justify-center gap-2 bg-gold py-3 text-sm font-bold text-white shadow-2xl"
    >
      <Bookmark className="w-4 h-4" />
      My Trip Draft ({draft.items.length})
    </button>
  );
};
