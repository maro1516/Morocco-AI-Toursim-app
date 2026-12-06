import { getCategoryLabel } from '../services/experienceTaxonomy';
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  X, Shield, Landmark, TreePine, HeartHandshake, PhoneCall, HelpCircle, 
  Instagram, Twitter, Facebook, Linkedin, ExternalLink, Send, Check, AlertCircle, Sparkles
} from 'lucide-react';
import { dataService } from '../services/dataService';
import { Stall, Product } from '../types';

interface FooterProps {
  setActiveTab: (tab: any) => void;
  setExploreTab: (tab: any) => void;
}

type ModalType = 'about' | 'host' | 'sustainability' | 'support' | 'privacy' | 'terms' | 'cookies' | null;

export const Footer: React.FC<FooterProps> = ({ setActiveTab, setExploreTab }) => {
  const [activeModal, setActiveModal] = useState<ModalType>(null);
  
  // Host Form State
  const [artisanName, setArtisanName] = useState('');
  const [stallName, setStallName] = useState('');
  const [category, setCategory] = useState('Ceramics');
  const [city, setCity] = useState('Marrakech');
  const [description, setDescription] = useState('');
  const [isSubmittingHost, setIsSubmittingHost] = useState(false);
  const [hostSuccess, setHostSuccess] = useState(false);

  // Carbon Calculator State (Sustainability)
  const [flightHours, setFlightHours] = useState('4');
  const [offsetResult, setOffsetResult] = useState({ co2: 1.2, trees: 6, cost: 18 });

  // Support State
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState<Array<{ sender: 'user' | 'ai'; text: string; time: string }>>([
    { sender: 'ai', text: 'Marhaban! This is Youssef, your AI Souk Guide. Ask me anything about artisan shopping, travel policies, or Medina directions.', time: 'Just now' }
  ]);

  // Cookie State
  const [cookiesConfig, setCookiesConfig] = useState({
    essential: true,
    analytical: true,
    marketing: false
  });
  const [cookieNotification, setCookieNotification] = useState('');

  // Auto-calculate carbon offsets on input change
  useEffect(() => {
    const hours = parseFloat(flightHours) || 0;
    const co2 = parseFloat((hours * 0.3).toFixed(2)); // ~0.3 metric tons CO2 per hour
    const trees = Math.ceil(co2 * 5); // 5 trees offsets roughly 1 ton long term or custom metrics
    const cost = Math.ceil(trees * 3); // $3 per tree planted
    setOffsetResult({ co2, trees, cost });
  }, [flightHours]);

  // Handle Cookie Settings Save
  const saveCookieSettings = () => {
    localStorage.setItem('cookie_settings', JSON.stringify(cookiesConfig));
    setCookieNotification('Preferences saved successfully!');
    setTimeout(() => {
      setCookieNotification('');
      setActiveModal(null);
    }, 1500);
  };

  // Chat Submission responses
  const handleSupportChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;

    const userMsg = chatInput;
    setChatMessages(prev => [...prev, { sender: 'user', text: userMsg, time: 'Just now' }]);
    setChatInput('');

    // Generate response based on keywords
    let aiResponse = "Of course! Our support desk has logged your ticket and a human representative will email you in 15 minutes. In the meantime, did you check out our AI-optimized Tour Architect page?";
    const textLower = userMsg.toLowerCase();
    
    if (textLower.includes('artisan') || textLower.includes('shop') || textLower.includes('bazaar')) {
      aiResponse = "To maintain zero-leakage local tourism, we do not charge artisans commission. When you buy from Malika's Zellige Tiles or Berber Weavers, 100% of profit goes back into Fes and Marrakech medinas.";
    } else if (textLower.includes('policy') || textLower.includes('vat') || textLower.includes('rules')) {
      aiResponse = "Yes, corporate travelers automatically comply with company-defined Travel Policies. Any tax-compliant Moroccan business receipts scanned via Smart Scan can request automatic 20% VAT Recovery through our dashboard.";
    } else if (textLower.includes('safe') || textLower.includes('scam') || textLower.includes('tips')) {
      aiResponse = "Moroccan Medinas are highly friendly! Use our AI Travel Assistant on the right corners for direct location maps, keep MAD notes handy for small change, and always confirm taxi meters are on before moving.";
    }

    setTimeout(() => {
      setChatMessages(prev => [...prev, { sender: 'ai', text: aiResponse, time: 'Just now' }]);
    }, 1000);
  };

  // Host Submission Writes directly to Firestore with real-time replication
  const handleHostSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!artisanName || !stallName || !description) return;

    setIsSubmittingHost(true);
    
    // Auto-generate some products to populate the bazaar
    const newStallId = `stall_${Date.now()}`;
    const generatedProducts = [
      {
        id: `prod_${Date.now()}_1`,
        name: `Original Handmade ${category}`,
        price: Math.floor(Math.random() * 120) + 40,
        image: `https://picsum.photos/seed/${category.toLowerCase()}/600/400`,
        category: category
      },
      {
        id: `prod_${Date.now()}_2`,
        name: `Premium Crafted ${category} Piece`,
        price: Math.floor(Math.random() * 250) + 120,
        image: `https://picsum.photos/seed/craft-${Date.now()}/600/400`,
        category: category
      }
    ];

    const newStall: Stall = {
      id: newStallId,
      name: stallName,
      owner: artisanName,
      description: description,
      image: `https://picsum.photos/seed/${newStallId}/600/400`,
      products: generatedProducts,
      rating: 5.0
    };

    try {
      // 1. Write the new stall object directly into firestore
      await dataService.saveStall(newStall);
      
      // 2. Add an audit log of this artisan onboarding action for transparency
      await dataService.saveAuditLog({
        id: `log_onboard_${Date.now()}`,
        action: 'Artisan Onboarding',
        details: `Self-registered traditional artisan ${artisanName} (${stallName}) from medina: ${city}`,
        userId: 'artisan_platform_onboarder',
        status: 'success',
        timestamp: new Date().toISOString()
      });

      setHostSuccess(true);
      // Reset Form fields
      setArtisanName('');
      setStallName('');
      setDescription('');
    } catch (err) {
      console.error("Artisan self-host submission failed:", err);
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
            Empowering local artisans and explorers through smart, AI-driven tourism experiences in the heart of North Africa.
          </p>
          <div className="flex gap-4">
            <button 
              onClick={() => showNotificationBanner("Official Instagram Link", "Find Morocco AI Tour on standard social channels at @MoroccoAITour.")}
              className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center hover:bg-gold hover:text-white transition-all cursor-pointer text-slate-600 hover:scale-110"
            >
              <Instagram className="w-5 h-5" />
            </button>
            <button 
              onClick={() => showNotificationBanner("Official Twitter/X Link", "Follow us on Twitter @Morocco_AI_Tour.")}
              className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center hover:bg-gold hover:text-white transition-all cursor-pointer text-slate-600 hover:scale-110"
            >
              <Twitter className="w-5 h-5" />
            </button>
            <button 
              onClick={() => showNotificationBanner("Official Facebook Link", "Check out Morocco AI Tour Facebook page for seasonal stories.")}
              className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center hover:bg-gold hover:text-white transition-all cursor-pointer text-slate-600 hover:scale-110"
            >
              <Facebook className="w-5 h-5" />
            </button>
            <button 
              onClick={() => showNotificationBanner("Official LinkedIn Network", "Connect with our tech group on LinkedIn.")}
              className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center hover:bg-gold hover:text-white transition-all cursor-pointer text-slate-600 hover:scale-110"
            >
              <Linkedin className="w-5 h-5" />
            </button>
          </div>
        </div>
        <div>
          <h4 className="font-bold mb-6 text-slate-900 border-l-2 border-gold pl-3">Explore</h4>
          <ul className="space-y-4 text-slate-500 text-sm">
            <li onClick={() => { setActiveTab('home'); setExploreTab('cities'); }} className="hover:text-gold cursor-pointer transition-colors flex items-center gap-2">City Guides <ExternalLink className="w-3 h-3 text-slate-300" /></li>
            <li onClick={() => { setActiveTab('home'); setExploreTab('riads'); }} className="hover:text-gold cursor-pointer transition-colors flex items-center gap-2">{getCategoryLabel('riads')} <ExternalLink className="w-3 h-3 text-slate-300" /></li>
            <li onClick={() => { setActiveTab('home'); setExploreTab('treks'); }} className="hover:text-gold cursor-pointer transition-colors flex items-center gap-2">{getCategoryLabel('treks')} <ExternalLink className="w-3 h-3 text-slate-300" /></li>
            <li onClick={() => { setActiveTab('home'); setExploreTab('events'); }} className="hover:text-gold cursor-pointer transition-colors flex items-center gap-2">{getCategoryLabel('events')} <ExternalLink className="w-3 h-3 text-slate-300" /></li>
            <li onClick={() => { setActiveTab('home'); setExploreTab('food'); }} className="hover:text-gold cursor-pointer transition-colors flex items-center gap-2">{getCategoryLabel('food')} <ExternalLink className="w-3 h-3 text-slate-300" /></li>
          </ul>
        </div>
        <div>
          <h4 className="font-bold mb-6 text-slate-900 border-l-2 border-gold pl-3">Platform Group</h4>
          <ul className="space-y-4 text-slate-500 text-sm">
            <li onClick={() => { setActiveModal('about'); }} className="hover:text-gold cursor-pointer transition-colors">About Our Vision</li>
            <li onClick={() => { setActiveModal('host'); setHostSuccess(false); }} className="hover:text-gold cursor-pointer transition-colors font-bold text-cedar hover:underline">Host a Stall (Artisan Register)</li>
            <li onClick={() => { setActiveModal('sustainability'); }} className="hover:text-gold cursor-pointer transition-colors">Sustainability & Offsets</li>
            <li onClick={() => { setActiveModal('support'); }} className="hover:text-gold cursor-pointer transition-colors">Help & Live Guide Chat</li>
          </ul>
        </div>
      </div>
      <div className="max-w-7xl mx-auto pt-16 mt-16 border-t border-slate-200 flex flex-col md:flex-row justify-between items-center gap-4 text-xs text-slate-400">
        <p>© 2026 Morocco AI Tour Platform. Supporting local Medina economies natively.</p>
        <div className="flex gap-6">
          <button onClick={() => setActiveModal('privacy')} className="hover:text-gold transition-colors">Privacy Policy</button>
          <button onClick={() => setActiveModal('terms')} className="hover:text-gold transition-colors">Terms of Service</button>
          <button onClick={() => setActiveModal('cookies')} className="hover:text-gold transition-colors font-semibold">Cookie Prefs</button>
        </div>
      </div>

      {/* Helper Notification Box */}
      {cookieNotification && (
        <div className="fixed bottom-6 right-6 z-[120] bg-slate-900 text-white px-6 py-4 rounded-2xl shadow-2xl flex items-center gap-3 border border-slate-800">
          <Check className="w-4 h-4 text-emerald-400" />
          <span className="text-sm font-semibold">{cookieNotification}</span>
        </div>
      )}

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
                  <div className="p-2 bg-gold/10 text-gold rounded-xl">
                    {activeModal === 'about' && <Shield className="w-5 h-5" />}
                    {activeModal === 'host' && <Landmark className="w-5 h-5" />}
                    {activeModal === 'sustainability' && <TreePine className="w-5 h-5" />}
                    {activeModal === 'support' && <HelpCircle className="w-5 h-5" />}
                    {activeModal === 'privacy' && <Shield className="w-5 h-5" />}
                    {activeModal === 'terms' && <HeartHandshake className="w-5 h-5" />}
                    {activeModal === 'cookies' && <Shield className="w-5 h-5" />}
                  </div>
                  <h3 className="text-xl font-serif font-black text-slate-900 capitalized">
                    {activeModal === 'about' && 'About Morocco AI Tour'}
                    {activeModal === 'host' && 'Host a Stall (Artisan Onboarding)'}
                    {activeModal === 'sustainability' && 'Climate & Zero-leakage Offsets'}
                    {activeModal === 'support' && 'Youssef: Live Guide chatbot'}
                    {activeModal === 'privacy' && 'Privacy Policy'}
                    {activeModal === 'terms' && 'Terms of Ethical Engagement'}
                    {activeModal === 'cookies' && 'Cookie Security & Analytics Control'}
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

                {/* 2. ARTISAN HOST FORM WITH FIREBASE WRITE GIVING ACTIVE FEEDBACK */}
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
                        <h4 className="text-xl font-bold text-emerald-800">Application Registered Real-Time!</h4>
                        <p className="text-sm text-emerald-700 max-w-md mx-auto">
                          We have successfully stored your new artisan profile directly into standard Firebase Firestore tables under <strong>stalls/</strong> collection and generated an Immutable Audit Ledger transaction record. Your market stall will now replicate live in the Marketplace!
                        </p>
                        <button 
                          onClick={() => setHostSuccess(false)}
                          className="px-6 py-2 bg-emerald-600 text-white font-bold rounded-xl text-xs hover:bg-emerald-700 transition"
                        >
                          Register another stall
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

                        <button 
                          type="submit"
                          disabled={isSubmittingHost}
                          className="w-full bg-gold text-white py-3.5 rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-cedar transition disabled:opacity-50"
                        >
                          {isSubmittingHost ? (
                            <span>Submitting application live...</span>
                          ) : (
                            <span className="flex items-center gap-2">Submit & Launch Stall Live <Sparkles className="w-4 h-4" /></span>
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

                {/* 4. SUPPORT INTERACTIVE LIVE GUIDE CHAT */}
                {activeModal === 'support' && (
                  <div className="space-y-4">
                    <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 text-xs text-slate-500 flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 text-gold shrink-0" />
                      <span>Type asking keywords: <strong>safe</strong>, <strong>artisan</strong>, <strong>policy</strong>, or custom queries.</span>
                    </div>

                    <div className="border border-slate-100 rounded-2xl p-4 h-64 overflow-y-auto space-y-3 bg-slate-50/50 flex flex-col justify-end">
                      {chatMessages.map((msg, i) => (
                        <div 
                          key={i} 
                          className={`p-3 rounded-2xl text-xs max-w-[85%] ${
                            msg.sender === 'ai' 
                              ? 'bg-slate-200 text-slate-800 self-start' 
                              : 'bg-gold text-white self-end'
                          }`}
                        >
                          {msg.text}
                        </div>
                      ))}
                    </div>

                    <form onSubmit={handleSupportChat} className="flex gap-2">
                      <input 
                        type="text" 
                        placeholder="Type standard inquiry..."
                        value={chatInput}
                        onChange={e => setChatInput(e.target.value)}
                        className="flex-1 px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl text-sm focus:outline-none focus:border-gold"
                      />
                      <button type="submit" className="p-3 bg-slate-900 text-white rounded-xl hover:bg-gold transition-colors">
                        <Send className="w-4 h-4" />
                      </button>
                    </form>
                  </div>
                )}

                {/* 5. PRIVACY POLICY */}
                {activeModal === 'privacy' && (
                  <div className="space-y-4 text-xs leading-relaxed text-slate-500">
                    <h4 className="font-bold text-slate-900 text-sm mb-2">1. Identity & Credentials Guarantee</h4>
                    <p>
                      Morocco AI Tour platforms ensure absolute zero-trust credential encryption. All sensitive corporate API paths, wallet cards, user credentials remain hidden behind secure backend/server micro-structures mapping directly back to us-west1 Firebase projects.
                    </p>
                    <h4 className="font-bold text-slate-900 text-sm mb-2">2. Geolocation Privacy</h4>
                    <p>
                      We only request map frame permission when showing nearby bazaar locations, riads, or artisan directions. Zero permanent track record logging exists outside the authoritative client cookies you consent to.
                    </p>
                    <h4 className="font-bold text-slate-900 text-sm mb-2">3. Zero Data Selling</h4>
                    <p>
                      We do not trade traveler profiling metrics or artisan business transaction reports to aggregators. Cultural heritage is priceless, so stay assured we conform to GDPR framework structures natively.
                    </p>
                  </div>
                )}

                {/* 6. TERMS OF CONDUCT */}
                {activeModal === 'terms' && (
                  <div className="space-y-4 text-xs leading-relaxed text-slate-500">
                    <h4 className="font-bold text-slate-900 text-sm mb-2">Platform Code of Respect & Conduct</h4>
                    <p>
                      Our primary platform objective is ensuring ancestral craftsmen and local guides are paid ethically and securely with immediate checkout mechanisms. By exploring stalls or booking flights through Morocco AI Tour:
                    </p>
                    <ul className="list-disc pl-5 space-y-2">
                      <li>You agree to behave respectfully in all Medina spaces and abide by conservative local clothing guidelines.</li>
                      <li>Taking direct photos of masters inside medinas or workshops requires verbal consent.</li>
                      <li>You will respect the designated company policies regarding compliance and VAT declarations of corporate travels.</li>
                    </ul>
                  </div>
                )}

                {/* 7. COOKIE PREFERENCES METRICS WITH SAVES */}
                {activeModal === 'cookies' && (
                  <div className="space-y-6">
                    <p className="text-sm">
                      Configure your preference cookies. To fulfill transparent security directives, essential tracking is active at all times, whilst performance options can be toggle-tuned.
                    </p>
                    <div className="space-y-4">
                      <div className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100">
                        <div>
                          <h4 className="font-bold text-slate-900 text-sm">Essential Database Cookies</h4>
                          <p className="text-[10px] text-slate-400">Strictly mandatory to sign in, use wallets, and preserve active itinerary states.</p>
                        </div>
                        <div className="text-xs uppercase font-extrabold text-emerald-600">Active Always</div>
                      </div>

                      <div className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100">
                        <div>
                          <h4 className="font-bold text-slate-900 text-sm">A/B Testing & Analytical Logs</h4>
                          <p className="text-[10px] text-slate-400">Optimizes smart recommendations and layout renderings on low-bandwidth networks.</p>
                        </div>
                        <input 
                          type="checkbox" 
                          checked={cookiesConfig.analytical}
                          onChange={e => setCookiesConfig(prev => ({ ...prev, analytical: e.target.checked }))}
                          className="w-5 h-5 accent-gold border-slate-300 rounded focus:ring-gold"
                        />
                      </div>

                      <div className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100">
                        <div>
                          <h4 className="font-bold text-slate-900 text-sm">Personalized Marketing Campaigns</h4>
                          <p className="text-[10px] text-slate-400">Allows sharing custom travel plans or artisan news directly with social feeds.</p>
                        </div>
                        <input 
                          type="checkbox" 
                          checked={cookiesConfig.marketing}
                          onChange={e => setCookiesConfig(prev => ({ ...prev, marketing: e.target.checked }))}
                          className="w-5 h-5 accent-gold border-slate-300 rounded focus:ring-gold"
                        />
                      </div>
                    </div>

                    <button 
                      onClick={saveCookieSettings}
                      className="w-full py-3 bg-slate-900 text-white font-bold rounded-xl text-sm hover:bg-gold transition"
                    >
                      Save Preferences & Apply Settings
                    </button>
                  </div>
                )}

              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </footer>
  );
};

// Helper notification display alert helper function
function showNotificationBanner(title: string, message: string) {
  const customMessage = `${title}: ${message}`;
  // Use a custom transient div on top layer to ensure flawless iframe-safe communication
  const container = document.createElement('div');
  container.className = "fixed bottom-6 left-6 z-[101] bg-slate-900 text-white p-5 rounded-3xl border border-slate-800 shadow-2xl max-w-sm transition-all flex flex-col gap-1";
  container.innerHTML = `
    <div className="flex justify-between items-center text-xs font-black uppercase text-gold tracking-widest">
      <span>${title}</span>
    </div>
    <p className="text-xs text-slate-300 mt-1">${message}</p>
  `;
  document.body.appendChild(container);
  setTimeout(() => {
    container.style.opacity = '0';
    setTimeout(() => container.remove(), 400);
  }, 4000);
}
