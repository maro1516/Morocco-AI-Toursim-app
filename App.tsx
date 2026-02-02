
import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { POPULAR_CITIES } from './constants';
import { CityCard } from './components/CityCard';
import { ItineraryGenerator } from './components/ItineraryGenerator';
import { ChatWidget } from './components/ChatWidget';
import { HeroCarousel } from './components/HeroCarousel';
import { BazaarSection } from './components/BazaarSection';
import { Dashboard } from './components/Dashboard';
import { BookingModal } from './components/BookingModal';
import { Map, ShoppingBag, PieChart, Plane, Compass } from 'lucide-react';

type Tab = 'home' | 'planner' | 'bazaar' | 'dashboard';

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<Tab>('home');
  const [selectedBookingItem, setSelectedBookingItem] = useState<any>(null);

  const navItems = [
    { id: 'home', label: 'Explore', icon: Compass },
    { id: 'planner', label: 'Trip Planner', icon: Plane },
    { id: 'bazaar', label: 'Grand Bazaar', icon: ShoppingBag },
    { id: 'dashboard', label: 'Dashboard', icon: PieChart },
  ];

  const renderContent = () => {
    switch (activeTab) {
      case 'home':
        return (
          <div key="home-content">
            <HeroCarousel />
            
            <section className="max-w-7xl mx-auto px-6 py-24">
              <div className="flex justify-between items-end mb-12">
                <div>
                  <h2 className="text-4xl font-bold font-serif text-slate-900 mb-2">Iconic Destinations</h2>
                  <p className="text-slate-600">The most beloved cities in the kingdom.</p>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                {POPULAR_CITIES.map((city) => (
                  <CityCard key={city.id} city={city} onClick={() => {}} />
                ))}
              </div>
            </section>

            <section className="bg-slate-900 py-24 px-6 overflow-hidden relative">
              <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
                <div>
                  <h2 className="text-4xl md:text-6xl font-bold font-serif text-white mb-6">Traditional Luxury</h2>
                  <p className="text-slate-400 text-xl leading-relaxed mb-8 font-light">
                    Experience the legendary Moroccan hospitality in a Riad – traditional houses converted into boutique guesthouses.
                  </p>
                  <div className="grid grid-cols-2 gap-4">
                    {['Intricate Architecture', 'Mint Tea Ceremonies', 'Andalusian Gardens', 'Secret Rooftops'].map(f => (
                      <div key={f} className="flex items-center gap-3 text-white/80 p-4 bg-white/5 rounded-2xl">
                        <div className="w-6 h-6 rounded-full bg-green-700 flex items-center justify-center text-[10px]">✓</div>
                        {f}
                      </div>
                    ))}
                  </div>
                </div>
                <div className="relative">
                  <img src="https://images.unsplash.com/photo-1510252118317-06399121a7df?auto=format&fit=crop&q=80&w=1000" className="rounded-[40px] shadow-2xl h-[500px] w-full object-cover" alt="Riad" />
                  <motion.div 
                    animate={{ y: [0, -10, 0] }}
                    transition={{ repeat: Infinity, duration: 4 }}
                    className="absolute -bottom-10 -left-10 glass-effect p-8 rounded-3xl shadow-2xl max-w-[280px]"
                  >
                    <div className="text-4xl mb-4">🍲</div>
                    <div className="font-bold text-2xl text-slate-900">Taste the Souks</div>
                    <p className="text-slate-600 mt-2">AI curated food tours across Marrakech and Fez.</p>
                    <button className="mt-6 text-red-600 font-bold hover:underline">Explore Menus →</button>
                  </motion.div>
                </div>
              </div>
            </section>
          </div>
        );
      case 'planner':
        return <ItineraryGenerator key="planner-content" />;
      case 'bazaar':
        return <BazaarSection key="bazaar-content" onBook={setSelectedBookingItem} />;
      case 'dashboard':
        return <Dashboard key="dashboard-content" />;
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-[#faf9f6]">
      <AnimatePresence>
        {selectedBookingItem && (
          <BookingModal 
            key="booking-modal"
            item={selectedBookingItem} 
            onClose={() => setSelectedBookingItem(null)} 
          />
        )}
      </AnimatePresence>

      <nav className="fixed top-0 w-full z-40 glass-effect border-b border-slate-200/50">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-2 cursor-pointer" onClick={() => setActiveTab('home')}>
            <div className="w-10 h-10 gradient-morocco rounded-xl flex items-center justify-center text-white text-2xl shadow-lg">
              🇲🇦
            </div>
            <span className="text-xl font-bold font-serif text-slate-900 tracking-tight">MoroccoJourney</span>
          </div>
          <div className="hidden md:flex gap-2">
            {navItems.map((item) => (
              <button 
                key={item.id}
                onClick={() => setActiveTab(item.id as Tab)}
                className={`px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 transition-all ${
                  activeTab === item.id 
                    ? 'bg-red-600 text-white shadow-lg' 
                    : 'text-slate-500 hover:text-red-600 hover:bg-slate-50'
                }`}
              >
                <item.icon className="w-4 h-4" />
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </nav>

      <main className="pt-20">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.3 }}
          >
            {renderContent()}
          </motion.div>
        </AnimatePresence>
      </main>

      <footer className="bg-slate-50 border-t border-slate-200 py-16 px-6 mt-20">
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-12">
          <div className="col-span-1 md:col-span-2">
            <div className="flex items-center gap-2 mb-6">
              <div className="w-8 h-8 gradient-morocco rounded-lg flex items-center justify-center text-white text-xl">🇲🇦</div>
              <span className="text-2xl font-bold font-serif text-slate-900">MoroccoJourney</span>
            </div>
            <p className="text-slate-500 max-w-sm mb-8">
              Empowering local artisans and explorers through smart, AI-driven tourism experiences in the heart of North Africa.
            </p>
            <div className="flex gap-4">
              <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center hover:bg-red-600 hover:text-white transition-colors cursor-pointer text-xs font-bold">IG</div>
              <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center hover:bg-red-600 hover:text-white transition-colors cursor-pointer text-xs font-bold">TW</div>
              <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center hover:bg-red-600 hover:text-white transition-colors cursor-pointer text-xs font-bold">FB</div>
            </div>
          </div>
          <div>
            <h4 className="font-bold mb-6">Explore</h4>
            <ul className="space-y-4 text-slate-500 text-sm">
              <li className="hover:text-red-600 cursor-pointer">City Guides</li>
              <li className="hover:text-red-600 cursor-pointer">Riad Collection</li>
              <li className="hover:text-red-600 cursor-pointer">Sahara Treks</li>
              <li className="hover:text-red-600 cursor-pointer">Cultural Events</li>
            </ul>
          </div>
          <div>
            <h4 className="font-bold mb-6">Company</h4>
            <ul className="space-y-4 text-slate-500 text-sm">
              <li className="hover:text-red-600 cursor-pointer">About Us</li>
              <li className="hover:text-red-600 cursor-pointer">Host a Stall</li>
              <li className="hover:text-red-600 cursor-pointer">Sustainability</li>
              <li className="hover:text-red-600 cursor-pointer">Support</li>
            </ul>
          </div>
        </div>
        <div className="max-w-7xl mx-auto pt-16 mt-16 border-t border-slate-200 flex flex-col md:flex-row justify-between items-center gap-4 text-xs text-slate-400">
          <p>© 2024 MoroccoJourney AI. All rights reserved.</p>
          <div className="flex gap-6">
            <span>Privacy Policy</span>
            <span>Terms of Service</span>
            <span>Cookie Settings</span>
          </div>
        </div>
      </footer>

      <ChatWidget />
    </div>
  );
};

export default App;
