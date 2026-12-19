import React, { useState, useEffect } from 'react';
import { Logo } from './atoms/Logo';
import { useI18n, aiKey, type Key } from '../services/i18n';
import { AI_ENABLED } from '../services/brand';
import { LEGAL } from '../config/legal';
import { LegalIdentity } from './atoms/LegalIdentity';
import { OfficialAccounts } from './atoms/OfficialAccounts';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Shield, Landmark, Check, Sparkles } from 'lucide-react';
import { dataService } from '../services/dataService';
import { openAssistant } from '../services/assistant';
import { FeedbackDialog } from './FeedbackDialog';
import { resetConsent, track } from '../services/telemetry';

interface FooterProps {
  setActiveTab: (tab: any) => void;
  setExploreTab: (tab: any) => void;
}

type ModalType = 'about' | 'host' | null;

/** Stored values stay in English; the labels are translated. */
const HOST_CRAFTS = ['Ceramics', 'Carpets', 'Spices', 'Leather', 'Jewelry', 'Textiles'] as const;
const HOST_CITIES = ['Marrakech', 'Fes', 'Chefchaouen', 'Essaouira', 'Ait Benhaddou'] as const;
/** A proper name, the same in every language. */
const COMMONS = 'Wikimedia Commons';

export const Footer: React.FC<FooterProps> = ({ setActiveTab, setExploreTab }) => {
  const { t } = useI18n();
  const [activeModal, setActiveModal] = useState<ModalType>(null);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const link = 'inline-flex items-center min-h-[44px] min-w-[44px] hover:text-gold transition-colors text-start';
  
  // Host Form State
  const [artisanName, setArtisanName] = useState('');
  const [stallName, setStallName] = useState('');
  const [category, setCategory] = useState('Ceramics');
  const [city, setCity] = useState('Marrakech');
  const [description, setDescription] = useState('');
  const [isSubmittingHost, setIsSubmittingHost] = useState(false);
  const [hostSuccess, setHostSuccess] = useState(false);
  const [hostError, setHostError] = useState('');


  // MSJ-284: the static pages' footer links to /#privacy-choices; open the consent banner when the app loads with it.
  useEffect(() => {
    if (window.location.hash === '#privacy-choices') {
      resetConsent();
      history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  }, []);


  const handleHostSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!artisanName || !stallName || !description) return;
    setIsSubmittingHost(true);
    setHostError('');
    try {
      await dataService.submitStallApplication({
        ownerName: artisanName, stallName, category, city, description, kind: 'artisan',
      });
      setHostSuccess(true);
      track('seller_applied', { kind: 'artisan' });
      setArtisanName('');
      setStallName('');
      setDescription('');
    } catch (err) {
      setHostError(err instanceof Error ? err.message : t('host.error'));
    } finally {
      setIsSubmittingHost(false);
    }
  };

  return (
    <footer className="bg-slate-50 border-t border-slate-200 py-12 md:py-16 px-6 mt-20 relative z-40 pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-16">
      <div className="max-w-7xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-10 md:gap-12">
        <div className="col-span-2 md:col-span-2">
          <div className="flex items-center gap-3 mb-6">
            <Logo size="sm" />
          </div>
          <p className="text-slate-500 max-w-sm md:mb-8">
            {t(aiKey('footer.tagline', AI_ENABLED))}
          </p>
        </div>
        <div>
          <h2 className="font-bold mb-3 md:mb-6 text-slate-900 border-s-2 border-gold ps-3">{t('nav.home')}</h2>
          <ul className="space-y-1 text-slate-500 text-sm">
            {([
              ['cities', 'explore.cities'], ['riads', 'explore.riads'], ['treks', 'explore.treks'],
              ['events', 'explore.events'], ['food', 'explore.food'],
            ] as const).map(([tab, key]) => (
              <li key={tab}>
                <button type="button" onClick={() => { setActiveTab('home'); setExploreTab(tab); window.scrollTo(0, 0); }} className={link}>
                  {t(key)}
                </button>
              </li>
            ))}
            <li><a href="/guides" onClick={(e) => { e.preventDefault(); setActiveTab('guides'); window.scrollTo(0, 0); }} className={link}>{t('footer.guides')}</a></li>
          </ul>
        </div>
        <div>
          <h2 className="font-bold mb-3 md:mb-6 text-slate-900 border-s-2 border-gold ps-3">{t('footer.platform')}</h2>
          <ul className="space-y-1 text-slate-500 text-sm">
            <li><button type="button" onClick={() => setActiveModal('about')} className={link}>{t('footer.about')}</button></li>
            <li><button type="button" onClick={() => { setActiveModal('host'); setHostSuccess(false); }} className={`${link} font-bold text-cedar hover:underline`}>{t('footer.host')}</button></li>
            <li><a href="/faq" onClick={(e) => { e.preventDefault(); setActiveTab('faq'); window.scrollTo(0, 0); }} className={link}>{t('footer.faq')}</a></li>
            <li><button type="button" onClick={() => setFeedbackOpen(true)} className={`${link} text-start`}>{t('feedback.open')}</button></li>
            <li><button type="button" onClick={() => openAssistant('support')} className={link}>{t('footer.help')}</button></li>
          </ul>
        </div>
      </div>
      <div className="max-w-7xl mx-auto pt-10 mt-10 md:pt-16 md:mt-16 border-t border-slate-200 flex flex-col md:flex-row justify-between items-center gap-4 text-xs text-slate-500">
        <div>
        <LegalIdentity className="mb-1" />
        <p>© 2026 Morocco AI Tour. {t('footer.photosPrefix')} <a href="https://commons.wikimedia.org" target="_blank" rel="noopener noreferrer" className="underline hover:text-gold">{COMMONS}</a> {t('footer.photosSuffix')}</p>
        {/* MSJ-203: official accounts; nothing renders until the owner gives the handles (data/social.json). */}
        <OfficialAccounts className="mt-2" />
        </div>
        <div className="flex flex-wrap justify-center md:justify-end lg:flex-nowrap gap-x-4 gap-y-1">
          <a href="/credits" onClick={(e) => { e.preventDefault(); setActiveTab('credits'); window.scrollTo(0, 0); }} className="inline-flex items-center min-h-[44px] px-1 hover:text-gold transition-colors">{t('footer.credits')}</a>
          <a href={`mailto:${LEGAL.supportEmail}`} className="inline-flex items-center min-h-[44px] px-1 hover:text-gold transition-colors">{t('footer.contact')}</a>
          <a href={`mailto:${LEGAL.privacyEmail}`} className="inline-flex items-center min-h-[44px] px-1 hover:text-gold transition-colors">{t('footer.privacyRequests')}</a>
          <a href="/privacy" onClick={(e) => { e.preventDefault(); setActiveTab('privacy'); window.scrollTo(0, 0); }} className="inline-flex items-center min-h-[44px] px-1 hover:text-gold transition-colors">{t('footer.privacy')}</a>
          <a href="/terms" onClick={(e) => { e.preventDefault(); setActiveTab('terms'); window.scrollTo(0, 0); }} className="inline-flex items-center min-h-[44px] px-1 hover:text-gold transition-colors">{t('footer.terms')}</a>
          <button type="button" onClick={resetConsent} className="inline-flex items-center min-h-[44px] px-1 hover:text-gold transition-colors font-semibold">{t('footer.choices')}</button>
        </div>
      </div>

      {/* Helper Notification Box */}

      {/* Dialogs on <body>: the footer is its own stacking context (z-40), under the assistant button (MSJ-351). */}
      {createPortal(<AnimatePresence>
        {activeModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setActiveModal(null)}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            />
            
            <motion.div 
              initial={{ scale: 0.95, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 20 }}
              role="dialog"
              aria-modal="true"
              aria-labelledby="footer-modal-title"
              className="relative w-full max-w-2xl bg-white rounded-[32px] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between p-6 border-b border-slate-100 bg-slate-50">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-gold/10 text-gold-deep rounded-xl">
                    {activeModal === 'about' && <Shield className="w-5 h-5" aria-hidden="true" />}
                    {activeModal === 'host' && <Landmark className="w-5 h-5" aria-hidden="true" />}
                  </div>
                  <h3 id="footer-modal-title" className="text-xl font-serif font-black text-slate-900">
                    {activeModal === 'about' ? t('about.title') : t('host.title')}
                  </h3>
                </div>
                <button 
                  type="button"
                  onClick={() => setActiveModal(null)}
                  aria-label={t('common.close')}
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-all"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Modal Core Body Scrollable */}
              <div className="flex-1 p-8 overflow-y-auto max-h-[60vh] text-slate-600 space-y-6">
                
                {/* 1. About (MSJ-205: only what the product does today) */}
                {activeModal === 'about' && (
                  <div className="space-y-6">
                    <p className="text-lg leading-relaxed text-slate-800 font-medium">{t('about.lead')}</p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="p-5 bg-gold/5 rounded-2xl border border-gold/10">
                        <h4 className="font-bold text-slate-900 flex items-center gap-2 mb-2">
                          <Landmark className="w-4 h-4 text-gold" aria-hidden="true" /> {t('about.partnersTitle')}
                        </h4>
                        <p className="text-sm text-slate-600">{t('about.partnersText')}</p>
                      </div>
                      <div className="p-5 bg-emerald-50/50 rounded-2xl border border-emerald-100">
                        <h4 className="font-bold text-emerald-800 flex items-center gap-2 mb-2">
                          <Shield className="w-4 h-4 text-emerald-700" aria-hidden="true" /> {t('about.requestsTitle')}
                        </h4>
                        <p className="text-sm text-emerald-800">{t('about.requestsText')}</p>
                      </div>
                    </div>
                  </div>
                )}

                {/* 2. Artisan application (reviewed by an admin before going live) */}
                {activeModal === 'host' && (
                  <div className="space-y-6">
                    {hostSuccess ? (
                      <motion.div 
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="p-6 bg-emerald-50 border border-emerald-100 rounded-2xl text-center space-y-4"
                      >
                        <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-2">
                          <Check className="w-6 h-6" />
                        </div>
                        <h4 className="text-xl font-bold text-emerald-800">{t('host.received')}</h4>
                        <p className="text-sm text-emerald-700 max-w-md mx-auto">
                          {t('host.receivedText')}
                        </p>
                        <button 
                          type="button"
                          onClick={() => setHostSuccess(false)}
                          className="btn-secondary"
                        >
                          {t('host.another')}
                        </button>
                      </motion.div>
                    ) : (
                      <form onSubmit={handleHostSubmit} className="space-y-5">
                        <p className="text-sm">
                          {t('host.intro')}
                        </p>
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <label htmlFor="host-name" className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">{t('host.name')}</label>
                            <input 
                              id="host-name"
                              type="text" 
                              required
                              placeholder={t('host.namePh')}
                              value={artisanName}
                              onChange={e => setArtisanName(e.target.value)}
                              className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl text-sm focus:outline-none focus:border-gold"
                            />
                          </div>
                          <div>
                            <label htmlFor="host-stall" className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">{t('host.stall')}</label>
                            <input 
                              id="host-stall"
                              type="text" 
                              required
                              placeholder={t('host.stallPh')}
                              value={stallName}
                              onChange={e => setStallName(e.target.value)}
                              className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl text-sm focus:outline-none focus:border-gold"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <label htmlFor="host-craft" className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">{t('host.craft')}</label>
                            <select 
                              id="host-craft"
                              value={category}
                              onChange={e => setCategory(e.target.value)}
                              className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl text-sm focus:outline-none focus:border-gold"
                            >
                              {HOST_CRAFTS.map((c) => <option key={c} value={c}>{t(`host.craft.${c}` as Key)}</option>)}
                            </select>
                          </div>
                          <div>
                            <label htmlFor="host-city" className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">{t('host.city')}</label>
                            <select 
                              id="host-city"
                              value={city}
                              onChange={e => setCity(e.target.value)}
                              className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl text-sm focus:outline-none focus:border-gold"
                            >
                              {HOST_CITIES.map((c) => <option key={c} value={c}>{t(`host.city.${c.replace(/ /g, '')}` as Key)}</option>)}
                            </select>
                          </div>
                        </div>

                        <div>
                          <label htmlFor="host-desc" className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">{t('host.desc')}</label>
                          <textarea 
                            id="host-desc"
                            required
                            placeholder={t('host.descPh')}
                            rows={3}
                            value={description}
                            onChange={e => setDescription(e.target.value)}
                            className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl text-sm focus:outline-none focus:border-gold resize-none"
                          />
                        </div>

                        {hostError && <p role="alert" className="text-sm font-medium text-rose-600">{hostError}</p>}
                        <button 
                          type="submit"
                          disabled={isSubmittingHost}
                          className="btn-primary w-full disabled:opacity-50"
                        >
                          {isSubmittingHost ? (
                            <span>{t('host.submitting')}</span>
                          ) : (
                            <span className="flex items-center gap-2">{t('host.submit')} <Sparkles className="w-4 h-4" aria-hidden="true" /></span>
                          )}
                        </button>
                      </form>
                    )}
                  </div>
                )}


              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>, document.body)}
    <FeedbackDialog open={feedbackOpen} onClose={() => setFeedbackOpen(false)} />
      </footer>
  );
};
