import React, { useState, useEffect } from 'react';
import { useI18n, aiKey } from '../services/i18n';
import { AI_ENABLED } from '../services/brand';
import { LEGAL } from '../config/legal';
import { LegalIdentity } from './atoms/LegalIdentity';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  X, Shield, Landmark, TreePine, PhoneCall, HelpCircle, 
  ExternalLink, Send, Check, AlertCircle, Sparkles
} from 'lucide-react';
import { dataService } from '../services/dataService';
import { openAssistant } from './TravelAssistant';
import { FeedbackDialog } from './FeedbackDialog';
import { resetConsent, track } from '../services/telemetry';

interface FooterProps {
  setActiveTab: (tab: any) => void;
  setExploreTab: (tab: any) => void;
}

type ModalType = 'about' | 'host' | 'sustainability' | 'support' | null;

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

  // Carbon Calculator State (Sustainability)
  const [flightHours, setFlightHours] = useState('4');
  const [offsetResult, setOffsetResult] = useState({ co2: 1.2, trees: 6, cost: 18 });

  // MSJ-284: the static pages' footer links to /#privacy-choices; open the consent banner when the app loads with it.
  useEffect(() => {
    if (window.location.hash === '#privacy-choices') {
      resetConsent();
      history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  }, []);

  // Auto-calculate carbon offsets on input change
  useEffect(() => {
    const hours = parseFloat(flightHours) || 0;
    const co2 = parseFloat((hours * 0.3).toFixed(2)); // ~0.3 metric tons CO2 per hour
    const trees = Math.ceil(co2 * 5); // 5 trees offsets roughly 1 ton long term or custom metrics
    const cost = Math.ceil(trees * 3); // $3 per tree planted
    setOffsetResult({ co2, trees, cost });
  }, [flightHours]);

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
      setHostError(err instanceof Error ? err.message : 'Could not submit the application.');
    } finally {
      setIsSubmittingHost(false);
    }
  };

  return (
    <footer className="bg-slate-50 border-t border-slate-200 py-16 px-6 mt-20 relative z-40">
      <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-12">
        <div className="col-span-1 md:col-span-2">
          <div className="flex items-center gap-3 mb-6">
            <div className="flex flex-col -space-y-1">
              <span className="text-[10px] font-bold tracking-[0.2em] text-cedar uppercase">Morocco</span>
              <span className="text-2xl font-script text-gold">AI Tour</span>
            </div>
          </div>
          <p className="text-slate-500 max-w-sm mb-8">
            {t(aiKey('footer.tagline', AI_ENABLED))}
          </p>
        </div>
        <div>
          <h2 className="font-bold mb-6 text-slate-900 border-s-2 border-gold ps-3">{t('nav.home')}</h2>
          <ul className="space-y-1 text-slate-500 text-sm">
            {([
              ['cities', 'explore.cities'], ['riads', 'footer.riads'], ['treks', 'explore.treks'],
              ['events', 'footer.events'], ['food', 'footer.food'],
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
          <h2 className="font-bold mb-6 text-slate-900 border-s-2 border-gold ps-3">{t('footer.platform')}</h2>
          <ul className="space-y-1 text-slate-500 text-sm">
            <li><button type="button" onClick={() => setActiveModal('about')} className={link}>{t('footer.about')}</button></li>
            <li><button type="button" onClick={() => { setActiveModal('host'); setHostSuccess(false); }} className={`${link} font-bold text-cedar hover:underline`}>{t('footer.host')}</button></li>
            <li><a href="/faq" onClick={(e) => { e.preventDefault(); setActiveTab('faq'); window.scrollTo(0, 0); }} className={link}>{t('footer.faq')}</a></li>
            <li><button type="button" onClick={() => setFeedbackOpen(true)} className={`${link} text-start`}>{t('feedback.open')}</button></li>
            <li><button type="button" onClick={() => openAssistant('support')} className={link}>{t('footer.help')}</button></li>
          </ul>
        </div>
      </div>
      <div className="max-w-7xl mx-auto pt-16 mt-16 border-t border-slate-200 flex flex-col md:flex-row justify-between items-center gap-4 text-xs text-slate-500">
        <div>
        <LegalIdentity className="mb-1" />
        <p>© 2026 Morocco AI Tour. {t('footer.photosPrefix')} <a href="https://commons.wikimedia.org" target="_blank" rel="noopener noreferrer" className="underline hover:text-gold">Wikimedia Commons</a> {t('footer.photosSuffix')}</p>
        </div>
        <div className="flex flex-wrap justify-center gap-x-4">
          <a href="/credits" onClick={(e) => { e.preventDefault(); setActiveTab('credits'); window.scrollTo(0, 0); }} className="inline-flex items-center min-h-[44px] px-1 hover:text-gold transition-colors">{t('footer.credits')}</a>
          <a href={`mailto:${LEGAL.supportEmail}`} className="inline-flex items-center min-h-[44px] px-1 hover:text-gold transition-colors">{t('footer.contact')}</a>
          <a href={`mailto:${LEGAL.privacyEmail}`} className="inline-flex items-center min-h-[44px] px-1 hover:text-gold transition-colors">{t('footer.privacyRequests')}</a>
          <a href="/privacy" onClick={(e) => { e.preventDefault(); setActiveTab('privacy'); window.scrollTo(0, 0); }} className="inline-flex items-center min-h-[44px] px-1 hover:text-gold transition-colors">{t('footer.privacy')}</a>
          <a href="/terms" onClick={(e) => { e.preventDefault(); setActiveTab('terms'); window.scrollTo(0, 0); }} className="inline-flex items-center min-h-[44px] px-1 hover:text-gold transition-colors">{t('footer.terms')}</a>
          <button type="button" onClick={resetConsent} className="inline-flex items-center min-h-[44px] px-1 hover:text-gold transition-colors font-semibold">{t('footer.choices')}</button>
        </div>
      </div>

      {/* Helper Notification Box */}

      {/* DETAILED INTERACTIVE DRAWER/MODAL SYSTEM */}
      <AnimatePresence>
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
              className="relative w-full max-w-2xl bg-white rounded-[32px] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between p-6 border-b border-slate-100 bg-slate-50">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-gold/10 text-gold-deep rounded-xl">
                    {activeModal === 'about' && <Shield className="w-5 h-5" />}
                    {activeModal === 'host' && <Landmark className="w-5 h-5" />}
                    {activeModal === 'sustainability' && <TreePine className="w-5 h-5" />}
                    {activeModal === 'support' && <HelpCircle className="w-5 h-5" />}
                  </div>
                  <h3 className="text-xl font-serif font-black text-slate-900 capitalized">
                    {activeModal === 'about' && 'About Morocco AI Tour'}
                    {activeModal === 'host' && 'Host a Stall (Artisan Onboarding)'}
                    {activeModal === 'sustainability' && 'Climate & Zero-leakage Offsets'}
                    {activeModal === 'support' && 'Youssef: Live Guide chatbot'}
                  </h3>
                </div>
                <button 
                  onClick={() => setActiveModal(null)}
                  className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-all"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Modal Core Body Scrollable */}
              <div className="flex-1 p-8 overflow-y-auto max-h-[60vh] text-slate-600 space-y-6">
                
                {/* 1. ABOUT VISUAL OUTLINE */}
                {activeModal === 'about' && (
                  <div className="space-y-6">
                    <p className="text-lg leading-relaxed text-slate-800 font-medium">
                      Morocco AI Tour is an immersive tourist coordinator designed to promote the Kingdom's legacy while keeping capital completely in the host medina communities.
                    </p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="p-5 bg-gold/5 rounded-2x border border-gold/10">
                        <h4 className="font-bold text-slate-900 flex items-center gap-2 mb-2">
                          <Landmark className="w-4 h-4 text-gold" /> Traditional Artisans
                        </h4>
                        <p className="text-xs text-slate-600">Directly digitizing Marrakech & Fes cooperations, wool weavers, spice makers, and local guides without middleware.</p>
                      </div>
                      <div className="p-5 bg-emerald-50/50 rounded-2x border border-emerald-100">
                        <h4 className="font-bold text-emerald-800 flex items-center gap-2 mb-2">
                          <TreePine className="w-4 h-4 text-emerald-600" /> Zero leakage policy
                        </h4>
                        <p className="text-xs text-emerald-800/80">Every MAD paid on tour bazaar activities goes directly into artisan hands, fostering cultural conservation.</p>
                      </div>
                    </div>
                    <div className="border-t border-slate-100 pt-6">
                      <h4 className="font-bold text-slate-900 mb-3">Supporting Local Communities</h4>
                      <p className="text-sm leading-relaxed text-slate-500">
                        Our algorithm prioritizes community-led cooperatives, helping corporate travel networks optimize their environmental, social, and ESG goals.
                      </p>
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
                        <h4 className="text-xl font-bold text-emerald-800">Application received</h4>
                        <p className="text-sm text-emerald-700 max-w-md mx-auto">
                          Our team reviews every artisan before their stall goes live in the Bazaar. We will contact you at your account email.
                        </p>
                        <button 
                          onClick={() => setHostSuccess(false)}
                          className="px-6 py-2 bg-emerald-600 text-white font-bold rounded-xl text-xs hover:bg-emerald-700 transition"
                        >
                          Submit another application
                        </button>
                      </motion.div>
                    ) : (
                      <form onSubmit={handleHostSubmit} className="space-y-5">
                        <p className="text-sm">
                          Are you a local master weaver, spice merchant, ceramist, or leatherwork artisan in Morocco? Join our zero-fee platform immediately.
                        </p>
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Your Name</label>
                            <input 
                              type="text" 
                              required
                              placeholder="e.g. Malika Naciri"
                              value={artisanName}
                              onChange={e => setArtisanName(e.target.value)}
                              className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl text-sm focus:outline-none focus:border-gold"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-slate-400 tracking-wider mb-2">STALL / WORKSHOP NAME</label>
                            <input 
                              type="text" 
                              required
                              placeholder="e.g. Malika Ceramics of Fez"
                              value={stallName}
                              onChange={e => setStallName(e.target.value)}
                              className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl text-sm focus:outline-none focus:border-gold"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <label className="block text-xs font-bold text-slate-400 tracking-wider mb-2">PRIMARY CRAFT</label>
                            <select 
                              value={category}
                              onChange={e => setCategory(e.target.value)}
                              className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl text-sm focus:outline-none focus:border-gold"
                            >
                              <option>Ceramics</option>
                              <option>Carpets</option>
                              <option>Spices</option>
                              <option>Leather</option>
                              <option>Jewelry</option>
                              <option>Textiles</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-slate-400 tracking-wider mb-2">MEDINA CITY LOCATION</label>
                            <select 
                              value={city}
                              onChange={e => setCity(e.target.value)}
                              className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl text-sm focus:outline-none focus:border-gold"
                            >
                              <option>Marrakech</option>
                              <option>Fes</option>
                              <option>Chefchaouen</option>
                              <option>Essaouira</option>
                              <option>Ait Benhaddou</option>
                            </select>
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-slate-400 tracking-wider mb-2">Tell us about your Heritage & Craft</label>
                          <textarea 
                            required
                            placeholder="ancestral secrets passed from generation to generation..."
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
                          className="w-full bg-gold text-white py-3.5 rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-cedar transition disabled:opacity-50"
                        >
                          {isSubmittingHost ? (
                            <span>Submitting…</span>
                          ) : (
                            <span className="flex items-center gap-2">Submit application <Sparkles className="w-4 h-4" /></span>
                          )}
                        </button>
                      </form>
                    )}
                  </div>
                )}

                {/* 3. SUSTAINABILITY CALCULATOR */}
                {activeModal === 'sustainability' && (
                  <div className="space-y-6">
                    <p className="text-sm">
                      Morocco is a global pioneer in solar energy (Noor Solar Complex in Ouarzazate). Morocco AI Tour helps travelers neutralize transport footprint by buying genuine locally planted argan trees.
                    </p>
                    <div className="p-6 bg-slate-50 rounded-2xl border border-slate-100 space-y-4">
                      <h4 className="font-bold text-slate-900 text-sm">Interactive Carbon Footprint Estimator</h4>
                      <div className="space-y-2">
                        <label className="block text-xs font-bold text-slate-400">Total flight hours to Morocco</label>
                        <input 
                          type="number" 
                          min="1" 
                          max="24"
                          value={flightHours}
                          onChange={e => setFlightHours(e.target.value)}
                          className="px-4 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-gold"
                        />
                      </div>
                      <div className="grid grid-cols-3 gap-3 pt-2 text-center">
                        <div className="bg-white p-3 rounded-xl border border-slate-100">
                          <div className="text-[10px] text-slate-400 font-bold uppercase">Estimated CO2</div>
                          <div className="text-lg font-black text-slate-800">{offsetResult.co2} Tons</div>
                        </div>
                        <div className="bg-white p-3 rounded-xl border border-slate-100">
                          <div className="text-[10px] text-slate-400 font-bold uppercase">Trees Needed</div>
                          <div className="text-lg font-black text-emerald-600">{offsetResult.trees} Trees</div>
                        </div>
                        <div className="bg-white p-3 rounded-xl border border-slate-100">
                          <div className="text-[10px] text-slate-400 font-bold uppercase">Direct Support</div>
                          <div className="text-lg font-black text-gold">${offsetResult.cost} USD</div>
                        </div>
                      </div>
                      <p className="text-[10px] text-slate-400 italic">
                        Trees are directly planted and watered in cooperation with standard High Atlas Berber communities, supplying argan fruit oil yields back to native women's cooperatives.
                      </p>
                    </div>
                  </div>
                )}

              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    <FeedbackDialog open={feedbackOpen} onClose={() => setFeedbackOpen(false)} />
      </footer>
  );
};
