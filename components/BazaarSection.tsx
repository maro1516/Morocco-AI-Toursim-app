
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Stall } from '../types';
import { ClipboardList, ArrowLeft, Heart, Users, ShieldCheck, CheckCircle2, Check, X } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useStalls } from '../hooks/useStalls';
import { track } from '../services/telemetry';
import { SmartImage } from './SmartImage';
import { dataService } from '../services/dataService';
import { useI18n, type Key } from '../services/i18n';
import { priceText } from '../services/pricing';

export const BazaarSection: React.FC<{ 
  onBook: (item: any) => void;
  onShowNotification?: (message: string, type?: any) => void;
}> = ({ onBook, onShowNotification }) => {
  const { t } = useI18n();
  const [selectedStall, setSelectedStall] = useState<Stall | null>(null);
  const { currentUser } = useAuth();
  const stalls = useStalls();
  const [showJoinModal, setShowJoinModal] = useState(false);
  const [registrationType, setRegistrationType] = useState<'artisan' | 'business' | 'guide'>('artisan');

  // Input States for Join Modal
  const [businessName, setBusinessName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [craftDescription, setCraftDescription] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);


  const handleStartSubscription = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!businessName || !contactEmail || !craftDescription) {
      onShowNotification?.(t('bazaar.fillAll'), 'error');
      return;
    }
    setIsSubmitting(true);
    try {
      await dataService.submitStallApplication({
        ownerName: currentUser?.name ?? businessName, stallName: businessName, description: craftDescription,
        contactEmail, kind: registrationType,
      });
      setIsSuccess(true);
      track('seller_applied', { kind: registrationType });
      setBusinessName('');
      setContactEmail('');
      setCraftDescription('');
    } catch (err) {
      onShowNotification?.(err instanceof Error ? err.message : t('host.error'), 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleFavorite = async (e: React.MouseEvent, itemId: string) => {
    e.stopPropagation();
    if (!currentUser) {
      onShowNotification?.(t('bazaar.signInFav'), 'info');
      return;
    }
    try {
      await dataService.toggleFavorite(itemId);
    } catch (err) {
      onShowNotification?.(err instanceof Error ? err.message : t('bazaar.favError'), 'error');
    }
  };

  const isFavorite = (itemId: string) => {
    return currentUser?.favorites?.includes(itemId) || false;
  };

  return (
    <div className="max-w-7xl mx-auto px-6 py-16">
      <AnimatePresence mode="wait">
        {!selectedStall ? (
          <motion.div
            key="stall-list"
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 10 }}
            transition={{ duration: 0.3 }}
          >
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-12 gap-6">
              <div>
                <h2 className="text-4xl font-serif font-bold text-slate-900 mb-2">{t('bazaar.title')}</h2>
                <p className="text-slate-600">{t('bazaar.subtitle')}</p>
              </div>
              <button 
                type="button"
                onClick={() => setShowJoinModal(true)}
                className="btn-secondary"
              >
                <Users className="w-5 h-5" aria-hidden="true" /> {t('bazaar.join')}
              </button>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {stalls.map((stall) => (
                <motion.div 
                  key={stall.id}
                  whileHover={{ y: -5 }}
                  onClick={() => setSelectedStall(stall)}
                  className="bg-white rounded-3xl overflow-hidden shadow-lg border border-slate-100 cursor-pointer group flex"
                >
                  <div className="w-1/3 overflow-hidden h-48 sm:h-auto">
                    <SmartImage 
                      src={stall.image} 
                      alt={stall.name}
                      className="h-full w-full object-cover transition-transform group-hover:scale-110" 
                    />
                  </div>
                  <div className="p-8 w-2/3 relative">
                    <button 
                      type="button"
                      onClick={(e) => handleToggleFavorite(e, stall.id)}
                      aria-label={`${t('bazaar.save')}: ${stall.name}`}
                      aria-pressed={isFavorite(stall.id)}
                      className={`absolute top-4 end-4 inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full transition-all ${
                        isFavorite(stall.id) ? 'bg-marrakech text-white' : 'bg-slate-100 text-slate-400 hover:text-marrakech'
                      }`}
                    >
                      <Heart className={`w-4 h-4 ${isFavorite(stall.id) ? 'fill-current' : ''}`} />
                    </button>
                    <div className="flex justify-between items-start mb-2">
                      <h3 className="text-2xl font-bold text-slate-900 line-clamp-1">{stall.name}</h3>
                    </div>
                    <p className="text-slate-500 text-sm mb-4 line-clamp-2">{stall.description}</p>
                    <div className="flex flex-wrap gap-2">
                      <span className="text-xs font-bold bg-slate-100 px-3 py-1 rounded-full text-slate-700">{t('bazaar.reviewed')}</span>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          </motion.div>
        ) : (
          <motion.div
            key={`stall-detail-${selectedStall.id}`}
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            transition={{ duration: 0.3 }}
          >
            <button 
              type="button"
              onClick={() => setSelectedStall(null)}
              className="inline-flex min-h-[44px] items-center gap-2 text-slate-600 mb-8 hover:text-gold transition-colors"
            >
              <ArrowLeft className="w-5 h-5 rtl:rotate-180" aria-hidden="true" /> {t('bazaar.back')}
            </button>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
              <div className="lg:col-span-1">
                <SmartImage src={selectedStall.image} alt={selectedStall.name} className="w-full rounded-3xl shadow-xl aspect-square object-cover mb-6" />
                <h2 className="text-4xl font-serif font-bold mb-4">{selectedStall.name}</h2>
                <div className="p-6 bg-gold/5 rounded-2xl border border-gold/10 mb-6">
                  <div className="text-sm font-bold text-cedar mb-1">{t('bazaar.owner')}</div>
                  <div className="text-lg font-bold text-slate-900">{selectedStall.owner}</div>
                </div>
              </div>

              <div className="lg:col-span-2">
                <h3 className="text-2xl font-bold mb-8">{t('bazaar.works')}</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  {selectedStall.products.map((product) => (
                    <div 
                      key={product.id}
                      className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 group"
                    >
                      <div className="relative overflow-hidden rounded-xl mb-4">
                        <SmartImage src={product.image} alt={product.name} className="w-full aspect-video object-cover transition-transform group-hover:scale-105" />
                        <button 
                          type="button"
                          onClick={(e) => handleToggleFavorite(e, product.id)}
                          aria-label={`${t('bazaar.save')}: ${product.name}`}
                          aria-pressed={isFavorite(product.id)}
                          className={`absolute top-2 end-2 inline-flex min-h-[44px] min-w-[44px] items-center justify-center backdrop-blur rounded-full transition-all ${
                            isFavorite(product.id) ? 'bg-marrakech text-white' : 'bg-white/80 text-slate-400 hover:text-marrakech'
                          }`}
                        >
                          <Heart className={`w-4 h-4 ${isFavorite(product.id) ? 'fill-current' : ''}`} />
                        </button>
                      </div>
                      <div className="flex justify-between items-end">
                        <div>
                          <div className="text-xs text-slate-400 font-bold uppercase tracking-wider mb-1">{product.category}</div>
                          <h4 className="font-bold text-slate-900">{product.name}</h4>
                          <div className="text-sm font-bold text-marrakech mt-1">{priceText(product, t('price.onRequest'))}</div>
                        </div>
                        {/* MSJ-328: a request, not an order (no payment until MSJ-186). */}
                        <button 
                          onClick={() => onBook({ ...product, stall: selectedStall.name })}
                          aria-label={`${t('bazaar.request')}: ${product.name}`}
                          className="btn-primary px-4 text-sm"
                        >
                          <ClipboardList className="w-4 h-4" aria-hidden="true" /> {t('bazaar.request')}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showJoinModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowJoinModal(false)}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              role="dialog"
              aria-modal="true"
              aria-labelledby="bazaar-join-title"
              className="relative w-full max-w-2xl bg-white rounded-[40px] shadow-2xl overflow-hidden flex flex-col md:flex-row"
            >
              <div className="w-full md:w-2/5 bg-cedar p-10 text-white flex flex-col justify-between">
                <div>
                  <div className="w-12 h-12 bg-white/10 rounded-2xl flex items-center justify-center mb-6">
                    <ShieldCheck className="w-6 h-6 text-gold" aria-hidden="true" />
                  </div>
                  <h3 id="bazaar-join-title" className="text-3xl font-serif font-bold mb-4">{t('bazaar.joinTitle')}</h3>
                  <p className="text-white/80 text-sm leading-relaxed mb-8">{t('bazaar.joinText')}</p>
                  
                  <div className="space-y-4">
                    {(['bazaar.benefit1', 'bazaar.benefit2', 'bazaar.benefit3'] as const).map((k) => (
                      <div key={k} className="flex items-center gap-3 text-sm">
                        <CheckCircle2 className="w-4 h-4 text-gold" aria-hidden="true" />
                        <span>{t(k)}</span>
                      </div>
                    ))}
                  </div>
                </div>
                
                <div className="mt-12 pt-8 border-t border-white/10">
                  <div className="text-xs font-bold text-gold uppercase tracking-widest mb-2">{t('bazaar.free')}</div>
                  <div className="text-sm text-white/80">{t('bazaar.pricingLater')}</div>
                </div>
              </div>

              <div className="w-full md:w-3/5 p-10 flex flex-col justify-between">
                <div>
                  <div className="flex justify-between items-center mb-8">
                    <h4 className="text-xl font-bold">{t('bazaar.registration')}</h4>
                    <button type="button" onClick={() => { setShowJoinModal(false); setIsSuccess(false); }} aria-label={t('common.close')} className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-slate-500 hover:text-slate-700 transition-colors">
                      <X className="w-5 h-5" aria-hidden="true" />
                    </button>
                  </div>

                  {isSuccess ? (
                    <motion.div 
                      initial={{ scale: 0.95, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      className="text-center py-8 space-y-4"
                    >
                      <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-4 border border-emerald-200 shadow-sm">
                        <Check className="w-8 h-8" />
                      </div>
                      <h4 className="text-2xl font-serif font-bold text-slate-900">{t('host.received')}</h4>
                      <p className="text-sm text-slate-600 max-w-sm mx-auto">{t('bazaar.receivedText')}</p>
                      <button 
                        type="button"
                        onClick={() => { setShowJoinModal(false); setIsSuccess(false); }}
                        className="btn-secondary mt-6"
                      >
                        {t('bazaar.back')}
                      </button>
                    </motion.div>
                  ) : (
                    <form onSubmit={handleStartSubscription} className="space-y-6">
                      <div>
                        <div id="bazaar-kind-label" className="block text-xs font-bold text-slate-600 uppercase tracking-widest mb-3">{t('bazaar.iAm')}</div>
                        <div role="group" aria-labelledby="bazaar-kind-label" className="grid grid-cols-3 gap-3">
                          {(['artisan', 'business', 'guide'] as const).map((type) => (
                            <button
                              key={type}
                              type="button"
                              onClick={() => setRegistrationType(type)}
                              aria-pressed={registrationType === type}
                              className={`min-h-[44px] rounded-xl border text-xs font-bold transition-all ${
                                registrationType === type 
                                  ? 'bg-gold border-gold text-white shadow-md' 
                                  : 'bg-white border-slate-200 text-slate-600 hover:border-gold/40'
                              }`}
                            >
                              {t(`bazaar.kind.${type}` as Key)}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-4">
                        <input 
                          type="text" 
                          required
                          placeholder={t('bazaar.namePh')}
                          aria-label={t('bazaar.namePh')}
                          value={businessName}
                          onChange={(e) => setBusinessName(e.target.value)}
                          className="w-full px-5 py-4 bg-slate-50 border border-slate-100 rounded-2xl focus:outline-none focus:border-gold transition-all text-sm text-slate-800"
                        />
                        <input 
                          type="email" 
                          required
                          placeholder={t('bazaar.emailPh')}
                          aria-label={t('bazaar.emailPh')}
                          value={contactEmail}
                          onChange={(e) => setContactEmail(e.target.value)}
                          className="w-full px-5 py-4 bg-slate-50 border border-slate-100 rounded-2xl focus:outline-none focus:border-gold transition-all text-sm text-slate-800"
                        />
                        <textarea 
                          required
                          placeholder={t('bazaar.descPh')}
                          aria-label={t('bazaar.descPh')}
                          rows={3}
                          value={craftDescription}
                          onChange={(e) => setCraftDescription(e.target.value)}
                          className="w-full px-5 py-4 bg-slate-50 border border-slate-100 rounded-2xl focus:outline-none focus:border-gold transition-all resize-none text-sm text-slate-800"
                        />
                      </div>

                      <div className="pt-4">
                        <button 
                          type="submit"
                          disabled={isSubmitting}
                          className="btn-primary w-full disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-5 h-5" aria-hidden="true" /> {isSubmitting ? t('host.submitting') : t('bazaar.apply')}
                        </button>
                        <p className="text-xs text-center text-slate-600 mt-4">{t('bazaar.legal')}</p>
                      </div>
                    </form>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
