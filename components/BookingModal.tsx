import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Calendar, User, ClipboardCheck, CheckCircle, Loader2, AlertTriangle } from 'lucide-react';
import { TravelPolicy } from '../types';
import { checkBookingCompliance } from '../services/travelPolicyService';
import { dataService } from '../services/dataService';
import { useAuth } from '../hooks/useAuth';
import { track } from '../services/telemetry';
import { useI18n } from '../services/i18n';
import { canShowPrice } from '../services/pricing';

interface BookingModalProps {
  item: any;
  onClose: () => void;
}

/** Booking request: saved as pending for the provider to confirm. No payment is taken in the app yet. */
export const BookingModal: React.FC<BookingModalProps> = ({ item, onClose }) => {
  const { currentUser } = useAuth();
  const { t } = useI18n();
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

  const total = item.price * formData.quantity;
  const complianceResult = policy ? checkBookingCompliance({ price: total, category: item.category || 'Hotel' }, policy) : null;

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
        amount: total,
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
        <button onClick={onClose} className="absolute top-6 right-6 p-2 text-slate-400 hover:text-slate-600 z-10">
          <X className="w-6 h-6" />
        </button>

        <div className="p-10">
          {/* Progress Bar */}
          <div className="flex gap-2 mb-10">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className={`h-1.5 flex-1 rounded-full transition-colors ${step >= i ? 'bg-red-600' : 'bg-slate-100'}`} />
            ))}
          </div>

          <AnimatePresence mode="wait">
            {step === 1 && (
              <motion.div key="s1" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                <h3 className="text-3xl font-serif font-bold mb-6">{t('booking.details')}</h3>
                <div className="space-y-6">
                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-2">Preferred Date</label>
                    <div className="relative">
                      <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
                      <input 
                        type="date" 
                        value={formData.date}
                        onChange={(e) => setFormData({...formData, date: e.target.value})}
                        className="w-full bg-slate-50 border border-slate-200 rounded-2xl py-4 pl-12 pr-4 focus:ring-2 focus:ring-red-500 outline-none" 
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-2">Quantity</label>
                    <div className="flex items-center gap-4">
                      <button onClick={() => setFormData({...formData, quantity: Math.max(1, formData.quantity - 1)})} className="w-12 h-12 rounded-xl bg-slate-100 flex items-center justify-center font-bold text-xl hover:bg-slate-200">-</button>
                      <span className="text-xl font-bold w-12 text-center">{formData.quantity}</span>
                      <button onClick={() => setFormData({...formData, quantity: formData.quantity + 1})} className="w-12 h-12 rounded-xl bg-slate-100 flex items-center justify-center font-bold text-xl hover:bg-slate-200">+</button>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {step === 2 && (
              <motion.div key="s2" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                <h3 className="text-3xl font-serif font-bold mb-6">Contact Information</h3>
                <div className="space-y-6">
                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-2">{t('auth.name')}</label>
                    <div className="relative">
                      <User className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
                      <input 
                        placeholder="Ahmed Al-Maghribi"
                        value={formData.name}
                        onChange={(e) => setFormData({...formData, name: e.target.value})}
                        className="w-full bg-slate-50 border border-slate-200 rounded-2xl py-4 pl-12 pr-4 focus:ring-2 focus:ring-red-500 outline-none" 
                      />
                    </div>
                  </div>
                  <div className="p-4 bg-orange-50 rounded-2xl border border-orange-100 flex gap-4 text-orange-800 text-sm">
                    <span className="text-2xl">🍯</span>
                    <p>Your guide will contact you within 2 hours to confirm specific delivery or meeting arrangements.</p>
                  </div>
                </div>
              </motion.div>
            )}

            {step === 3 && (
              <motion.div key="s3" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                <h3 className="text-3xl font-serif font-bold mb-6">{t('booking.review')}</h3>
                <div className="space-y-6">
                  <div className="bg-slate-50 rounded-2xl p-6 border border-slate-100 flex gap-4 text-sm text-slate-600">
                    <ClipboardCheck className="w-6 h-6 text-gold shrink-0" />
                    <p>
                      <strong className="text-slate-900">{item.name}</strong> × {formData.quantity}
                      {formData.date && <> on {new Date(formData.date).toLocaleDateString()}</>} for {formData.name || 'you'}.
                      {t('booking.noPayment')}
                    </p>
                  </div>
                  <div className="flex justify-between items-center text-xl font-bold">
                    <span>{t('booking.total')}</span>
                    <span className={canShowPrice(item) ? 'text-red-600' : 'text-sm font-semibold text-slate-700'}>{canShowPrice(item) ? `$${total}` : t('price.byPartner')}</span>
                  </div>

                  <label className="flex items-start gap-3 rounded-2xl border border-slate-200 p-4 cursor-pointer">
                    <input type="checkbox" required checked={adult} onChange={(e) => setAdult(e.target.checked)}
                      className="mt-1 h-5 w-5 accent-cedar" aria-describedby="adult-hint" />
                    <span>
                      <span className="block font-semibold text-slate-900">{t('booking.adult')}</span>
                      <span id="adult-hint" className="block text-xs text-slate-500 mt-0.5">{t('booking.adultHint')}</span>
                    </span>
                  </label>

                  {complianceResult && !complianceResult.isCompliant && (
                    <div className="p-4 bg-rose-50 rounded-2xl border border-rose-100 flex gap-4 text-rose-800 text-sm">
                      <AlertTriangle className="w-6 h-6 shrink-0" />
                      <div>
                        <p className="font-bold">Policy Violation Detected</p>
                        <p className="opacity-80">{complianceResult.reason}</p>
                        <p className="mt-2 text-xs font-medium">This booking requires manager approval.</p>
                      </div>
                    </div>
                  )}
                </div>
              </motion.div>
            )}

            {step === 4 && (
              <motion.div key="s4" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="text-center py-10">
                <div className="w-24 h-24 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-8">
                  <CheckCircle className="w-12 h-12" />
                </div>
                <h3 className="text-4xl font-serif font-bold mb-4 text-slate-900">{t('booking.mabrouk')}</h3>
                <p className="text-slate-600 mb-10 max-w-sm mx-auto">{t('booking.sentPrefix')} <b>{item.name}</b> {t('booking.sentSuffix')}</p>
                <button 
                  onClick={onClose}
                  className="w-full py-4 bg-slate-900 text-white rounded-2xl font-bold hover:bg-slate-800 transition-colors"
                >
                  {t('booking.close')}
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {step < 4 && error && (
            <p role="alert" className="mt-6 text-sm font-medium text-rose-600">{error}</p>
          )}

          {step < 4 && (
            <div className="flex gap-4 mt-12">
              {step > 1 && (
                <button onClick={handleBack} className="flex-1 py-4 bg-slate-100 text-slate-600 rounded-2xl font-bold">{t('booking.back')}</button>
              )}
              <button 
                onClick={step === 3 ? handleSubmit : handleNext}
                disabled={isLoading || (step === 3 && !adult)}
                className="flex-[2] py-4 bg-red-600 text-white rounded-2xl font-bold shadow-lg shadow-red-200 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : (step === 3 ? t('booking.send') : t('booking.next'))}
              </button>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
};
