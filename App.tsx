import React, { useState, useEffect, lazy, Suspense } from 'react';
import { Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { AuthModal } from './components/AuthModal';
import { BookingModal } from './components/BookingModal';
import { ReservationBasket } from './components/ReservationBasket';
import { ChatWidget } from './components/ChatWidget';
import { HeroCarousel } from './components/HeroCarousel';
import { Destinations } from './components/Destinations';
import { SEO } from './components/SEO';
import { StructuredData } from './components/StructuredData';
import { TrustSignals } from './components/TrustSignals';
import { useAuth } from './hooks/useAuth';
import { storageService } from './services/storageService';
import { Reservation, User } from './types';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, ArrowRight, Star, ShieldCheck, Award } from 'lucide-react';
import { SmartImage } from './components/SmartImage';

// Lazy load heavy components
const ItineraryGenerator = lazy(() => import('./components/ItineraryGenerator').then(m => ({ default: m.ItineraryGenerator })));
const BrowseStalls = lazy(() => import('./components/BrowseStalls').then(m => ({ default: m.BrowseStalls })));
const SpendManagement = lazy(() => import('./components/SpendManagement').then(m => ({ default: m.SpendManagement })));
const Dashboard = lazy(() => import('./components/Dashboard').then(m => ({ default: m.Dashboard })));
const TourBuilder = lazy(() => import('./components/TourBuilder').then(m => ({ default: m.TourBuilder })));
const AdminDashboard = lazy(() => import('./components/AdminDashboard').then(m => ({ default: m.AdminDashboard })));
const AuditManagement = lazy(() => import('./components/AuditManagement').then(m => ({ default: m.AuditManagement })));

// Placeholder components
const RiadCollection = () => (
  <div className="max-w-7xl mx-auto px-6 py-20">
    <SEO title="Luxury Riads Collection" description="Discover the best luxury Riads in Marrakech, Fez, and Essaouira. Experience traditional Moroccan hospitality." />
    <h1 className="text-4xl font-serif font-bold mb-8">Curated Riad Collection</h1>
    <p className="text-slate-600 mb-12">Coming soon: A handpicked selection of Morocco's most enchanting traditional boutique stays.</p>
  </div>
);

const SaharaTreks = () => (
  <div className="max-w-7xl mx-auto px-6 py-20">
    <SEO title="Sahara Desert Treks" description="Plan your ultimate Sahara desert trek. Camel rides, luxury glamping, and starry nights in Merzouga and Zagora." />
    <h1 className="text-4xl font-serif font-bold mb-8">Sahara Desert Expeditions</h1>
    <p className="text-slate-600 mb-12">Coming soon: Authentic desert experiences guided by local nomads.</p>
  </div>
);

const CulturalEvents = () => (
  <div className="max-w-7xl mx-auto px-6 py-20">
    <SEO title="Moroccan Cultural Events" description="Stay updated with the latest cultural festivals, music events, and art exhibitions across Morocco." />
    <h1 className="text-4xl font-serif font-bold mb-8">Cultural Calendar</h1>
    <p className="text-slate-600 mb-12">Coming soon: Your guide to the Gnaoua World Music Festival, Tan-Tan Moussem, and more.</p>
  </div>
);

const FoodExperiences = () => (
  <div className="max-w-7xl mx-auto px-6 py-20">
    <SEO title="Moroccan Food Tours & Gastronomy" description="Explore the flavors of Morocco. AI-curated food tours, cooking classes, and hidden street food gems." />
    <h1 className="text-4xl font-serif font-bold mb-8">Taste of Morocco</h1>
    <p className="text-slate-600 mb-12">Coming soon: A culinary journey through the spice-filled souks of the medina.</p>
  </div>
);

const LoadingScreen = () => (
  <div className="flex items-center justify-center min-h-[60vh]">
    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gold"></div>
  </div>
);

const RoadmapVisual = ({ roadmap, reservations }: { roadmap: string[], reservations: Reservation[] }) => (
  <div className="max-w-7xl mx-auto px-6 py-12">
    <SEO title="Your Journey Roadmap" description="Manage your custom Moroccan travel roadmap. View your planned stops and saved reservations." />
    <h1 className="text-4xl font-serif font-bold mb-8">Your Journey Roadmap</h1>
    {roadmap.length === 0 ? (
      <div className="bg-white p-12 rounded-[40px] text-center shadow-sm">
        <p className="text-slate-500 text-lg">Your roadmap is currently empty. Start exploring destinations to build your dream Moroccan itinerary.</p>
      </div>
    ) : (
      <div className="space-y-6">
        {roadmap.map((id, index) => (
          <div key={id} className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100 flex items-center gap-6">
            <div className="w-12 h-12 rounded-full bg-gold/10 text-gold flex items-center justify-center font-bold">
              {index + 1}
            </div>
            <div>
              <h3 className="text-xl font-bold capitalize">{id.replace('-', ' ')}</h3>
              <p className="text-slate-500 text-sm">A key highlight in your personalized Moroccan adventure.</p>
            </div>
          </div>
        ))}
      </div>
    )}
  </div>
);

const HomeContent = () => {
  const navigate = useNavigate();
  return (
    <>
      <SEO
        title="Morocco AI Travel Guide & Itinerary Planner"
        description="Experience Morocco like never before with our AI-powered travel guide. Personalized itineraries, local insights, and artisanal connections for a modern Moroccan journey."
        keywords="Morocco travel, AI travel guide, Marrakech itinerary, Morocco tour planner, luxury riads, Sahara desert trek"
      />
      <StructuredData
        type="TravelAgency"
        data={{
          "name": "MoroccoSoJourn AI",
          "description": "Premium AI-powered Moroccan travel experiences.",
          "url": "https://morocco-sojourn.com",
          "logo": "https://morocco-sojourn.com/logo.png",
          "areaServed": "Morocco",
          "priceRange": "$$"
        }}
      />
      <HeroCarousel />

      <section className="max-w-7xl mx-auto px-4 md:px-6 py-12 md:py-24 border-b border-slate-100">
        <div className="max-w-3xl">
          <h1 className="text-4xl md:text-6xl font-serif font-bold text-slate-900 mb-8 leading-tight">
            Discover Morocco Through the Lens of <span className="text-gold italic">Intelligence</span> & Heritage.
          </h1>
          <p className="text-xl text-slate-600 leading-relaxed mb-10">
            Welcome to <span className="font-bold text-cedar">MoroccoSoJourn</span>, the world's first AI-powered tourism platform dedicated to the Kingdom of Morocco. Whether you are seeking the vibrant colors of the Marrakech souks, the blue serenity of Chefchaouen, or the golden dunes of the Sahara, our advanced Gemini AI curate your journey to ensure every moment is authentic, sustainable, and tailored to your desires.
          </p>
          <div className="flex flex-wrap gap-8">
            <div className="flex items-center gap-3">
              <ShieldCheck className="w-6 h-6 text-emerald-600" />
              <span className="font-bold text-slate-900">Expert Verified</span>
            </div>
            <div className="flex items-center gap-3">
              <Award className="w-6 h-6 text-gold" />
              <span className="font-bold text-slate-900">Award Winning AI</span>
            </div>
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 md:px-6 py-12 md:py-24">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between mb-8 md:mb-12 gap-4">
          <div>
            <div className="flex items-center gap-2 text-gold font-bold text-[10px] md:text-sm uppercase tracking-widest mb-2">
              <Sparkles className="w-4 h-4" />
              AI Personalized Insights
            </div>
            <h2 className="text-3xl md:text-4xl font-serif font-bold text-slate-900">Recommended for Your Journey</h2>
          </div>
          <button className="text-xs md:text-sm font-bold text-slate-400 hover:text-gold transition-colors flex items-center gap-2">
            View All AI Insights <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8">
          {[
            { title: 'Hidden Gems of Chefchaouen', category: 'Photography', rating: 4.9, image: 'https://images.unsplash.com/photo-1548013146-72479768bbaa?auto=format&fit=crop&q=80&w=800' },
            { title: 'Private Atlas Cooking Class', category: 'Gastronomy', rating: 5.0, image: 'https://images.unsplash.com/photo-1541810228801-98aa173161d6?auto=format&fit=crop&q=80&w=800' },
            { title: 'Sunset Camel Trek', category: 'Adventure', rating: 4.8, image: 'https://images.unsplash.com/photo-1489493512598-d08130f49bea?auto=format&fit=crop&q=80&w=800' },
          ].map((rec, i) => (
            <motion.div
              key={i}
              whileHover={{ y: -10 }}
              className="group cursor-pointer"
            >
              <div className="relative h-80 rounded-[40px] overflow-hidden mb-6 shadow-lg">
                <SmartImage src={rec.image} alt={rec.title} className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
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

      <TrustSignals />

      <section className="bg-slate-900 py-24 px-6 overflow-hidden relative">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
          <div>
            <h2 className="text-4xl md:text-6xl font-bold font-serif text-white mb-6">Traditional Luxury Stays</h2>
            <p className="text-slate-400 text-xl leading-relaxed mb-8 font-light">
              Experience legendary Moroccan hospitality in a Riad – traditional urban houses converted into boutique guesthouses.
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
              onClick={() => navigate('/riads')}
              className="mt-10 px-8 py-4 bg-gold text-white rounded-full font-bold hover:bg-cedar transition-all"
            >
              Browse Luxury Riads
            </button>
          </div>
          <div className="relative">
            <SmartImage src="https://images.unsplash.com/photo-1510252118317-06399121a7df?auto=format&fit=crop&q=80&w=1000" className="rounded-[40px] shadow-2xl h-[500px] w-full object-cover" alt="Luxury Moroccan Riad" />
            <motion.div
              animate={{ y: [0, -10, 0] }}
              transition={{ repeat: Infinity, duration: 4 }}
              className="absolute -bottom-10 -left-10 glass-effect p-8 rounded-3xl shadow-2xl max-w-[280px]"
            >
              <div className="text-4xl mb-4">🍲</div>
              <div className="font-bold text-2xl text-slate-900">Taste the Souks</div>
              <p className="text-slate-600 mt-2">AI curated food tours across Marrakech and Fez.</p>
              <button
                onClick={() => navigate('/food')}
                className="mt-6 text-red-600 font-bold hover:underline"
              >
                Explore Menus →
              </button>
            </motion.div>
          </div>
        </div>
      </section>
    </>
  );
};

const App: React.FC = () => {
  const { currentUser, handleLogout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [activeRole, setActiveRole] = useState<User['role']>(currentUser?.role || 'user');
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isBasketOpen, setIsBasketOpen] = useState(false);
  const [selectedBookingItem, setSelectedBookingItem] = useState<any>(null);

  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [roadmap, setRoadmap] = useState<string[]>([]);

  useEffect(() => {
    if (currentUser) {
      setReservations(storageService.getReservations(currentUser.id));
      setRoadmap(storageService.getRoadmap(currentUser.id));
      setActiveRole(currentUser.role);
    } else {
      setReservations([]);
      setRoadmap([]);
      setActiveRole('user');
    }
  }, [currentUser]);

  const addToReservations = (item: any) => {
    if (!currentUser) {
      setIsAuthModalOpen(true);
      return;
    }
    const newReservation: Reservation = {
      id: Math.random().toString(36).substr(2, 9),
      userId: currentUser.id,
      itemId: item.id,
      itemType: item.type,
      title: item.name,
      price: item.price,
      date: new Date().toISOString(),
      status: 'pending'
    };
    storageService.saveReservation(currentUser.id, newReservation);
    setReservations(prev => [...prev, newReservation]);
    setIsBasketOpen(true);
  };

  const removeFromReservations = (id: string) => {
    if (!currentUser) return;
    storageService.deleteReservation(currentUser.id, id);
    setReservations(prev => prev.filter(r => r.id !== id));
  };

  const clearReservations = () => {
    if (!currentUser) return;
    setReservations([]);
  };

  const addToRoadmap = (cityId: string) => {
    if (!currentUser) {
      setIsAuthModalOpen(true);
      return;
    }
    const newRoadmap = [...roadmap, cityId];
    storageService.saveRoadmap(currentUser.id, newRoadmap);
    setRoadmap(newRoadmap);
  };

  const removeFromRoadmap = (cityId: string) => {
    if (!currentUser) return;
    const newRoadmap = roadmap.filter(id => id !== cityId);
    storageService.saveRoadmap(currentUser.id, newRoadmap);
    setRoadmap(newRoadmap);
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
            onSuccess={() => {}}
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

      <Navbar 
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
        handleLogout={handleLogout}
      />

      <main className="pt-20">
        <Suspense fallback={<LoadingScreen />}>
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.3 }}
            >
              <Routes>
                <Route path="/" element={<HomeContent />} />
                <Route path="/cities" element={
                  <>
                    <SEO title="Morocco City Guides" description="Explore detailed guides for Marrakech, Casablanca, Fez, Chefchaouen, and more. Find the best places to visit in Morocco." />
                    <Destinations
                      roadmap={roadmap}
                      onAddToRoadmap={addToRoadmap}
                      onRemoveFromRoadmap={removeFromRoadmap}
                      onAddToReservations={addToReservations}
                      activeRole={activeRole || 'user'}
                    />
                  </>
                } />
                <Route path="/riads" element={<RiadCollection />} />
                <Route path="/treks" element={<SaharaTreks />} />
                <Route path="/events" element={<CulturalEvents />} />
                <Route path="/food" element={<FoodExperiences />} />
                <Route path="/planner" element={
                  <>
                    <SEO title="AI Travel Planner" description="Create your custom Morocco itinerary in seconds with our AI travel planner. Smart, personalized, and effortless." />
                    <ItineraryGenerator roadmap={roadmap} onNavigateToSpend={() => navigate('/spend')} />
                  </>
                } />
                <Route path="/roadmap" element={<RoadmapVisual roadmap={roadmap} reservations={reservations} />} />
                <Route path="/bazaar" element={
                  <>
                    <SEO title="Grand Bazaar - Local Artisans" description="Shop directly from Moroccan artisans. Authentic hand-crafted rugs, pottery, and spices from the souks of Marrakech and Fez." />
                    <BrowseStalls onBook={setSelectedBookingItem} activeRole={activeRole || 'user'} />
                  </>
                } />
                <Route path="/spend" element={
                  <>
                    <SEO title="Spend Management" description="Track your travel expenses and manage your Morocco trip budget with our smart spend management tool." />
                    <SpendManagement user={currentUser || { id: 'guest', email: '', name: 'Guest', role: 'user' }} />
                  </>
                } />
                <Route path="/dashboard" element={
                  <>
                    <SEO title="My Dashboard" description="Manage your Morocco travel profile, saved itineraries, and rewards." />
                    <Dashboard user={currentUser} onSignIn={() => setIsAuthModalOpen(true)} onNavigate={(path) => navigate(`/${path}`)} />
                  </>
                } />
                <Route path="/builder" element={
                  <>
                    <SEO title="Tour Architect" description="Design and build your own custom Moroccan tour experiences with our visual builder." />
                    <TourBuilder roadmap={roadmap} onUpdateRoadmap={setRoadmap} />
                  </>
                } />
                <Route path="/admin" element={<AdminDashboard />} />
                <Route path="/audit" element={<AuditManagement />} />
              </Routes>
            </motion.div>
          </AnimatePresence>
        </Suspense>
      </main>

      <Footer />

      <ChatWidget />
    </div>
  );
};

export default App;
