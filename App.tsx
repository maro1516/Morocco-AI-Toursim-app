import { parseExploreParams } from './services/experienceTaxonomy';
import { TripContextBanner } from './components/TripContextBanner';

import React, { useState, useEffect, useCallback, useRef, lazy, Suspense } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useCities } from './services/cityService';
import { installErrorReporting, track } from './services/telemetry';
import { ConsentBanner } from './components/ConsentBanner';
import { CityCard } from './components/CityCard';
import { HeroCarousel } from './components/HeroCarousel';
import { TravelAssistant } from './components/TravelAssistant';
import { QuickStart } from './components/QuickStart';
import { SampleItineraryPreview, sampleTripQuery } from './components/SampleItineraryPreview';
import { TrustStrip } from './components/TrustStrip';
import { YouthSection } from './components/YouthSection';
import { featureOn } from './config/features';
import { WhereToCard } from './components/molecules/WhereToCard';
import { DarijaCard } from './components/DarijaCard';
import { MoroccoClock } from './components/MoroccoClock';
import { HiddenGemCard } from './components/HiddenGemCard';
import { PassportStamps } from './components/PassportStamps';
import { Destinations } from './components/Destinations';
import { ScrollStrip } from './components/molecules/ScrollStrip';
import { readBookingRequests } from './services/bookingRequest';
import { openMyBookings, BOOKING_REQUESTS_CHANGED_EVENT } from './services/myBookings';
import { TripDraftDrawer, TripDraftMobileBar } from './components/TripDraftDrawer';
import { useTripDraft } from './hooks/useTripDraft';
import { useRoadmap } from './hooks/useRoadmap';
import { useReservations } from './hooks/useReservations';
import { useAuth } from './hooks/useAuth';
import { imageService } from './services/imageService';
import { 
  ArrowRight, Sparkles, Compass, CalendarDays, Plane, MapIcon, Wallet, ShoppingBag, PieChart, ShieldAlert, ClipboardCheck, Leaf, Briefcase, Calculator, CreditCard, Users, Wind, FileText,
  Wifi, WifiOff, MapPin, CookingPot
} from 'lucide-react';
import { SmartImage } from './components/SmartImage';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { useNotifications } from './components/NotificationProvider';

/** Titles for screens that do not set their own (pages with content set theirs). */
const TAB_META: Record<string, { title: string; description: string }> = {
  home: { title: HOME_TITLE, description: siteDescription(40) },
  privacy: { title: pageTitle('Privacy Policy'), description: 'How Morocco AI Tour collects, uses and protects your personal data, and how to exercise your rights under Moroccan Law 09-08.' },
  credits: { title: pageTitle('Photo Credits'), description: 'Author and licence of every photo on Morocco AI Tour, from Wikimedia Commons.' },
  faq: { title: pageTitle('FAQ: Booking, Payment & Offline Use'), description: 'Answers about booking requests, payment, accounts, privacy, offline Sahara mode, installing the app and AI answers on Morocco AI Tour.' },
  terms: { title: pageTitle('Terms of Service'), description: 'The terms for using Morocco AI Tour: AI suggestions, booking requests, sellers, accounts and liability.' },
  // MSJ-210: same title and description as the pre-rendered /planner page; no AI claim while the AI is off.
  planner: { title: pageTitle(`${AI_ENABLED ? 'AI ' : ''}Morocco Trip Planner: Day-by-Day Itinerary`), description: 'Tell the planner how many days you have, your budget and your interests: it builds a free day-by-day Morocco itinerary with a route map.' },
  builder: { title: pageTitle('Tour Builder'), description: 'Pick Moroccan cities on the map and get the shortest route between them.' },
  sahara: { title: pageTitle('Sahara Mode: Travel Offline'), description: 'Save your trip for the desert and mountains: offline itinerary, GPS nearest towns, emergency numbers and a packing list.' },
  experiences: { title: pageTitle('Experiences & Riads in Morocco'), description: 'Riads, Sahara treks, food and souk walks, activities and festivals across Morocco, filtered by city.' },
  map: { title: pageTitle('Morocco Map: Cities, Sights and Places'), description: 'A map of Morocco with every destination and place in our guide listed beside it: filter by type and region, pick a place and add its city to your trip.' },
  game: { title: pageTitle('World Explorer Game'), description: 'Walk across Morocco in a browser game: unlock landmarks, earn stamps and learn a Darija phrase at each one.' },
  bazaar: { title: pageTitle('Grand Bazaar: Moroccan Artisans'), description: 'Meet Moroccan potters, weavers and artisans, and apply to host a stall.' },
};

type Tab = 'experiences' | 'game' | 'map' | 'profiles' | 'plan' | 'privacy' | 'terms' | 'faq' | 'notfound' | 'credits' | 'sahara' | 'kit' | 'profile' | 'destinations' | 'guide' | 'guides' | 'home' | 'roadmap' | 'planner' | 'bazaar' | 'dashboard' | 'admin' | 'partner' | 'leads' | 'audit' | 'builder' | 'spend' | 'eco' | 'events' | 'vat' | 'cards' | 'team' | 'carbon' | 'policy' | 'wallet' | 'flight';
type ExploreTab = 'overview' | 'cities' | 'riads' | 'treks' | 'events' | 'food';

import { RiadCollection } from './components/organisms/RiadCollection';
import { SaharaTreks } from './components/organisms/SaharaTreks';
import { CulturalEvents } from './components/organisms/CulturalEvents';
import { FoodExperiences } from './components/organisms/FoodExperiences';
import { PHOTOS } from './data/photos';

// Screens load on demand (route-level code splitting).
import { parsePath, pathFor, canonicalPathFor, isSpacePath, currentAppPath } from './services/route';
import { toBrowserUrl, hostSpace } from './services/spaceHost';
import { ownProduct, travellerFeaturesOn } from './services/navigation';
import { BusinessFooter } from './components/business/BusinessFooter';
import { canOpen } from './services/navigation';
import { useDocumentMeta } from './hooks/useDocumentMeta';
import { PAGE_SHARE_IMAGES } from './config/social';
import { localTabMeta } from './services/pageMeta';
import guideData from './data/guides.json';
const GUIDE_LINKS = guideData.map(({ slug, title, description }) => ({ slug, title, description }));
import { citySlug } from './services/slug';
import { DemoBanner, SampleDataNote } from './components/atoms/DemoBanner';
import { EnvBanner } from './components/atoms/EnvBanner';
import { DEMO_PROFILES, ProfilesPage } from './components/ProfilesPage';

/** Prototype screens on sample data (no card issuer, bank, airline or registry connected). */
const SAMPLE_DATA_TABS = new Set(['eco', 'events', 'cards', 'team', 'carbon', 'wallet', 'flight']);
import { InstallAppBanner } from './components/InstallAppBanner';
import { OnboardingTips } from './components/OnboardingTips';
import { NewPasswordModal } from './components/NewPasswordModal';
import { useOnline } from './services/tripPack';
import { useI18n } from './services/i18n';
import { isSupportStaff } from './services/iam';
import { AI_ENABLED, HOME_TITLE, pageTitle, siteDescription } from './services/brand';
import { priceText } from './services/pricing';
// MSJ-232: overlays, drawers and modals closed on first paint load after it (smaller main bundle).
const BookingModal = lazy(() => import('./components/BookingModal').then((m) => ({ default: m.BookingModal })));
const AuthModal = lazy(() => import('./components/AuthModal').then((m) => ({ default: m.AuthModal })));
const ReservationBasket = lazy(() => import('./components/ReservationBasket').then((m) => ({ default: m.ReservationBasket })));
const BookingRequestDrawer = lazy(() => import('./components/BookingRequestDrawer').then((m) => ({ default: m.BookingRequestDrawer })));
const MyBookingsDrawer = lazy(() => import('./components/MyBookingsDrawer').then((m) => ({ default: m.MyBookingsDrawer })));
const HostReviewPage = lazy(() => import('./components/HostReviewPage').then((m) => ({ default: m.HostReviewPage })));
const SaharaMode = lazy(() => import('./components/SaharaMode').then((m) => ({ default: m.SaharaMode })));
const MfaChallenge = lazy(() => import('./components/business/MfaChallenge').then((m) => ({ default: m.MfaChallenge })));
const ProfilePage = lazy(() => import('./components/ProfilePage').then((m) => ({ default: m.ProfilePage })));
const GuidePage = lazy(() => import('./components/GuidePage').then((m) => ({ default: m.GuidePage })));
const GuidesIndex = lazy(() => import('./components/GuidePage').then((m) => ({ default: m.GuidesIndex })));
const NotFound = lazy(() => import('./components/NotFound').then((m) => ({ default: m.NotFound })));
const CreditsPage = lazy(() => import('./components/CreditsPage').then((m) => ({ default: m.CreditsPage })));
const WorldExplorer = lazy(() => import('./components/WorldExplorer').then((m) => ({ default: m.WorldExplorer })));
const ExploreMapPage = lazy(() => import('./components/ExploreMapPage').then((m) => ({ default: m.ExploreMapPage })));
const FaqPage = lazy(() => import('./components/FaqPage').then((m) => ({ default: m.FaqPage })));
const LegalPage = lazy(() => import('./components/LegalPage').then((m) => ({ default: m.LegalPage })));
const PlannerWorkspace = lazy(() => import('./components/PlannerWorkspace').then((m) => ({ default: m.PlannerWorkspace })));
const ExperiencesHub = lazy(() => import('./components/ExperiencesHub').then((m) => ({ default: m.ExperiencesHub })));
const Dashboard = lazy(() => import('./components/Dashboard').then((m) => ({ default: m.Dashboard })));
const AdminDashboard = lazy(() => import('./components/AdminDashboard').then((m) => ({ default: m.AdminDashboard })));
const PartnerSpace = lazy(() => import('./components/PartnerSpace').then((m) => ({ default: m.PartnerSpace })));
const LeadsInbox = lazy(() => import('./components/LeadsInbox').then((m) => ({ default: m.LeadsInbox })));
const AuditManagement = lazy(() => import('./components/AuditManagement').then((m) => ({ default: m.AuditManagement })));
const BrowseStalls = lazy(() => import('./components/BrowseStalls').then((m) => ({ default: m.BrowseStalls })));
const TravelKit = lazy(() => import('./components/TravelKit').then((m) => ({ default: m.TravelKit })));
const SpendManagement = lazy(() => import('./components/SpendManagement').then((m) => ({ default: m.SpendManagement })));
const EcoTour = lazy(() => import('./components/EcoTour').then((m) => ({ default: m.EcoTour })));
const CorporateEventHub = lazy(() => import('./components/CorporateEventHub').then((m) => ({ default: m.CorporateEventHub })));
const VatRecovery = lazy(() => import('./components/VatRecovery').then((m) => ({ default: m.VatRecovery })));
const VirtualCards = lazy(() => import('./components/VirtualCards').then((m) => ({ default: m.VirtualCards })));
const TeamOnboarding = lazy(() => import('./components/TeamOnboarding').then((m) => ({ default: m.TeamOnboarding })));
const CarbonTracker = lazy(() => import('./components/CarbonTracker').then((m) => ({ default: m.CarbonTracker })));
const PolicyBuilder = lazy(() => import('./components/PolicyBuilder').then((m) => ({ default: m.PolicyBuilder })));
const MultiCurrencyWallet = lazy(() => import('./components/MultiCurrencyWallet').then((m) => ({ default: m.MultiCurrencyWallet })));
const FlightStatus = lazy(() => import('./components/FlightStatus').then((m) => ({ default: m.FlightStatus })));
const BusinessPlanPage = lazy(() => import('./components/BusinessPlanPage').then((m) => ({ default: m.BusinessPlanPage })));
const RoadmapVisual = lazy(() => import('./components/organisms/RoadmapVisual').then((m) => ({ default: m.RoadmapVisual })));

const App: React.FC = () => {
  const { t, lang } = useI18n();
  const { addNotification } = useNotifications();
  // Public pages have real URLs (/destinations/<slug>, /guides/<slug>, /privacy…) that match
  // the pre-rendered HTML; app tools live at "/". Back/forward buttons work.
  const initial = parsePath(currentAppPath());
  const [activeTab, setTab] = useState<Tab>(initial.tab as Tab);
  const [routeCity, setRouteCity] = useState<string | undefined>('city' in initial ? initial.city : undefined);
  const [routeGuide, setRouteGuide] = useState<string | undefined>('guide' in initial ? initial.guide : undefined);

  // Role spaces have their own address (/admin, /partner, /driver, /business); the console's follows the account's role.
  const roleRef = useRef<string | undefined>(undefined);
  const go = useCallback((tab: string, opts: { city?: string; guide?: string } = {}) => {
    // ADR-019 step 2: on a role subdomain its own screens stay there; other spaces and public pages open on their host.
    const { url, external } = toBrowserUrl(pathFor(tab, { ...opts, role: roleRef.current }), window.location.hostname);
    if (external) { window.location.assign(url); return; }
    setTab(tab as Tab);
    setRouteCity(opts.city);
    setRouteGuide(opts.guide);
    if (window.location.pathname !== url) window.history.pushState(null, '', url);
    window.scrollTo(0, 0);
  }, []);
  const setActiveTab = useCallback((tab: Tab) => go(tab), [go]);
  // MSJ-258: home "Where to?" opens /destinations scrolled to the interactive map (it mounts after the page transition).
  const openMap = useCallback(() => {
    go('destinations');
    let tries = 0;
    const scroll = () => {
      const el = document.querySelector('[data-explore-map]');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      else if (tries++ < 20) setTimeout(scroll, 100);
    };
    setTimeout(scroll, 100);
  }, [go]);

  useEffect(() => {
    const onPop = () => {
      const r = parsePath(currentAppPath());
      setTab(r.tab as Tab);
      setRouteCity('city' in r ? r.city : undefined);
      setRouteGuide('guide' in r ? r.guide : undefined);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // ADR-019 step 2: a role subdomain is never indexed, whichever host serves it (Vercel also sends X-Robots-Tag;
  // Firebase cannot vary headers by host, so the page says it too).
  useEffect(() => {
    if (!hostSpace(window.location.hostname)) return;
    let robots = document.querySelector('meta[name="robots"]');
    if (!robots) { robots = document.createElement('meta'); robots.setAttribute('name', 'robots'); document.head.appendChild(robots); }
    robots.setAttribute('content', 'noindex, nofollow');
  }, []);

  // MSJ-482: French, Spanish and Arabic pages keep a title in their language (English: TAB_META).
  const tabMeta = localTabMeta(activeTab, lang) ?? TAB_META[activeTab] ?? { title: HOME_TITLE, description: TAB_META.home.description };
  // business. and partner. keep their own title on every screen, never the traveller one (owner's asks 2026-12-19).
  const hostProduct = ownProduct(typeof window === 'undefined' ? undefined : hostSpace(window.location.hostname)?.space);
  const meta = hostProduct ? { ...tabMeta, title: pageTitle(t(hostProduct.nameKey)) } : tabMeta;
  useDocumentMeta(meta.title, meta.description, canonicalPathFor(activeTab), !['destinations', 'guide', 'guides', 'notfound'].includes(activeTab), { image: PAGE_SHARE_IMAGES[`/${activeTab}`] });

  useEffect(installErrorReporting, []);
  useEffect(() => {
    track('page_view', { tab: activeTab }, window.location.pathname);
  }, [activeTab, routeCity, routeGuide]);
  const [exploreTab, setExploreTab] = useState<ExploreTab>(() => (typeof window !== 'undefined' ? parseExploreParams(window.location.search).category : undefined) ?? 'overview');
  const [selectedBookingItem, setSelectedBookingItem] = useState<any>(null);
  const [isNavbarVisible, setIsNavbarVisible] = useState(true);

  useEffect(() => {
    // Navbar auto-collapse removed as per user request
    setIsNavbarVisible(true);
  }, []);

  const showNotification = (message: string, type: 'success' | 'error' | 'info' | 'warning' = 'success') => {
    const titles = { success: t('toast.success'), error: t('toast.error'), info: t('toast.info'), warning: t('toast.warning') };
    addNotification({ title: titles[type] ?? t('toast.info'), message, type });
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
  
  const { currentUser, activeRole, setActiveRole, demoRole, exitDemo, logout, permissions, isLoading: authLoading } = useAuth();
  // business. (owner's ask 2026-12-14) and partner. (2026-12-19) are kept apart from the traveller experience.
  const traveller = travellerFeaturesOn(typeof window === 'undefined' ? undefined : hostSpace(window.location.hostname)?.space);
  roleRef.current = currentUser?.role;
  const cities = useCities();
  // One bookable activity from each of the first cities that has one (real catalogue data).
  const featuredExperiences = cities
    .flatMap((c) => (c.places ?? []).filter((p) => p.category === 'Activity' || p.category === 'Hotel').slice(0, 1)
      .map((p) => ({ title: p.name, category: p.category, image: p.image, city: c.name, price: p.price, priceVerified: (p as any).priceVerified })))
    .slice(0, 3);
  const { roadmap, setRoadmap, addToRoadmap, removeFromRoadmap } = useRoadmap();
  const { reservations, addToReservations, removeFromReservations, clearReservations } = useReservations();
  const online = useOnline();


  useEffect(() => {
    imageService.initialize();
  }, []);

  const handleLogout = async () => {
    await logout();
    setIsUserMenuOpen(false);
    setActiveTab((hostProduct?.home ?? 'home') as Tab);
  };


  // MSJ-238: open the planner with a quick-start query (trip=, mood=, dest=…&go=1, go=1); it builds the trip itself.
  const openPlanner = (query: string) => {
    go('planner');
    window.history.replaceState(null, '', query ? `${pathFor('planner')}?${query}` : pathFor('planner'));
  };

  const renderContent = () => {
    // A role-space address opened signed out (a partner's bookmark, a link in a mail): ask to sign in, not "page not found".
    if (!currentUser && activeTab !== 'notfound' && isSpacePath(currentAppPath())) {
      if (authLoading) return null;
      return (
        <div key="space-signin" className="max-w-md mx-auto my-24 px-6 text-center">
          <h1 className="text-2xl font-serif font-bold text-slate-900">{t('auth.welcome')}</h1>
          <button type="button" onClick={() => setIsAuthModalOpen(true)} className="btn-primary mt-6 min-h-[48px] px-8">{t('auth.signIn')}</button>
        </div>
      );
    }
    // Company tools and prototypes are role-gated here as well as in the menu (MSJ-157).
    if (!canOpen(activeTab, activeRole, Boolean(currentUser), currentUser?.role, permissions, isSupportStaff(currentUser))) return <NotFound key="notfound" go={go} />;
    const screen = renderScreen();
    // Screens that still run on sample data say so at the top, for every role.
    return SAMPLE_DATA_TABS.has(activeTab) ? <><SampleDataNote />{screen}</> : screen;
  };

  const renderScreen = () => {
    switch (activeTab) {
      case 'profiles':
        return (
          <ProfilesPage
            activeRole={activeRole || 'user'}
            isAdmin
            onPick={(role, start) => { setActiveRole(role); setActiveTab(start as Tab); }}
          />
        );
      case 'plan':
        return <BusinessPlanPage />;
      case 'privacy':
      case 'terms':
        return <LegalPage kind={activeTab} />;
      case 'notfound':
        return <NotFound key="notfound" go={go} />;
      case 'credits':
        return <CreditsPage key="credits" />;
      case 'faq':
        return <FaqPage key="faq" />;
      case 'game':
        return <WorldExplorer key="game" />;
      case 'map':
        return <ExploreMapPage key="map" go={go} />;
      case 'home':
        return (
          <div key="home-content">
            <HeroCarousel setActiveTab={setActiveTab} onMood={(m) => openPlanner(`mood=${m.id}`)} />
            {/* MSJ-238/239/241: decide fast. One tap from home to a built trip. */}
            <div className="max-w-7xl mx-auto px-4 md:px-6 py-8 md:py-12 grid gap-4">
              {/* MSJ-440: what the planner gives, before any tap; "Customize this trip" pre-fills the planner. */}
              <SampleItineraryPreview onCustomize={(trip) => openPlanner(sampleTripQuery(trip))} />
              <QuickStart
                onMood={(m) => openPlanner(`mood=${m.id}`)}
                onTrip={(trip) => openPlanner(`trip=${trip.id}`)}
                onBuildNow={() => openPlanner('go=1')}
                onPlanCity={(c) => openPlanner(`dest=${encodeURIComponent(citySlug(c))}&go=1`)}
              />
              {featureOn('youth') && <YouthSection onMood={(m) => openPlanner(`mood=${m.id}`)} />}
              <WhereToCard onOpen={openMap} />
              <HiddenGemCard />
              <div className="grid gap-3 sm:grid-cols-2 items-stretch">
                <DarijaCard className="h-full" />
                <div className="card grid gap-2">
                  <MoroccoClock />
                  <PassportStamps compact />
                </div>
              </div>
            </div>
            
            {/* Sub-navigation for Explore section */}
            <div className={`bg-white border-b border-slate-100 sticky ${isNavbarVisible ? 'top-20' : 'top-0'} z-30 overflow-hidden transition-all duration-300`}>
              <div className="max-w-7xl mx-auto">
              <ScrollStrip className="px-4 md:px-6 gap-4 md:gap-8 py-1" label={t('explore.sections')}>
                {([
                  { id: 'overview', key: 'explore.overview' },
                  { id: 'cities', key: 'explore.cities' },
                  { id: 'riads', key: 'explore.riads' },
                  { id: 'treks', key: 'explore.treks' },
                  { id: 'events', key: 'explore.events' },
                  { id: 'food', key: 'explore.food' },
                ] as const).map(tab => (
                  <button 
                    key={tab.id}
                    onClick={() => setExploreTab(tab.id as ExploreTab)}
                    aria-current={exploreTab === tab.id ? 'true' : undefined}
                    className={`min-h-[44px] min-w-[44px] px-1 py-3 md:py-4 text-xs md:text-sm font-bold whitespace-nowrap border-b-2 transition-all ${
                      exploreTab === tab.id 
                        ? 'border-gold text-gold' 
                        : 'border-transparent text-slate-500 hover:text-cedar'
                    }`}
                  >
                    {t(tab.key)}
                  </button>
                ))}
              </ScrollStrip>
              </div>
            </div>

            {exploreTab === 'overview' && (
              <>
                <section className="max-w-7xl mx-auto px-4 md:px-6 py-12 md:py-24">
                  <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-8 md:mb-12 gap-4">
                    <div>
                      <h2 className="text-3xl md:text-4xl font-bold font-serif text-slate-900 mb-2">{t('home.iconic')}</h2>
                      <p className="text-slate-600 text-sm md:text-base">{t('home.iconicSub')}</p>
                    </div>
                    <a
                      href="/destinations"
                      onClick={(e) => { e.preventDefault(); go('destinations'); }}
                      className="text-gold font-bold hover:underline flex items-center gap-2 min-h-[44px] text-sm md:text-base"
                    >
                      {t('home.allN', { n: String(cities.length) })} <ArrowRight className="w-4 h-4 rtl:rotate-180" />
                    </a>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8">
                    {cities.slice(0, 3).map((city) => (
                      <CityCard 
                        key={city.id} 
                        city={city} 
                        onShowNotification={showNotification}
                        onClick={() => go('destinations', { city: citySlug(city) })} />
                    ))}
                  </div>
                </section>

                {/* Travel guides: internal links to the indexable guide pages (SEO-4) */}
                <section className="max-w-7xl mx-auto px-4 md:px-6 pb-4">
                  <h2 className="text-2xl md:text-3xl font-serif font-bold text-slate-900 mb-4">{t('home.guides')}</h2>
                  <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {GUIDE_LINKS.map((g) => (
                      <a key={g.slug} href={`/guides/${g.slug}`} onClick={(e) => { e.preventDefault(); go('guide', { guide: g.slug }); }}
                        className="block p-4 rounded-2xl bg-white border border-slate-100 hover:border-gold hover:shadow-md transition-all">
                        <span className="font-bold text-slate-900">{g.title}</span>
                        <span className="block text-sm text-slate-500 mt-1 line-clamp-2">{g.description}</span>
                      </a>
                    ))}
                  </div>
                </section>

                {/* AI Recommendations Section */}
                <section className="max-w-7xl mx-auto px-4 md:px-6 py-12 md:py-24">
                  <div className="flex flex-col md:flex-row items-start md:items-center justify-between mb-8 md:mb-12 gap-4">
                    <div>
                      <div className="flex items-center gap-2 text-gold font-bold text-[10px] md:text-sm uppercase tracking-widest mb-2">
                        <Sparkles className="w-4 h-4" />
                        {t('home.curated')}
                      </div>
                      <h2 className="text-3xl md:text-4xl font-serif font-bold text-slate-900">{t('home.popular')}</h2>
                    </div>
                    <button 
                      onClick={() => setExploreTab('cities')}
                      className="text-xs md:text-sm font-bold text-slate-600 hover:text-gold transition-colors flex items-center gap-2 min-h-[44px]"
                    >
                      {t('home.allDestinations')} <ArrowRight className="w-4 h-4 rtl:rotate-180" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8">
                    {featuredExperiences.map((rec, i) => (
                      <motion.div 
                        key={i}
                        whileHover={{ y: -10 }}
                        className="group cursor-pointer rounded-[40px] focus:outline-none focus-visible:ring-2 focus-visible:ring-gold"
                        role="link"
                        tabIndex={0}
                        aria-label={`${rec.title}, ${rec.city}`}
                        onClick={() => setExploreTab('cities')}
                        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setExploreTab('cities'); } }}
                      >
                        <div className="relative h-80 rounded-[40px] overflow-hidden mb-6 shadow-lg">
                          <SmartImage src={rec.image} alt={rec.title} className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110" />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent pointer-events-none" />
                          <div className="absolute top-6 start-6 px-4 py-2 bg-black/45 backdrop-blur-md rounded-2xl text-white text-[10px] font-bold uppercase tracking-widest">
                            {rec.category}
                          </div>
                        </div>
                        <div className="flex justify-between items-start">
                          <div>
                            <h4 className="text-xl font-bold text-slate-900 mb-1">{rec.title}</h4>
                            <div className="text-xs font-bold text-slate-500">{rec.city}, {priceText(rec, t('price.onRequest'))}</div>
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
                      <h2 className="text-4xl md:text-6xl font-bold font-serif text-white mb-6">{t('home.riadTitle')}</h2>
                      <p className="text-slate-400 text-xl leading-relaxed mb-8 font-light">
                        {t('home.riadText')}
                      </p>
                      <div className="grid grid-cols-2 gap-4">
                        {(['home.riadF1', 'home.riadF2', 'home.riadF3', 'home.riadF4'] as const).map((k) => t(k)).map(f => (
                          <div key={f} className="flex items-center gap-3 text-white/80 p-4 bg-white/5 rounded-2xl">
                            {/* MSJ-301: a decorative star motif, not a tick that looks like a checkbox. */}
                            <span aria-hidden="true" className="text-gold text-lg leading-none">✦</span>
                            {f}
                          </div>
                        ))}
                      </div>
                      <button 
                        onClick={() => setExploreTab('riads')}
                        className="btn-primary mt-10"
                      >
                        {t('home.riadBrowse')}
                      </button>
                    </div>
                    <div className="relative">
                      <SmartImage src={PHOTOS.riad} className="rounded-2xl shadow-2xl aspect-[4/5] max-h-[500px] w-full object-cover" alt={t('home.riadAlt')} />
                      <motion.div 
                        animate={{ y: [0, -10, 0] }}
                        transition={{ repeat: Infinity, duration: 4 }}
                        className="absolute -bottom-10 start-4 md:-start-10 glass-effect p-6 md:p-8 rounded-3xl shadow-2xl max-w-[280px]"
                      >
                        <CookingPot className="w-10 h-10 mb-4 text-gold-deep" strokeWidth={1.5} aria-hidden="true" />
                        <div className="font-bold text-2xl text-slate-900">{t('home.tasteTitle')}</div>
                        <p className="text-slate-600 mt-2">{t('home.tasteText')}</p>
                        <button 
                          onClick={() => setExploreTab('food')}
                          className="link mt-4"
                        >
                          {t('home.tasteLink')} <span aria-hidden="true" className="rtl-flip">→</span>
                        </button>
                      </motion.div>
                    </div>
                  </div>
                </section>
                <TrustStrip />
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
            {exploreTab === 'riads' && <RiadCollection onOpenCity={(slug) => go('destinations', { city: slug })} />}
            {exploreTab === 'treks' && <SaharaTreks onOpenCity={(slug) => go('destinations', { city: slug })} />}
            {exploreTab === 'events' && <CulturalEvents onOpenCity={(slug) => go('destinations', { city: slug })} />}
            {exploreTab === 'food' && <FoodExperiences onOpenCity={(slug) => go('destinations', { city: slug })} />}
          </div>
        );
      case 'planner':
        return <PlannerWorkspace key="planner-content" roadmap={roadmap} onUpdateRoadmap={setRoadmap} onNavigateToSpend={canOpen('spend', activeRole, Boolean(currentUser), currentUser?.role, permissions) ? () => setActiveTab('spend') : undefined} onShowNotification={showNotification} />;
      case 'experiences':
        return <ExperiencesHub key="experiences-content" onOpenCity={(slug) => go('destinations', { city: slug })} />;
      case 'roadmap':
        return (
          <div className="max-w-7xl mx-auto px-6 py-12">
            <RoadmapVisual roadmap={roadmap} reservations={reservations} onOpenCity={(slug) => go('destinations', { city: slug })} />
          </div>
        );
      case 'bazaar':
        return (
          <BrowseStalls 
            key="bazaar-content" 
            onBook={setSelectedBookingItem} 
          />
        );
      case 'kit':
        return <TravelKit key="kit-content" onShowNotification={showNotification} />;
      case 'spend':
        return (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 md:py-12">
            <SpendManagement 
              user={{ ...(currentUser || { id: 'guest', email: '', name: 'Guest' }), role: activeRole || 'user' }}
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
      case 'destinations':
        if (routeCity && cities.length && !cities.some((c) => citySlug(c) === routeCity)) return <NotFound key="notfound" go={go} />;
        return (
          <Destinations
            key="destinations-content"
            standalone
            initialCitySlug={routeCity}
            onCityChange={(city) => {
              const path = pathFor('destinations', { city: city ? citySlug(city) : undefined });
              if (window.location.pathname !== path) window.history.pushState(null, '', path);
              setRouteCity(city ? citySlug(city) : undefined);
            }}
            roadmap={roadmap}
            onAddToRoadmap={addToRoadmap}
            onRemoveFromRoadmap={removeFromRoadmap}
            onPlanTrip={(city) => {
              const slug = citySlug(city);
              track('plan_from_destination', { dest: slug });
              go('planner');
              window.history.replaceState(null, '', `${pathFor('planner')}?dest=${encodeURIComponent(slug)}`);
            }}
            onSeeExperiences={(city) => { go('experiences'); window.history.replaceState(null, '', `/experiences?city=${citySlug(city)}`); }}
            onGoPlanner={() => go('planner')}
            onOpenGuide={(slug) => go('guide', { guide: slug })}
            onAddToReservations={addToReservations}
            activeRole={activeRole || 'user'}
            onShowNotification={showNotification}
          />
        );
      case 'guide':
        if (!GUIDE_LINKS.some((g) => g.slug === routeGuide)) return <NotFound key="notfound" go={go} />;
        return <GuidePage key={`guide-${routeGuide}`} slug={routeGuide ?? ''} go={go} />;
      case 'guides':
        return <GuidesIndex key="guides" go={go} />;
      case 'profile':
        return <ProfilePage key="profile-content" onSignIn={() => setIsAuthModalOpen(true)} />;
      case 'sahara':
        return <SaharaMode key="sahara-content" roadmap={roadmap} />;
      case 'builder':
        // MSJ-415: the tour builder is the planner's "Day-by-Day Builder" tab.
        window.history.replaceState(null, '', '/planner?mode=builder');
        return <PlannerWorkspace key="planner-builder" roadmap={roadmap} onUpdateRoadmap={setRoadmap} onShowNotification={showNotification} />;
      case 'admin':
        return <AdminDashboard key="admin-content" user={currentUser} onShowNotification={showNotification} />;
      case 'partner':
        return <PartnerSpace key="partner-content" signedIn={Boolean(currentUser)} isAdmin={currentUser?.role === 'admin'} onSignIn={() => setIsAuthModalOpen(true)} onShowNotification={showNotification} />;
      case 'leads':
        return <LeadsInbox key="leads-content" user={currentUser} />;
      case 'audit':
        return <AuditManagement key="audit-content" />;
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-ivoire zellige-pattern">
      <Suspense fallback={null}>
      {/* MSJ-226: asks for the authenticator code after a password sign-in, when the account has one. */}
      <MfaChallenge userId={currentUser?.id ?? null} onDone={(m) => showNotification(m, 'success')} />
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
          />
        )}
      </AnimatePresence>

      <ReservationBasket 
        isOpen={isBasketOpen}
        onClose={() => setIsBasketOpen(false)}
        reservations={reservations}
        onRemove={removeFromReservations}
        onClear={clearReservations}
        onSignIn={() => setIsAuthModalOpen(true)}
        onBrowse={() => setActiveTab('destinations')}
      />
      </Suspense>

      <EnvBanner />
      {traveller && (
        <>
          <TripDraftDrawer isOpen={isTripDraftOpen} onClose={() => setIsTripDraftOpen(false)} />
          <Suspense fallback={null}>
            <BookingRequestDrawer />
            <MyBookingsDrawer />
            <HostReviewPage />
          </Suspense>
          <TripDraftMobileBar hidden={isTripDraftOpen} onOpen={() => setIsTripDraftOpen(true)} />
        </>
      )}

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

      {/* SEO-04b: the main area fills the screen, so the footer stays below the fold while a screen's code loads
          ("Loading…") and does not jump when the screen appears (layout shift 0.47 on guides, planner, Sahara, FAQ). */}
      <main className="pt-20 min-h-screen">
        {demoRole && (
          <DemoBanner
            profile={t(DEMO_PROFILES.find((p) => p.role === demoRole)?.title ?? 'profiles.admin')}
            onSwitch={() => setActiveTab('profiles')}
            onExit={() => { exitDemo(); setActiveTab('home'); }}
          />
        )}
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.3 }}
          >
            <Suspense fallback={<div className="py-32 text-center text-slate-400" role="status">Loading…</div>}>
              {renderContent()}
            </Suspense>
          </motion.div>
        </AnimatePresence>
      </main>

      {hostProduct ? <BusinessFooter setActiveTab={setActiveTab} nameKey={hostProduct.nameKey} /> : <Footer setActiveTab={setActiveTab} setExploreTab={setExploreTab} />}

      {traveller && <TravelAssistant />}
      <ConsentBanner onOpenPrivacy={() => setActiveTab('privacy')} />
      {traveller && <InstallAppBanner />}
      {traveller && activeTab === 'home' && <OnboardingTips onStart={() => setActiveTab('planner')} />}
      <NewPasswordModal />

      {/* Sahara mode shortcut: always visible, turns amber when the phone is offline. */}
      {/* Offline shortcut: only shown when the phone loses signal (Sahara mode is in the menu otherwise). */}
      {traveller && !online && activeTab !== 'sahara' && (
        <button
          type="button"
          onClick={() => { setActiveTab('sahara'); window.scrollTo(0, 0); }}
          className={`fixed bottom-6 left-4 md:left-6 z-40 flex items-center gap-2 px-4 py-3 rounded-full text-xs font-bold shadow-lg text-white ${online ? 'bg-cedar hover:bg-cedar/90' : 'bg-amber-600 hover:bg-amber-700'}`}
        >
          {online ? <Wifi className="w-4 h-4 text-emerald-300" /> : <WifiOff className="w-4 h-4 text-amber-100" />}
          <span>{online ? 'Sahara mode' : 'Offline · Sahara mode'}</span>
        </button>
      )}
    </div>
  );
};

export default App;
