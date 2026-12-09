import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Calendar, User, ClipboardCheck, CheckCircle, Loader2, AlertTriangle } from 'lucide-react';
import { TravelPolicy } from '../types';
import { checkBookingCompliance } from '../services/travelPolicyService';
import { dataService } from '../services/dataService';
import { useAuth } from '../hooks/useAuth';
import { track } from '../services/telemetry';
import { useI18n } from '../services/i18n';
import { canShowPrice, confirmedPrice, priceText } from '../services/pricing';

interface BookingModalProps {
  item: any;
  onClose: () => void;
}

/** Booking request: saved as pending for the provider to confirm. No payment is taken in the app yet. */
export const BookingModal: React.FC<BookingModalProps> = ({ item, onClose }) => {
  const { currentUser } = useAuth();
  const { t, lang } = useI18n();
  const [step, setStep] = useState(1);
  const [adult, setAdult] = useState(false);
  const [formData, setFormData] = useState({ name: '', date: '', quantity: 1 });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [policy, setPolicy] = useState<TravelPolicy | null>(null);

  useEffect(() => {
    if (currentUser) setFormData((prev) => ({ ...prev, name: prev.name || currentUser.name }));
    dataService.getTravelPolicy(currentUser?.companyId).then(setPolicy).catch(() => setPolicy(null));
  }, [currentUser?.id]);

  // MSJ-297: no arithmetic on seed prices. Without a confirmed price there is no total and no
  // price limit check (its message would print the invented amount); the category rule still applies.
  const unit = confirmedPrice(item);
  const total = unit === null ? null : unit * formData.quantity;
  const complianceResult = policy ? checkBookingCompliance({ price: total ?? 0, category: item.category || 'Hotel' }, policy) : null;

  const handleNext = () => setStep(s => s + 1);
  const handleBack = () => setStep(s => s - 1);

  const handleSubmit = async () => {
    if (!currentUser) {
      setError(t('booking.signIn'));
      return;
    }
    setIsLoading(true);
    setError('');
    try {
      await dataService.saveBooking({
        type: item.amenities ? 'hotel' : item.duration ? 'activity' : 'bazaar',
        itemName: item.stall ? `${item.name} (${item.stall})` : item.name,
        date: formData.date ? new Date(formData.date).toISOString() : new Date().toISOString(),
        // MSJ-328: never store a seed price; the partner sets it (same rule as the Requests panel).
        amount: total ?? 0,
        customerName: formData.name || currentUser.name,
        adultConfirmed: adult,
      });
      track('booking_requested', { type: item.amenities ? 'hotel' : item.duration ? 'activity' : 'bazaar' });
      setStep(4);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send the request. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 md:p-6">
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" 
      />
      
      <motion.div
        initial={{ scale: 0.9, opacity: 0, y: 20 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.9, opacity: 0, y: 20 }}
        className="relative bg-white w-full max-w-xl rounded-[32px] shadow-2xl overflow-hidden"
      >
        <button onClick={onClose} aria-label={t('common.close')} className="absolute top-4 end-4 min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 z-10">
          <X className="w-6 h-6" aria-hidden="true" />
        </button>

        <div className="p-6 sm:p-10">
          {/* Progress (MSJ-328: brand colours, says which step this is). */}
          <div className="flex gap-2 mb-8" role="progressbar" aria-valuemin={1} aria-valuemax={4} aria-valuenow={step} aria-label={t('booking.step', { n: String(step), total: '4' })}>
            {[1, 2, 3, 4].map(i => (
              <div key={i} className={`h-1.5 flex-1 rounded-full transition-colors ${step >= i ? 'bg-gold' : 'bg-slate-100'}`} />
            ))}
          </div>

          <AnimatePresence mode="wait">
            {step === 1 && (
              <motion.div key="s1" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                <h3 className="text-3xl font-serif font-bold mb-6">{t('booking.details')}</h3>
                <div className="space-y-6">
                  <div>
                    <label htmlFor="booking-date" className="block text-sm font-bold text-slate-700 mb-2">{t('booking.date')}</label>
                    <div className="relative">
                      <Calendar className="absolute start-4 top-1/2 -translate-y-1/2 text-slate-500 w-5 h-5" aria-hidden="true" />
                      <input 
                        id="booking-date"
                        type="date" 
                        value={formData.date}
                        onChange={(e) => setFormData({...formData, date: e.target.value})}
                        className="w-full bg-slate-50 border border-slate-200 rounded-2xl py-4 ps-12 pe-4 focus:ring-2 focus:ring-gold outline-none" 
                      />
                    </div>
                  </div>
                  <div>
                    <p className="block text-sm font-bold text-slate-700 mb-2">{t('booking.quantity')}</p>
                    <div className="flex items-center gap-4">
                      <button aria-label={t('booking.less')} onClick={() => setFormData({...formData, quantity: Math.max(1, formData.quantity - 1)})} className="w-12 h-12 rounded-xl bg-slate-100 flex items-center justify-center font-bold text-xl hover:bg-slate-200">-</button>
                      <span className="text-xl font-bold w-12 text-center" aria-live="polite">{formData.quantity}</span>
                      <button aria-label={t('booking.more')} onClick={() => setFormData({...formData, quantity: formData.quantity + 1})} className="w-12 h-12 rounded-xl bg-slate-100 flex items-center justify-center font-bold text-xl hover:bg-slate-200">+</button>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {step === 2 && (
              <motion.div key="s2" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                <h3 className="text-3xl font-serif font-bold mb-6">{t('booking.contact')}</h3>
                <div className="space-y-6">
                  <div>
                    <label htmlFor="booking-name" className="block text-sm font-bold text-slate-700 mb-2">{t('auth.name')}</label>
                    <div className="relative">
                      <User className="absolute start-4 top-1/2 -translate-y-1/2 text-slate-500 w-5 h-5" aria-hidden="true" />
                      <input 
                        id="booking-name"
                        autoComplete="name"
                        value={formData.name}
                        onChange={(e) => setFormData({...formData, name: e.target.value})}
                        className="w-full bg-slate-50 border border-slate-200 rounded-2xl py-4 ps-12 pe-4 focus:ring-2 focus:ring-gold outline-none" 
                      />
                    </div>
                  </div>
                  {/* MSJ-328: no promised reply time we cannot guarantee. */}
                  <p className="p-4 bg-ivoire rounded-2xl border border-gold/30 text-slate-800 text-sm">{t('booking.contactHint')}</p>
                </div>
              </motion.div>
            )}

            {step === 3 && (
              <motion.div key="s3" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                <h3 className="text-3xl font-serif font-bold mb-6">{t('booking.review')}</h3>
                <div className="space-y-6">
                  <div className="bg-slate-50 rounded-2xl p-6 border border-slate-100 flex gap-4 text-sm text-slate-600">
                    <ClipboardCheck className="w-6 h-6 text-gold shrink-0" aria-hidden="true" />
                    <div>
                      <p><strong className="text-slate-900">{item.name}</strong> × {formData.quantity}</p>
                      {formData.date && <p>{t('booking.on', { date: new Date(formData.date).toLocaleDateString(lang) })}</p>}
                      <p className="mt-2">{t('booking.noPayment')}</p>
                    </div>
                  </div>
                  {/* MSJ-328: a request, not a checkout: the partner confirms the price (services/pricing.ts). */}
                  <div className="flex justify-between items-center gap-4">
                    <span className="font-bold text-slate-900">{t('booking.price')}</span>
                    <span className="text-sm font-semibold text-slate-700 text-end">{canShowPrice(item) ? priceText(item, t('price.onRequest')) : t('price.byPartner')}</span>
                  </div>

                  <label className="flex items-start gap-3 rounded-2xl border border-slate-200 p-4 cursor-pointer">
                    <input type="checkbox" required checked={adult} onChange={(e) => setAdult(e.target.checked)}
                      className="mt-1 h-5 w-5 accent-cedar" aria-describedby="adult-hint" />
                    <span>
                      <span className="block font-semibold text-slate-900">{t('booking.adult')}</span>
                      <span id="adult-hint" className="block text-xs text-slate-600 mt-0.5">{t('booking.adultHint')}</span>
                    </span>
                  </label>

                  {complianceResult && !complianceResult.isCompliant && (
                    <div className="p-4 bg-rose-50 rounded-2xl border border-rose-100 flex gap-4 text-rose-800 text-sm">
                      <AlertTriangle className="w-6 h-6 shrink-0" aria-hidden="true" />
                      <div>
                        <p className="font-bold">{t('booking.policyTitle')}</p>
                        <p>{complianceResult.reason}</p>
                        <p className="mt-2 text-xs font-medium">{t('booking.policyHint')}</p>
                      </div>
                    </div>
                  )}
                </div>
              </motion.div>
            )}

            {step === 4 && (
              <motion.div key="s4" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="text-center py-10">
                <div className="w-24 h-24 bg-cedar/10 text-cedar rounded-full flex items-center justify-center mx-auto mb-8">
                  <CheckCircle className="w-12 h-12" aria-hidden="true" />
                </div>
                <h3 className="text-4xl font-serif font-bold mb-4 text-slate-900">{t('booking.mabrouk')}</h3>
                <p className="text-slate-600 mb-10 max-w-sm mx-auto">{t('booking.sentPrefix')} <b>{item.name}</b> {t('booking.sentSuffix')}</p>
                <button 
                  onClick={onClose}
                  className="btn-primary w-full"
                >
                  {t('requests.done')}
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {step < 4 && error && (
            <p role="alert" className="mt-6 text-sm font-medium text-rose-700">{error}</p>
          )}

          {step < 4 && (
            <div className="flex gap-4 mt-12">
              {step > 1 && (
                <button onClick={handleBack} className="btn-secondary flex-1">{t('booking.back')}</button>
              )}
              <button 
                onClick={step === 3 ? handleSubmit : handleNext}
                disabled={isLoading || (step === 3 && !adult)}
                className="btn-primary flex-[2] disabled:cursor-not-allowed"
              >
                {isLoading ? <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" /> : (step === 3 ? t('booking.send') : t('booking.next'))}
              </button>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
};
