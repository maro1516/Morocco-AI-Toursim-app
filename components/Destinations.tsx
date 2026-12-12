
import React, { useState, useEffect, useMemo, useRef, lazy, Suspense } from 'react';
import { pageTitle, AI_ENABLED } from '../services/brand';
import { useI18n, aiKey } from '../services/i18n';
import { useCities, reloadCities } from '../services/cityService';
import { buildCatalog, cityHasListings } from '../services/catalog';
import { citySlug } from '../services/slug';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { ShareButton } from './molecules/ShareButton';
import { localDestinationsMeta } from '../services/pageMeta';
import { aiService } from '../services/aiService';
import { dataService } from '../services/dataService';
import { nearestTo } from '../services/geo';
import { useInView } from '../hooks/useInView';
import type { DestinationMapProps } from './organisms/DestinationMap';
import { reportError, track } from '../services/telemetry';
import { City, Place, ReservationItem } from '../types';
import { MapPin, Plus, Check, Info, X, ClipboardList, Calendar, Loader2, Sparkles } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search } from 'lucide-react';
import { SmartImage } from './SmartImage';
import { MoroccoClock } from './MoroccoClock';
import { senseFor } from '../services/senses';
import { cityDisplayName } from '../services/cityNames';
import { PhotoCredit } from './atoms/PhotoCredit';
import { openAssistant } from '../services/assistant';
import { useContentText } from '../services/contentI18n';
import { useFlowI18n } from '../services/i18nFlow';
import { cityCategoryLabel, placeCategoryLabel } from '../services/categoryLabels';
import { GUIDES } from './GuidePage';

import { User } from '../types';
import { priceText } from '../services/pricing';
import { CityFilterBar } from './molecules/CityFilterBar';
import { TripBar } from './molecules/TripBar';
import { applyPlaceFilters, FIRST_PAGE, NO_PLACE_FILTERS, type PlaceFilters } from '../services/cityFilters';

const DestinationMap = lazy(() => import('./organisms/DestinationMap'));
// MSJ-249: the interactive map. Loaded only when its slot nears the screen; the reserved box stops layout jumps.
const ExploreMap = lazy(() => import('./organisms/ExploreMap'));
type ExploreMapSlotProps = React.ComponentProps<typeof ExploreMap>;
const LazyExploreMap: React.FC<ExploreMapSlotProps> = (props) => {
  const [ref, seen] = useInView<HTMLDivElement>();
  return (
    <div ref={ref} data-explore-map className="mt-12 md:mt-16 min-h-[460px] scroll-mt-24">
      {seen && <Suspense fallback={<div className="h-[380px] rounded-3xl bg-slate-50" />}><ExploreMap {...props} /></Suspense>}
    </div>
  );
};

/** Loads the map (and Leaflet) only when its slot comes near the screen; nothing at all without coordinates. */
const LazyDestinationMap: React.FC<DestinationMapProps> = (props) => {
  const [ref, seen] = useInView<HTMLDivElement>();
  const { t } = useI18n();
  if (!props.city.coordinates) return null;
  const placeholder = <div className="mt-8 h-64 rounded-3xl bg-slate-50 border border-slate-100 flex items-center justify-center text-xs text-slate-400">{t('map.loading')}</div>;
  return <div ref={ref} data-map-slot="">{seen ? <Suspense fallback={placeholder}><DestinationMap {...props} /></Suspense> : placeholder}</div>;
};

interface DestinationsProps {
  roadmap: string[];
  onAddToRoadmap: (cityId: string) => void;
  onRemoveFromRoadmap: (cityId: string) => void;
  onAddToReservations: (item: ReservationItem) => void;
  activeRole?: User['role'];
  onShowNotification?: (message: string, type?: any) => void;
  /** Rendered as its own page (/destinations): owns the page H1 and document title. */
  standalone?: boolean;
  /** Opens this destination on load (/destinations/<slug>). */
  initialCitySlug?: string;
  /** Called when a destination is opened or closed, to keep the URL in step. */
  onCityChange?: (city: City | null) => void;
  /** "Plan a trip to <Name>": opens the planner with this destination pre-selected. */
  onPlanTrip?: (city: City) => void;
  /** MSJ-414: "See Riads & Experiences in [City]" (opens /experiences?city=<slug>). */
  onSeeExperiences?: (city: City) => void;
  /** MSJ-414: shortcut shown after adding a city to the trip. */
  onGoPlanner?: () => void;
  /** MSJ-414: opens a travel guide from the "Travel Guides" toggle. */
  onOpenGuide?: (slug: string) => void;
}

export const Destinations: React.FC<DestinationsProps> = ({ 
  roadmap, 
  onAddToRoadmap, 
  onRemoveFromRoadmap,
  onAddToReservations,
  activeRole = 'user',
  onShowNotification,
  standalone = false,
  initialCitySlug,
  onCityChange,
  onPlanTrip,
  onSeeExperiences,
  onGoPlanner,
  onOpenGuide,
}) => {
  const [selectedCity, setSelectedCityState] = useState<City | null>(null);
  const { t, lang } = useI18n();
  // MSJ-492: a city page opened from its link (the prerendered /destinations/<slug>) shows at once, without the
  // opening animation, and its photo loads first: the faded-in, lazy photo was the slow LCP on phones.
  const linkedSlug = useRef(initialCitySlug);
  const setSelectedCity = (city: City | null) => { if (!city) linkedSlug.current = undefined; setSelectedCityState(city); onCityChange?.(city); };
  const [dynamicPlaces, setDynamicPlaces] = useState<Place[]>([]);
  const [dynamicCityDetails, setDynamicCityDetails] = useState<Partial<City> | null>(null);
  const [loadingPlaces, setLoadingPlaces] = useState(false);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [isAddPlaceModalOpen, setIsAddPlaceModalOpen] = useState(false);
  const [newPlace, setNewPlace] = useState({ name: '', category: 'Hotel', description: '', price: '' });
  
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<City[]>([]);
  const cities = useCities();
  // MSJ-480: the riads and experiences shortcut shows only where the catalogue lists something.
  const catalog = useMemo(() => buildCatalog(cities), [cities]);
  // MSJ-307: one list of destinations. The filters drive both the map and the cards; the map's question narrows them.
  const [placeFilters, setPlaceFilters] = useState<PlaceFilters>(NO_PLACE_FILTERS);
  const [mapList, setMapList] = useState<{ cities: City[]; asked: boolean } | null>(null);
  const [showAll, setShowAll] = useState(false);
  const { ft } = useFlowI18n();
  const ct = useContentText(); // MSJ-485: French and Spanish destination text
  // MSJ-414: one destinations hub. "Travel Guides" swaps the city cards for the guides; the city page ends with a
  // sticky handoff bar (add to trip, see riads & experiences) and confirms the add with a planner shortcut.
  const [showGuides, setShowGuides] = useState(false);
  const [justAdded, setJustAdded] = useState<string | null>(null);
  const seeRoute = () => {
    const target = document.getElementById('trip-route') ?? document.querySelector<HTMLElement>('[data-explore-map]');
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    target?.focus({ preventScroll: true });
  };

  // Deep link: /destinations/<slug> opens that destination (and follows back/forward).
  useEffect(() => {
    if (!initialCitySlug) { setSelectedCityState(null); return; }
    const match = cities.find((c) => citySlug(c) === initialCitySlug);
    if (match) setSelectedCityState(match);
  }, [initialCitySlug, cities]);

  const metaCity = standalone ? selectedCity : null;
  const localMeta = localDestinationsMeta(metaCity, cities.length, lang); // MSJ-482: null in English
  useDocumentMeta(
    localMeta?.title ?? (metaCity ? pageTitle(`${metaCity.name} Travel Guide: Things to Do & Best Time`) : pageTitle(`Morocco Destinations: ${cities.length} Places to Visit`)),
    localMeta?.description ?? metaCity?.description ?? `Explore ${cities.length} destinations in Morocco by region: imperial cities, the Sahara, the Atlas Mountains, the Atlantic coast and the north.`,
    metaCity ? `/destinations/${citySlug(metaCity)}` : '/destinations',
    standalone,
    { image: metaCity?.image },
  );
  const [isSearching, setIsSearching] = useState(false);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) {
      setSearchResults([]);
      return;
    }
    
    setIsSearching(true);
    try {
      const results = await aiService.searchCities(searchQuery);
      setSearchResults(results);
      if (!results.length) onShowNotification?.(t('dest.noMatch', { q: searchQuery }), 'info');
    } catch (error) {
      reportError(error, 'destination search');
      onShowNotification?.(t('dest.searchFailed'), 'error');
    } finally {
      setIsSearching(false);
    }
  };

  const filteredCities = searchResults.length > 0 ? searchResults : (mapList?.cities ?? applyPlaceFilters(cities, placeFilters));
  const displayedCities = showAll ? filteredCities : filteredCities.slice(0, FIRST_PAGE);

  useEffect(() => {
    if (selectedCity) track('destination_opened', { city: selectedCity.id });
    if (selectedCity) {
      const loadData = async () => {
        setLoadingPlaces(true);
        setLoadingDetails(true);
        setDynamicPlaces([]);
        setDynamicCityDetails(null);
        
        try {
          // Fetch both in parallel
          const [places, details] = await Promise.all([
            aiService.cityPlaces(selectedCity),
            aiService.cityDetails(selectedCity)
          ]);
          setDynamicPlaces(places);
          setDynamicCityDetails(details);
        } catch (error) {
          reportError(error, 'destination details');
          onShowNotification?.(t('dest.detailsFailed', { city: selectedCity.name }), 'info');
        } finally {
          setLoadingPlaces(false);
          setLoadingDetails(false);
        }
      };
      loadData();
    }
  }, [selectedCity]);

  const handleAddReservation = (city: City, place: Place) => {
    const newItem: ReservationItem = {
      id: Math.random().toString(36).substr(2, 9),
      cityId: city.id,
      placeId: place.id,
      name: place.name,
      price: place.price,
      category: place.category,
      date: new Date().toISOString().split('T')[0] // Default to today for now
    };
    onAddToReservations(newItem);
    onShowNotification?.(t('dest.added', { name: place.name }), 'success');
  };

  /** Admins and hotel managers add a curated place; it is saved to the database for everyone. */
  const handleAddPlace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCity || !newPlace.name.trim()) return;
    try {
      const place = await dataService.addPlace(selectedCity, {
        name: newPlace.name.trim(),
        category: newPlace.category as Place['category'],
        description: newPlace.description.trim(),
        price: Number(newPlace.price) || 0,
      });
      setDynamicPlaces((prev) => [place, ...prev]);
      setIsAddPlaceModalOpen(false);
      setNewPlace({ name: '', category: 'Hotel', description: '', price: '' });
      onShowNotification?.(`${place.name} added to ${selectedCity.name}.`, 'success');
      reloadCities();
    } catch (err) {
      onShowNotification?.(err instanceof Error ? err.message : 'Could not add the place.', 'error');
    }
  };

  return (
    <div className={`max-w-7xl mx-auto px-4 md:px-6 py-12 md:py-16 ${standalone && roadmap.length ? 'pb-28' : ''}`}>
      <div className="mb-8 md:mb-12 flex flex-col md:flex-row md:items-end justify-between gap-6 md:gap-8">
        <div>
          {React.createElement(standalone ? 'h1' : 'h2', { className: 'text-3xl md:text-4xl font-serif font-bold text-slate-900 mb-3 md:mb-4' }, standalone ? t('dest.titleStandalone') : t('dest.title'))}
          <p className="text-slate-600 text-sm md:text-base max-w-2xl">
            {t('dest.subtitle')}
          </p>
        </div>
        
        <form onSubmit={handleSearch} className="relative w-full md:w-96">
          <input 
            type="text" 
            placeholder={t('dest.search')}
            aria-label={t('dest.search')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-12 pr-4 py-3 md:py-4 bg-white rounded-2xl border border-slate-200 focus:border-gold focus:ring-1 focus:ring-gold outline-none transition-all shadow-sm text-sm md:text-base"
          />
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
          {isSearching && (
            <Loader2 className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gold animate-spin" />
          )}
        </form>
      </div>

      <LazyExploreMap placeFilters={placeFilters} hideCityList onListChange={(list, asked) => setMapList({ cities: list, asked })} />

      <section aria-labelledby="dest-all-title" className="mt-10 md:mt-14">
        <h2 id="dest-all-title" className="text-2xl md:text-3xl font-serif font-bold text-slate-900 mb-4">{t('dest.allTitle')}</h2>
        {!showGuides && <CityFilterBar cities={cities} value={placeFilters} onChange={(f) => { setPlaceFilters(f); setShowAll(false); }} controls="dest-grid" />}
        {onOpenGuide && (
          <button type="button" aria-pressed={showGuides} onClick={() => setShowGuides((v) => !v)} data-guides-toggle
            className={`mt-3 inline-flex items-center gap-1.5 min-h-[44px] rounded-full border px-4 text-sm font-semibold ${showGuides ? 'border-cedar bg-cedar text-white' : 'border-gold-deep bg-white text-cedar hover:bg-ivoire'}`}>
            {showGuides ? ft('dest.guidesBack') : ft('dest.guidesToggle')} {!showGuides && <span className="font-normal opacity-80">{GUIDES.length}</span>}
          </button>
        )}
        {showGuides ? (
          <ul className="mt-4 grid sm:grid-cols-3 gap-4" data-dest-guides>
            {GUIDES.map((g) => (
              <li key={g.slug}>
                <a href={`/guides/${g.slug}`} onClick={(e) => { e.preventDefault(); onOpenGuide?.(g.slug); }}
                  className="block h-full rounded-3xl overflow-hidden bg-white border border-slate-100 hover:border-gold hover:shadow-md">
                  <div className="aspect-video bg-slate-100"><SmartImage src={g.image} alt="" className="w-full h-full object-cover" /></div>
                  <div className="p-4">
                    <span className="font-serif font-bold text-slate-900">{g.title}</span>
                    <span className="block text-sm text-slate-600 mt-1 line-clamp-2">{g.description}</span>
                    <span className="block text-sm font-semibold text-cedar mt-2">{ft('dest.guideRead')}</span>
                  </div>
                </a>
              </li>
            ))}
          </ul>
        ) : (
        <p className="mt-3 mb-4 text-sm text-slate-600" role="status" aria-live="polite">
          {filteredCities.length ? t('dest.showing', { shown: String(displayedCities.length), total: String(filteredCities.length) }) : t('dest.noFilterMatch')}
        </p>
        )}

      <div id="dest-grid" hidden={showGuides} className="grid grid-cols-2 lg:grid-cols-3 gap-3 md:gap-8">
        {displayedCities.map((city, index) => {
          const isInRoadmap = roadmap.includes(city.id!);
          // MSJ-210: the first row is the largest paint on a phone: no fade-in, photo loaded first.
          const firstRow = index < 3;
          
          return (
            <motion.div 
              key={city.id}
              layout
              initial={firstRow ? false : { opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="group flex flex-col bg-white rounded-3xl md:rounded-[32px] overflow-hidden shadow-sm border border-slate-100 hover:shadow-xl transition-all duration-500"
            >
              <div className="relative h-36 md:h-64 overflow-hidden">
                <SmartImage 
                  src={city.image!} 
                  alt={city.name!} 
                  eager={index < 2}
                  thumbWidth={960}
                  className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent pointer-events-none" />
                <div className="absolute bottom-3 start-3 end-3 md:bottom-6 md:start-6 md:end-6 text-white">
                  <div className="flex items-center gap-1.5 mb-1">
                    <MapPin className="w-3.5 h-3.5 md:w-4 md:h-4 text-gold" aria-hidden="true" />
                    <span className="text-[10px] md:text-xs font-bold uppercase tracking-widest truncate">{cityCategoryLabel(city.category, lang)}</span>
                  </div>
                  <h3 className="text-lg md:text-2xl font-bold font-serif leading-tight">{cityDisplayName(city.name, lang)}</h3>
                  {/* MSJ-246: one sensory line per destination. */}
                  {senseFor(city.name, lang) && <p className="hidden md:block mt-1 text-sm text-white/90 max-w-xs line-clamp-2">{senseFor(city.name, lang)}</p>}
                </div>
              </div>
              
              <div className="flex flex-1 flex-col p-3 md:p-8">
                <p className="hidden md:block text-slate-600 text-sm leading-relaxed mb-6 line-clamp-3">
                  {ct(city.description)}
                </p>
                
                <div className="hidden md:flex flex-wrap gap-2 mb-6">
                  {city.tags?.map(tag => (
                    <span key={tag} className="text-[10px] font-bold text-slate-600 uppercase tracking-wider bg-slate-50 px-2 py-1 rounded-lg">
                      {tag}
                    </span>
                  ))}
                </div>

                <div className="mt-auto flex flex-col gap-2 md:pt-6 md:border-t md:border-slate-50">
                {/* MSJ-300: visible label (not an icon alone) and a confirmation that names the trip size. */}
                <button
                  type="button"
                  onClick={() => {
                    if (isInRoadmap) { onRemoveFromRoadmap(city.id!); return; }
                    onAddToRoadmap(city.id!);
                    const n = roadmap.length + 1;
                    onShowNotification?.(n === 1 ? t('dest.tripAddedOne', { city: city.name }) : t('dest.tripAdded', { city: city.name, n: String(n) }), 'success');
                  }}
                  aria-label={`${isInRoadmap ? t('dest.removeRoadmap') : t('dest.addTrip')}: ${city.name}`}
                  aria-pressed={isInRoadmap}
                  className={`w-full inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 rounded-full text-sm font-bold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-deep ${
                    isInRoadmap
                      ? 'bg-cedar text-white'
                      : 'bg-slate-900 text-white hover:bg-gold-deep'
                  }`}
                >
                  {isInRoadmap ? <Check className="w-4 h-4" aria-hidden="true" /> : <Plus className="w-4 h-4" aria-hidden="true" />}
                  {isInRoadmap ? t('dest.inTrip') : t('dest.addTrip')}
                </button>
                <div className="flex justify-between items-center gap-2">
                  {/* MSJ-307: no empty "Budget:" label for the 30 destinations without one. */}
                  {city.budget ? (
                    <div className="hidden md:flex items-center gap-1 text-slate-900 font-bold">
                      <span className="text-xs text-slate-500 font-normal me-1">{t('dest.budget')}</span>
                      {city.budget}
                    </div>
                  ) : <span className="hidden md:block" />}
                  <button 
                    onClick={() => setSelectedCity(city as City)}
                    aria-label={`${t('dest.details')}: ${city.name}`}
                    className="link text-sm px-2 md:-mx-2"
                  >
                    <Info className="w-4 h-4" aria-hidden="true" />
                    {t('dest.details')}
                  </button>
                </div>
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>
      {!showGuides && !showAll && filteredCities.length > FIRST_PAGE && (
        <div className="mt-6 flex justify-center">
          <button type="button" onClick={() => setShowAll(true)} aria-controls="dest-grid"
            className="min-h-[48px] rounded-full border border-slate-300 bg-white px-6 text-sm font-bold text-slate-900 hover:border-gold-deep">
            {t('dest.showAll', { n: String(filteredCities.length) })}
          </button>
        </div>
      )}
      </section>

      {standalone && !selectedCity && <TripBar count={roadmap.length} onSeeRoute={seeRoute} />}

      <AnimatePresence>
        {selectedCity && (() => { const fromLink = !!linkedSlug.current && citySlug(selectedCity) === linkedSlug.current; return (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-6">
            <motion.div 
              initial={fromLink ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedCity(null)}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={fromLink ? false : { opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative bg-white md:rounded-[40px] shadow-2xl w-full max-w-4xl h-full md:h-auto md:max-h-[90vh] overflow-hidden flex flex-col"
            >
              <div className="relative h-64 md:h-72 shrink-0">
                <SmartImage src={selectedCity.image} eager className="w-full h-full object-cover" alt={selectedCity.name} />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent pointer-events-none" />
                <button 
                  onClick={() => setSelectedCity(null)}
                  aria-label={t('common.close')}
                  className="absolute top-4 end-4 md:top-8 md:end-8 p-2 md:p-3 bg-white/20 hover:bg-white/40 backdrop-blur-md rounded-2xl text-white transition-all"
                >
                  <X className="w-5 h-5 md:w-6 md:h-6" />
                </button>
                <div className="absolute bottom-6 left-6 md:bottom-8 md:left-8 text-white">
                  <h3 className="text-3xl md:text-4xl font-serif font-bold mb-2">{cityDisplayName(selectedCity.name, lang)}</h3>
                  {senseFor(selectedCity.name, lang) && <p className="text-lg text-white/95 italic mb-2 max-w-2xl">{senseFor(selectedCity.name, lang)}</p>}
                  {/* MSJ-247: Morocco is one time zone, so the city's local time is Morocco time. */}
                  <MoroccoClock className="!text-white/90 [&_strong]:!text-white [&_svg]:!text-white/80 mb-2" />
                  <div className="flex items-center gap-3 md:gap-4">
                    <span className="px-2 py-1 bg-white/20 backdrop-blur-md rounded-lg text-[10px] md:text-xs font-bold uppercase tracking-widest">
                      {cityCategoryLabel(selectedCity.category, lang)}
                    </span>
                    <span className="text-white/80 text-[10px] md:text-sm flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 md:w-4 md:h-4" /> {selectedCity.region ?? 'Morocco'}
                    </span>
                  </div>
                </div>
              </div>
              <PhotoCredit src={selectedCity.image} className="px-6 md:px-10 pt-2" />
              {/* MSJ-203: share the public destination page (share sheet or copied link). */}
              <div className="px-6 md:px-10 pt-3">
                <ShareButton path={`/destinations/${citySlug(selectedCity)}`} title={selectedCity.name} text={selectedCity.description} />
              </div>
              {onPlanTrip && (
                <div className="flex flex-col sm:flex-row gap-3 px-6 md:px-10 pt-4">
                  <button
                    type="button"
                    onClick={() => onPlanTrip(selectedCity)}
                    className="btn-primary"
                  >
                    <Calendar className="w-4 h-4" aria-hidden="true" />
                    {t('dest.planTrip', { name: selectedCity.name })}
                  </button>
                  <button
                    type="button"
                    onClick={() => openAssistant('advice', t('dest.advisorQuestion', { name: selectedCity.name }))}
                    className="btn-secondary"
                  >
                    <Sparkles className="w-4 h-4" aria-hidden="true" />
                    {t('dest.askAdvisor', { name: selectedCity.name })}
                  </button>
                </div>
              )}

              <div className="p-6 md:p-10 overflow-y-auto flex-1 min-h-0">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 md:gap-12">
                  <div className="lg:col-span-2">
                    <h4 className="text-lg md:text-xl font-serif font-bold text-slate-900 mb-3 md:mb-4">{t('dest.about')}</h4>
                    {loadingDetails ? (
                      <div className="h-20 flex items-center gap-3 text-slate-400">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span className="text-sm">{t('dest.loadingCity')}</span>
                      </div>
                    ) : (
                      <p className="text-slate-600 text-sm md:text-base leading-relaxed mb-6 md:mb-8">
                        {ct(dynamicCityDetails?.description || selectedCity.description)}
                      </p>
                    )}
                    
                    <div className="flex justify-between items-center mb-4 md:mb-6">
                      <h4 className="text-lg md:text-xl font-serif font-bold text-slate-900 flex items-center gap-2">
                        {t('dest.places')}
                      </h4>
                      {(activeRole === 'admin' || activeRole === 'hotel_manager') && (
                        <button 
                          onClick={() => setIsAddPlaceModalOpen(true)}
                          className="flex items-center gap-2 px-3 py-1.5 bg-emerald-50 text-emerald-600 rounded-xl text-[10px] md:text-xs font-bold hover:bg-emerald-100 transition-all"
                        >
                          <Plus className="w-3.5 h-3.5 md:w-4 md:h-4" />
                          {t('dest.addPlace')}
                        </button>
                      )}
                    </div>
                    
                    <div className="space-y-4 md:space-y-6">
                      {loadingPlaces ? (
                        <div className="flex flex-col items-center justify-center py-12 md:py-20 bg-slate-50 rounded-3xl border border-dashed border-slate-200">
                          <Loader2 className="w-6 h-6 md:w-8 md:h-8 text-gold animate-spin mb-4" />
                          <p className="text-slate-600 text-sm font-medium">{t('dest.loadingPlaces')}</p>
                          
                        </div>
                      ) : dynamicPlaces.length > 0 ? (
                        dynamicPlaces.map(place => (
                          <motion.div 
                            key={place.id} 
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="flex flex-col sm:flex-row gap-4 md:gap-6 p-4 md:p-6 bg-slate-50 rounded-3xl border border-slate-100 hover:border-red-200 transition-all group"
                          >
                            {/* MSJ-483: without a photo, a small icon tile instead of a full-width grey box on phones. */}
                            <div className={`relative shrink-0 rounded-2xl overflow-hidden ${place.image ? 'w-full sm:w-32 h-48 sm:h-32' : 'w-14 h-14 sm:w-32 sm:h-32'}`} data-place-thumb={place.image ? 'photo' : 'icon'}>
                              {place.image ? (
                                <SmartImage
                                  src={place.image}
                                  className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                                  alt={place.name}
                                />
                              ) : (
                                <div className="w-full h-full bg-slate-100 flex items-center justify-center" aria-hidden="true">
                                  <MapPin className="w-8 h-8 text-cedar/60" />
                                </div>
                              )}
                            </div>
                            <div className="flex-1">
                              <div className="flex justify-between items-start mb-2">
                                <h5 className="font-bold text-slate-900 text-sm md:text-base">{ct(place.name)}</h5>
                                <span className={`text-[11px] font-bold px-2 py-1 rounded-lg uppercase tracking-wider ${
                                  place.category === 'Hotel' || place.category === 'Camp' ? 'bg-cedar/10 text-cedar' :
                                  place.category === 'Restaurant' ? 'bg-amber-50 text-amber-800' :
                                  'bg-gold/10 text-gold-deep'
                                }`}>
                                  {placeCategoryLabel(place.category, lang)}
                                </span>
                              </div>
                              <p className="text-xs md:text-sm text-slate-500 mb-4 line-clamp-2">{ct(place.description)}</p>
                              <div className="flex justify-between items-center">
                                <span className="font-bold text-slate-900 text-sm md:text-base">{place.category === 'Landmark' ? t('dest.landmark') : priceText(place, t('price.onRequest'))}</span>
                                <div className="flex gap-2">
                                  {place.category !== 'Landmark' && <button 
                                    onClick={() => handleAddReservation(selectedCity, place)}
                                    aria-label={`${t('dest.reserve')}: ${place.name}`}
                                    className="flex items-center gap-2 min-h-[44px] px-3 bg-slate-900 text-white rounded-xl text-xs font-bold hover:bg-gold-deep transition-all"
                                  >
                                    <ClipboardList className="w-3.5 h-3.5 md:w-4 md:h-4" aria-hidden="true" />
                                    {t('dest.reserve')}
                                  </button>}
                                </div>
                              </div>
                            </div>
                          </motion.div>
                        ))
                      ) : (
                        <p className="text-slate-600 italic text-sm">{t('dest.noPlaces')}</p>
                      )}
                    </div>
                  </div>

                  <div>
                    <h4 className="text-lg md:text-xl font-serif font-bold text-slate-900 mb-4 md:mb-6">{t('dest.highlights')}</h4>
                    {loadingDetails ? (
                      <div className="space-y-4">
                        {[1, 2, 3].map(i => (
                          <div key={i} className="h-4 bg-slate-100 rounded-full animate-pulse w-3/4" />
                        ))}
                      </div>
                    ) : (
                      <ul className="space-y-3 md:space-y-4">
                        {(dynamicCityDetails?.highlights || selectedCity.highlights).map(h => (
                          <li key={h} className="flex items-center gap-3 text-slate-600 text-xs md:text-sm">
                            <div className="w-1.5 h-1.5 md:w-2 md:h-2 rounded-full bg-gold" />
                            {ct(h)}
                          </li>
                        ))}
                      </ul>
                    )}

                    <LazyDestinationMap city={selectedCity} nearby={nearestTo(selectedCity, cities)} onOpen={setSelectedCity} />

                    <div className="mt-8 md:mt-10 p-5 md:p-6 bg-gold/5 rounded-3xl border border-gold/10">
                      <h5 className="font-bold text-cedar mb-2 flex items-center gap-2 text-sm md:text-base">
                        <Calendar className="w-3.5 h-3.5 md:w-4 md:h-4" />
                        {t('dest.planVisit')}
                      </h5>
                      <p className="text-[10px] md:text-xs text-slate-600 leading-relaxed">
                        {t(aiKey('dest.planHint', AI_ENABLED))}
                      </p>
                      {onPlanTrip && (
                        <button
                          type="button"
                          onClick={() => onPlanTrip(selectedCity)}
                          className="btn-primary w-full mt-4"
                        >
                          {t('dest.planTrip', { name: selectedCity.name })}
                        </button>
                      )}
                      <button 
                        onClick={() => {
                          roadmap.includes(selectedCity.id) 
                            ? onRemoveFromRoadmap(selectedCity.id) 
                            : onAddToRoadmap(selectedCity.id);
                        }}
                        className={`w-full mt-4 py-2.5 md:py-3 rounded-xl font-bold text-xs md:text-sm transition-all ${
                          roadmap.includes(selectedCity.id)
                            ? 'bg-white text-cedar border border-cedar/20'
                            : 'bg-gold text-white shadow-lg shadow-gold/20 hover:bg-cedar'
                        }`}
                      >
                        {roadmap.includes(selectedCity.id) ? t('dest.removeRoadmap') : t('dest.addRoadmap')}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
              {(() => {
                const inTrip = roadmap.includes(selectedCity.id);
                return (
                  <div className="shrink-0 border-t border-slate-100 bg-white/95 backdrop-blur px-4 md:px-10 py-3 flex flex-col gap-2" data-handoff-bar>
                    {justAdded === selectedCity.id && inTrip && (
                      <p role="status" className="text-sm font-semibold text-emerald-800 flex flex-wrap items-center gap-2">
                        <Check className="w-4 h-4" aria-hidden="true" /> {ft('handoff.added', { city: selectedCity.name })}
                        {onGoPlanner && <button type="button" onClick={onGoPlanner} className="min-h-[44px] px-2 underline underline-offset-2 text-cedar">{ft('handoff.goPlanner')}</button>}
                      </p>
                    )}
                    <div className="flex flex-col sm:flex-row gap-2">
                      <button type="button" aria-pressed={inTrip}
                        onClick={() => {
                          if (inTrip) { onRemoveFromRoadmap(selectedCity.id); setJustAdded(null); }
                          else { onAddToRoadmap(selectedCity.id); setJustAdded(selectedCity.id); }
                        }}
                        aria-label={inTrip ? ft('handoff.remove', { city: selectedCity.name }) : undefined}
                        className={`flex-1 inline-flex items-center justify-center gap-2 min-h-[48px] rounded-xl px-4 text-sm font-bold ${inTrip ? 'bg-white border border-cedar/30 text-cedar' : 'bg-gold text-white hover:bg-cedar'}`}>
                        {inTrip ? <><Check className="w-4 h-4" aria-hidden="true" /> {ft('handoff.inTrip', { city: selectedCity.name })}</> : ft('handoff.add', { city: selectedCity.name })}
                      </button>
                      {onSeeExperiences && cityHasListings(catalog, selectedCity.name) && (
                        <button type="button" onClick={() => onSeeExperiences(selectedCity)}
                          className="flex-1 inline-flex items-center justify-center min-h-[48px] rounded-xl px-4 text-sm font-bold bg-slate-900 text-white hover:bg-cedar">
                          {ft('handoff.see', { city: selectedCity.name })}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })()}
            </motion.div>
          </div>
        ); })()}
      </AnimatePresence>

      <AnimatePresence>
        {isAddPlaceModalOpen && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsAddPlaceModalOpen(false)}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-lg bg-white rounded-[40px] shadow-2xl overflow-hidden"
            >
              <div className="p-8 md:p-10">
                <div className="flex justify-between items-center mb-8">
                  <h3 className="text-2xl font-serif font-bold text-slate-900">{t('dest.addPlaceTitle')}</h3>
                  <button onClick={() => setIsAddPlaceModalOpen(false)} className="p-2 hover:bg-slate-100 rounded-full transition-all">
                    <X className="w-6 h-6 text-slate-400" />
                  </button>
                </div>

                <form onSubmit={handleAddPlace} className="space-y-6">
                  <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">{t('dest.placeName')}</label>
                    <input 
                      type="text" 
                      required
                      value={newPlace.name}
                      onChange={(e) => setNewPlace({ ...newPlace, name: e.target.value })}
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl focus:outline-none focus:border-gold transition-all"
                      placeholder="e.g. Royal Mansour"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">{t('dest.placeCategory')}</label>
                      <select 
                        value={newPlace.category}
                        onChange={(e) => setNewPlace({ ...newPlace, category: e.target.value })}
                        className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl focus:outline-none focus:border-gold transition-all"
                      >
                        {['Hotel', 'Restaurant', 'Landmark', 'Experience'].map((c) => (
                          <option key={c} value={c}>{placeCategoryLabel(c, lang)}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">{t('dest.placePrice')}</label>
                      <input 
                        type="number" 
                        required
                        value={newPlace.price}
                        onChange={(e) => setNewPlace({ ...newPlace, price: e.target.value })}
                        className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl focus:outline-none focus:border-gold transition-all"
                        placeholder="250"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">{t('dest.placeDescription')}</label>
                    <textarea 
                      rows={3}
                      value={newPlace.description}
                      onChange={(e) => setNewPlace({ ...newPlace, description: e.target.value })}
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl focus:outline-none focus:border-gold transition-all resize-none"
                      placeholder={t('dest.placeDescriptionHint')}
                    />
                  </div>

                  <button 
                    type="submit"
                    className="w-full py-4 bg-slate-900 text-white rounded-2xl font-bold hover:bg-gold transition-all shadow-lg shadow-slate-900/10"
                  >
                    {t('dest.createPlace')}
                  </button>
                </form>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
