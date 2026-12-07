import { EXPERIENCE_CATEGORIES, parseExploreParams } from './services/experienceTaxonomy';
import { TripContextBanner } from './components/TripContextBanner';

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { POPULAR_CITIES } from './constants';
import { CityCard } from './components/CityCard';
import { ItineraryGenerator } from './components/ItineraryGenerator';
import { TravelAssistant } from './components/TravelAssistant';
import { HeroCarousel } from './components/HeroCarousel';
import { Dashboard } from './components/Dashboard';
import { BookingModal } from './components/BookingModal';
import { AuthModal } from './components/AuthModal';
import { Destinations } from './components/Destinations';
import { ReservationBasket } from './components/ReservationBasket';
import { BookingRequestDrawer } from './components/BookingRequestDrawer';
import { MyBookingsDrawer } from './components/MyBookingsDrawer';
import { HostReviewPage } from './components/HostReviewPage';
import { readBookingRequests } from './services/bookingRequest';
import { openMyBookings, BOOKING_REQUESTS_CHANGED_EVENT } from './services/myBookings';
import { TripDraftDrawer, TripDraftMobileBar } from './components/TripDraftDrawer';
import { useTripDraft } from './hooks/useTripDraft';
import { useRoadmap } from './hooks/useRoadmap';
import { useReservations } from './hooks/useReservations';
import { useAuth } from './hooks/useAuth';
import { imageService } from './services/imageService';
import { 
  ArrowRight, Star, Sparkles, Compass, CalendarDays, Plane, MapIcon, Wallet, ShoppingBag, PieChart, ShieldAlert, ClipboardCheck, Leaf, Briefcase, Calculator, CreditCard, Users, Wind, FileText,
  Wifi, WifiOff, Database, MapPin
} from 'lucide-react';
import { SmartImage } from './components/SmartImage';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { useNotifications } from './components/NotificationProvider';

type Tab = 'home' | 'roadmap' | 'planner' | 'bazaar' | 'dashboard' | 'admin' | 'audit' | 'builder' | 'spend' | 'eco' | 'events' | 'vat' | 'cards' | 'team' | 'carbon' | 'policy' | 'wallet' | 'flight';
type ExploreTab = 'overview' | 'cities' | 'riads' | 'treks' | 'events' | 'food';

import { AdminDashboard } from './components/AdminDashboard';
import { AuditManagement } from './components/AuditManagement';
import { BrowseStalls } from './components/BrowseStalls';
import { TourBuilder } from './components/TourBuilder';
import { SpendManagement } from './components/SpendManagement';
import { EcoTour } from './components/EcoTour';
import { CorporateEventHub } from './components/CorporateEventHub';
import { VatRecovery } from './components/VatRecovery';
import { VirtualCards } from './components/VirtualCards';
import { TeamOnboarding } from './components/TeamOnboarding';
import { CarbonTracker } from './components/CarbonTracker';
import { PolicyBuilder } from './components/PolicyBuilder';
import { MultiCurrencyWallet } from './components/MultiCurrencyWallet';
import { FlightStatus } from './components/FlightStatus';
import { RoadmapVisual } from './components/organisms/RoadmapVisual';
import { RiadCollection } from './components/organisms/RiadCollection';
import { SaharaTreks } from './components/organisms/SaharaTreks';
import { CulturalEvents } from './components/organisms/CulturalEvents';
import { FoodExperiences } from './components/organisms/FoodExperiences';

const App: React.FC = () => {
  const { addNotification } = useNotifications();
  const [activeTab, setActiveTab] = useState<Tab>('home');
  const [exploreTab, setExploreTab] = useState<ExploreTab>(() => (typeof window !== 'undefined' ? parseExploreParams(window.location.search).category : undefined) ?? 'overview');
  const [selectedBookingItem, setSelectedBookingItem] = useState<any>(null);
  const [isNavbarVisible, setIsNavbarVisible] = useState(true);

  useEffect(() => {
    // Navbar auto-collapse removed as per user request
    setIsNavbarVisible(true);
  }, []);

  const showNotification = (message: string, type: any = 'success') => {
    addNotification(message, type);
  };
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isBasketOpen, setIsBasketOpen] = useState(false);
  const [isTripDraftOpen, setIsTripDraftOpen] = useState(false);
  const tripDraft = useTripDraft();
  const [myBookingsCount, setMyBookingsCount] = useState(() => readBookingRequests().length);
  useEffect(() => {
    const refresh = () => setMyBookingsCount(readBookingRequests().length);
    window.addEventListener(BOOKING_REQUESTS_CHANGED_EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => { window.removeEventListener(BOOKING_REQUESTS_CHANGED_EVENT, refresh); window.removeEventListener('storage', refresh); };
  }, []);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  
  const { currentUser, activeRole, setActiveRole, logout } = useAuth();
  const { roadmap, setRoadmap, addToRoadmap, removeFromRoadmap } = useRoadmap();
  const { reservations, addToReservations, removeFromReservations, clearReservations } = useReservations();

  const [isSaharaSimulated, setIsSaharaSimulated] = useState(() => localStorage.getItem('sahara_offline_sim') === 'true');
  const [isBrowsingOnline, setIsBrowsingOnline] = useState(navigator.onLine);
  const [isSaharaPanelOpen, setIsSaharaPanelOpen] = useState(false);

  useEffect(() => {
    const handleOnline = () => setIsBrowsingOnline(true);
    const handleOffline = () => setIsBrowsingOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const handleToggleSaharaSim = () => {
    const newVal = !isSaharaSimulated;
    localStorage.setItem('sahara_offline_sim', String(newVal));
    setIsSaharaSimulated(newVal);
    
    showNotification(
      newVal 
        ? "🏜️ Sahara Off-Grid simulation activated! Custom Service Worker is intercepting and serving routes."
        : "🟢 Reconnected to the internet. Live Gemini APIs synchronization restored.",
      newVal ? "info" : "success"
    );
  };

  useEffect(() => {
    imageService.initialize();
  }, []);

  const handleLogout = async () => {
    await logout();
    setIsUserMenuOpen(false);
    setActiveTab('home');
  };

  const navItems = [
    { id: 'home', label: 'Explore', icon: Compass },
    { id: 'roadmap', label: 'Roadmap', icon: CalendarDays },
    { id: 'planner', label: 'Trip Planner', icon: Plane },
    { id: 'builder', label: 'Tour Architect', icon: MapIcon },
    { id: 'spend', label: 'Spend', icon: Wallet },
    { id: 'eco', label: 'Eco-Tour', icon: Leaf },
    { id: 'events', label: 'Corp Events', icon: Briefcase },
    { id: 'vat', label: 'VAT Recovery', icon: Calculator },
    { id: 'cards', label: 'Virtual Cards', icon: CreditCard },
    { id: 'team', label: 'Team', icon: Users },
    { id: 'carbon', label: 'Carbon Offset', icon: Wind },
    { id: 'policy', label: 'Policy Builder', icon: FileText },
    { id: 'wallet', label: 'Wallet', icon: Wallet },
    { id: 'flight', label: 'Flight Status', icon: Plane },
    { id: 'bazaar', label: 'Grand Bazaar', icon: ShoppingBag },
    { id: 'dashboard', label: 'Dashboard', icon: PieChart },
    ...(activeRole && ['admin', 'artisan', 'hotel_manager', 'trip_planner', 'agency_manager', 'travel_manager'].includes(activeRole) ? [
      { id: 'admin', label: activeRole === 'admin' ? 'Admin' : 'Management', icon: ShieldAlert },
      ...(activeRole === 'admin' ? [{ id: 'audit', label: 'Audit', icon: ClipboardCheck }] : [])
    ] : [])
  ];

  const renderContent = () => {
    switch (activeTab) {
      case 'home':
        return (
          <div key="home-content">
            <HeroCarousel setActiveTab={setActiveTab} />
            
            {/* Sub-navigation for Explore section */}
            <div className={`bg-white border-b border-slate-100 sticky ${isNavbarVisible ? 'top-20' : 'top-0'} z-30 overflow-hidden transition-all duration-300`}>
              <div className="max-w-7xl mx-auto px-4 md:px-6 flex gap-4 md:gap-8 overflow-x-auto no-scrollbar py-1">
                {[
                  { id: 'overview', label: 'Overview' },
                  { id: 'cities', label: 'City Guides' },
                  ...EXPERIENCE_CATEGORIES.map(c => ({ id: c.id, label: c.label.en })),
                ].map(tab => (
                  <button 
                    key={tab.id}
                    onClick={() => setExploreTab(tab.id as ExploreTab)}
                    className={`py-3 md:py-4 text-xs md:text-sm font-bold whitespace-nowrap border-b-2 transition-all ${
                      exploreTab === tab.id 
                        ? 'border-gold text-gold' 
                        : 'border-transparent text-slate-500 hover:text-cedar'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {exploreTab === 'overview' && (
              <>
                <section className="max-w-7xl mx-auto px-4 md:px-6 py-12 md:py-24">
                  <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-8 md:mb-12 gap-4">
                    <div>
                      <h2 className="text-3xl md:text-4xl font-bold font-serif text-slate-900 mb-2">Iconic Destinations</h2>
                      <p className="text-slate-600 text-sm md:text-base">The most beloved cities in the kingdom.</p>
                    </div>
                    <button 
                      onClick={() => setExploreTab('cities')}
                      className="text-gold font-bold hover:underline flex items-center gap-2 text-sm md:text-base"
                    >
                      View All Cities <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8">
                    {POPULAR_CITIES.slice(0, 3).map((city) => (
                      <CityCard 
                        key={city.id} 
                        city={city} 
                        onShowNotification={showNotification}
                        onClick={() => {
                          setExploreTab('cities');
                        }} />
                    ))}
                  </div>
                </section>

                {/* AI Recommendations Section */}
                <section className="max-w-7xl mx-auto px-4 md:px-6 py-12 md:py-24">
                  <div className="flex flex-col md:flex-row items-start md:items-center justify-between mb-8 md:mb-12 gap-4">
                    <div>
                      <div className="flex items-center gap-2 text-gold font-bold text-[10px] md:text-sm uppercase tracking-widest mb-2">
                        <Sparkles className="w-4 h-4" />
                        AI Personalized
                      </div>
                      <h2 className="text-3xl md:text-4xl font-serif font-bold text-slate-900">Recommended for You</h2>
                    </div>
                    <button 
                      onClick={() => setActiveTab('dashboard')}
                      className="text-xs md:text-sm font-bold text-slate-400 hover:text-gold transition-colors flex items-center gap-2"
                    >
                      View All Insights <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8">
                    {[
                      { title: 'Hidden Gems of Chefchaouen', category: 'Photography', rating: 4.9, image: 'https://picsum.photos/seed/blue/800/600' },
                      { title: 'Private Atlas Cooking Class', category: 'Gastronomy', rating: 5.0, image: 'https://picsum.photos/seed/food/800/600' },
                      { title: 'Sunset Camel Trek', category: 'Adventure', rating: 4.8, image: 'https://picsum.photos/seed/desert/800/600' },
                    ].map((rec, i) => (
                      <motion.div 
                        key={i}
                        whileHover={{ y: -10 }}
                        className="group cursor-pointer"
                      >
                        <div className="relative h-80 rounded-[40px] overflow-hidden mb-6 shadow-lg">
                          <SmartImage src={rec.image} alt={rec.title} className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110" />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent pointer-events-none" />
                          <div className="absolute top-6 left-6 px-4 py-2 bg-white/20 backdrop-blur-md rounded-2xl text-white text-[10px] font-bold uppercase tracking-widest">
                            {rec.category}
                          </div>
                        </div>
                        <div className="flex justify-between items-start">
                          <div>
                            <h4 className="text-xl font-bold text-slate-900 mb-1">{rec.title}</h4>
                            <div className="flex items-center gap-1 text-gold">
                              <Star className="w-3 h-3 fill-gold" />
                              <span className="text-xs font-bold">{rec.rating}</span>
                            </div>
                          </div>
                          <div className="w-10 h-10 rounded-full border border-slate-100 flex items-center justify-center text-slate-400 group-hover:bg-gold group-hover:text-white group-hover:border-gold transition-all">
                            <ArrowRight className="w-5 h-5" />
                          </div>
                        </div>
                      </motion.div>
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
                      <button 
                        onClick={() => setExploreTab('riads')}
                        className="mt-10 px-8 py-4 bg-gold text-white rounded-full font-bold hover:bg-cedar transition-all"
                      >
                        Browse Riads
                      </button>
                    </div>
                    <div className="relative">
                      <SmartImage src="https://images.unsplash.com/photo-1510252118317-06399121a7df?auto=format&fit=crop&q=80&w=1000" className="rounded-[40px] shadow-2xl h-[500px] w-full object-cover" alt="Riad" />
                      <motion.div 
                        animate={{ y: [0, -10, 0] }}
                        transition={{ repeat: Infinity, duration: 4 }}
                        className="absolute -bottom-10 -left-10 glass-effect p-8 rounded-3xl shadow-2xl max-w-[280px]"
                      >
                        <div className="text-4xl mb-4">🍲</div>
                        <div className="font-bold text-2xl text-slate-900">Taste the Souks</div>
                        <p className="text-slate-600 mt-2">AI curated food tours across Marrakech and Fez.</p>
                        <button 
                          onClick={() => setExploreTab('food')}
                          className="mt-6 text-red-600 font-bold hover:underline"
                        >
                          Explore Menus →
                        </button>
                      </motion.div>
                    </div>
                  </div>
                </section>
              </>
            )}

            {exploreTab === 'cities' && (
              <Destinations 
                roadmap={roadmap} 
                onAddToRoadmap={addToRoadmap} 
                onRemoveFromRoadmap={removeFromRoadmap} 
                onAddToReservations={addToReservations}
                activeRole={activeRole || 'user'}
                onShowNotification={showNotification}
              />
            )}
            {exploreTab === 'riads' && <TripContextBanner />}
            {exploreTab === 'riads' && <RiadCollection />}
            {exploreTab === 'treks' && <SaharaTreks />}
            {exploreTab === 'events' && <CulturalEvents />}
            {exploreTab === 'food' && <FoodExperiences />}
          </div>
        );
      case 'planner':
        return <ItineraryGenerator key="planner-content" roadmap={roadmap} onNavigateToSpend={() => setActiveTab('spend')} onShowNotification={showNotification} />;
      case 'roadmap':
        return (
          <div className="max-w-7xl mx-auto px-6 py-12">
            <RoadmapVisual roadmap={roadmap} reservations={reservations} />
          </div>
        );
      case 'bazaar':
        return (
          <BrowseStalls 
            key="bazaar-content" 
            onBook={setSelectedBookingItem} 
            activeRole={activeRole || 'user'} 
            onShowNotification={showNotification}
          />
        );
      case 'spend':
        return (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 md:py-12">
            <SpendManagement 
              user={currentUser || { id: 'guest', email: '', name: 'Guest', role: 'user' }} 
              onShowNotification={showNotification}
            />
          </div>
        );
      case 'eco':
        return <EcoTour key="eco-content" onShowNotification={showNotification} />;
      case 'events':
        return <CorporateEventHub key="events-content" />;
      case 'vat':
        return <VatRecovery key="vat-content" />;
      case 'cards':
        return <VirtualCards key="cards-content" />;
      case 'team':
        return <TeamOnboarding key="team-content" />;
      case 'carbon':
        return <CarbonTracker key="carbon-content" />;
      case 'policy':
        return <PolicyBuilder key="policy-content" />;
      case 'wallet':
        return <MultiCurrencyWallet key="wallet-content" onShowNotification={showNotification} />;
      case 'flight':
        return <FlightStatus key="flight-content" />;
      case 'dashboard':
        return (
          <Dashboard 
            key="dashboard-content" 
            user={currentUser} 
            onSignIn={() => setIsAuthModalOpen(true)}
            onNavigate={(tab) => setActiveTab(tab as Tab)}
          />
        );
      case 'builder':
        return <TourBuilder key="builder-content" roadmap={roadmap} onUpdateRoadmap={setRoadmap} />;
      case 'admin':
        return <AdminDashboard key="admin-content" user={currentUser} onShowNotification={showNotification} />;
      case 'audit':
        return <AuditManagement key="audit-content" />;
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-ivoire zellige-pattern">
      <AnimatePresence>
        {selectedBookingItem && (
          <BookingModal 
            key="booking-modal"
            item={selectedBookingItem} 
            onClose={() => setSelectedBookingItem(null)} 
          />
        )}
        {isAuthModalOpen && (
          <AuthModal 
            key="auth-modal"
            onClose={() => setIsAuthModalOpen(false)}
            onSuccess={() => {}} // useAuth handles this
          />
        )}
      </AnimatePresence>

      <ReservationBasket 
        isOpen={isBasketOpen}
        onClose={() => setIsBasketOpen(false)}
        reservations={reservations}
        onRemove={removeFromReservations}
        onClear={clearReservations}
      />

      <TripDraftDrawer isOpen={isTripDraftOpen} onClose={() => setIsTripDraftOpen(false)} />
      <BookingRequestDrawer />
      <MyBookingsDrawer />
      <HostReviewPage />
      <TripDraftMobileBar hidden={isTripDraftOpen} onOpen={() => setIsTripDraftOpen(true)} />

      <Navbar 
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        currentUser={currentUser}
        activeRole={activeRole || 'user'}
        setActiveRole={setActiveRole}
        isUserMenuOpen={isUserMenuOpen}
        setIsUserMenuOpen={setIsUserMenuOpen}
        isMobileMenuOpen={isMobileMenuOpen}
        setIsMobileMenuOpen={setIsMobileMenuOpen}
        setIsAuthModalOpen={setIsAuthModalOpen}
        setIsBasketOpen={setIsBasketOpen}
        reservationsCount={reservations.length}
        tripDraftCount={tripDraft.items.length}
        onOpenTripDraft={() => setIsTripDraftOpen(true)}
        myBookingsCount={myBookingsCount}
        onOpenMyBookings={openMyBookings}
        handleLogout={handleLogout}
        isVisible={isNavbarVisible}
      />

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

      <Footer setActiveTab={setActiveTab} setExploreTab={setExploreTab} />

      <TravelAssistant />

      {/* Sahara Off-Grid Cache Simulator and Status */}
      <div className="fixed bottom-6 left-6 z-40">
        <div className="relative">
          <button
            onClick={() => setIsSaharaPanelOpen(!isSaharaPanelOpen)}
            className={`flex items-center gap-2 px-4 py-3 rounded-full text-xs font-bold transition-all shadow-lg ${
              isSaharaSimulated || !isBrowsingOnline
                ? 'bg-amber-600 text-white hover:bg-amber-700 animate-pulse'
                : 'bg-cedar text-white hover:bg-cedar/95 border border-[#C8A25A]/30'
            }`}
          >
            {isSaharaSimulated || !isBrowsingOnline ? (
              <WifiOff className="w-4 h-4 text-amber-200" />
            ) : (
              <Wifi className="w-4 h-4 text-emerald-300" />
            )}
            <span>
              {isSaharaSimulated ? 'Sahara Simulation Active' : isBrowsingOnline ? 'Sahara Cache Armed' : 'Sahara Off-Grid'}
            </span>
            <Database className="w-3.5 h-3.5 ml-1 text-gold" />
          </button>

          <AnimatePresence>
            {isSaharaPanelOpen && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setIsSaharaPanelOpen(false)} />
                <motion.div
                  initial={{ opacity: 0, scale: 0.9, y: 10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.9, y: 10 }}
                  className="absolute bottom-16 left-0 w-80 bg-white border border-slate-200 rounded-3xl p-5 shadow-2xl z-40 text-slate-800"
                >
                  <div className="flex items-center gap-2 mb-3">
                    <Database className="w-5 h-5 text-gold" />
                    <h5 className="font-bold text-sm text-slate-900 font-serif">Sahara Cache Shield</h5>
                    <span className="ml-auto text-[9px] px-2 py-0.5 bg-emerald-100 text-emerald-800 font-bold rounded-full uppercase">
                      Active V2
                    </span>
                  </div>

                  <p className="text-xs text-slate-500 mb-4 leading-relaxed">
                    This Service Worker pre-caches generated itineraries, roadmaps, and city guides. When off-grid in remote desert dunes, your travel logs remain fully accessible locally.
                  </p>

                  <div className="bg-slate-50 border border-slate-100 rounded-2xl p-3 space-y-2 text-[11px] mb-4">
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400">Offline Itinerary Shield</span>
                      <span className="font-bold text-emerald-600 font-sans">Ready</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400">Atlas Maps (Leaflet)</span>
                      <span className="font-bold text-emerald-600 font-sans">Pre-cached</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400">Real Internet Status</span>
                      <span className={`font-bold ${isBrowsingOnline ? 'text-emerald-600' : 'text-rose-500'}`}>
                        {isBrowsingOnline ? 'Connected' : 'Disconnected'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                    <span className="text-xs font-bold text-slate-700">Simulate Sahara Off-Grid</span>
                    <button
                      onClick={handleToggleSaharaSim}
                      aria-label="Simulate Sahara Off-Grid Switch"
                      className={`w-12 h-6 rounded-full p-0.5 transition-colors relative ${
                        isSaharaSimulated ? 'bg-amber-600' : 'bg-slate-200'
                      }`}
                    >
                      <span
                        className={`absolute top-1 inline-block w-4 h-4 rounded-full bg-white shadow-md transform transition-transform ${
                          isSaharaSimulated ? 'left-7' : 'left-1'
                        }`}
                      />
                    </button>
                  </div>
                </motion.div>
              </>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};

export default App;
