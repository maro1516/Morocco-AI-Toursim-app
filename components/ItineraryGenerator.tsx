import { addTripCity, buildExploreUrl, readTripDraft, setTripStartDate, dayToDate } from '../services/tripDraft';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { aiKey, useI18n, type Key } from '../services/i18n';
import { pt, type PlannerKey } from '../services/plannerText';
import { useFlowI18n } from '../services/i18nFlow';
import { seasonOf } from '../services/mapItems';
import { buildCatalog, cityHasListings } from '../services/catalog';
import { cityCategoryLabel, rainDaysLabel } from '../services/categoryLabels';
import { AI_ENABLED } from '../services/brand';
import { aiService } from '../services/aiService';
import { findCity, useCities } from '../services/cityService';
import { citySlug } from '../services/slug';
import { useAuth } from '../hooks/useAuth';
import { track } from '../services/telemetry';
import { ItineraryResponse, ItineraryItem, Climate, TRAVEL_PARTIES, TRIP_REASONS } from '../types';
import { CATEGORIES } from '../constants';
import { calculateInitialBudget, BudgetResult, Currency, convertCurrency } from '../services/budgetUtils';
import { loadRates, useFx } from '../services/fx';
import { SplitCostsDialog } from './SplitCostsDialog';
import { calculateRouteInsights, RouteInsights } from '../services/routeUtils';
import { filterItinerary, itineraryToText } from '../services/itineraryUtils';
import { rememberItinerary } from '../services/tripPack';
import { 
  Thermometer, CloudRain, Sun, Wind, Map as MapIcon, Clock, DollarSign, 
  Navigation, MapPin, Sparkles, Briefcase, Heart, Compass, History, 
  Send, Save, CheckCircle2, AlertCircle, Loader2, Hotel, Coffee, Landmark, Calendar as CalendarIcon, Wand2,
  Utensils, Car, Bed, Route, Search, ExternalLink, Plus, X, Share2, Mail, Smartphone, Lightbulb
} from 'lucide-react';
import { dataService } from '../services/dataService';
import { User } from '../types';
import { motion, AnimatePresence } from 'framer-motion';
import { MapContainer } from 'react-leaflet';
import { BaseTiles, FitToPoints, MOROCCO_CENTER, MOROCCO_ZOOM } from './map/MapKit';
import { DrawnRoute, StopPins, stopsFrom } from './map/RouteAnimation';
import { QuickStart } from './QuickStart';
import { StageCity, StagePlaces, cityForStage } from './molecules/StagePlaces';
import { DarijaCard } from './DarijaCard';
import { PassportStamps } from './PassportStamps';
import { drawPostcard, sharePostcard } from '../services/postcard';
import { drawStoryCard } from '../services/storyCard';
import { featureOn } from '../config/features';
import { guidePlan } from '../services/guidePlans';
import type { Travellers, TripPurpose } from '../services/guide';
import { mood as moodById, readyTrip, type Mood, type ReadyTrip, type Style } from '../services/quickTrips';
import type { City } from '../types';



interface ItineraryGeneratorProps {
  roadmap: string[];
  onNavigateToSpend?: () => void;
  onShowNotification?: (message: string, type?: any) => void;
  /** Cities of the plan on screen, in order, so the page header can show them (empty when there is no plan). */
  onPlanCities?: (cities: string[]) => void;
}

/** Season of the trip: from its start date when one is set, otherwise today's. */
export function tripSeason(startDate: string, today: Date = new Date()) {
  const d = startDate ? new Date(`${startDate}T12:00:00`) : today;
  return seasonOf(Number.isNaN(d.getTime()) ? today : d);
}

const TRAVEL_STYLES = [
  { id: 'culture', label: 'Culture Heavy', icon: History, color: 'text-blue-500', bg: 'bg-blue-50' },
  { id: 'adventure', label: 'Adventure Focused', icon: Compass, color: 'text-orange-500', bg: 'bg-orange-50' },
  { id: 'relaxation', label: 'Relaxation Focused', icon: Heart, color: 'text-rose-500', bg: 'bg-rose-50' },
  { id: 'business', label: 'Business Trip', icon: Briefcase, color: 'text-slate-500', bg: 'bg-slate-50' },
  { id: 'history', label: 'Historical Deep Dive', icon: Landmark, color: 'text-amber-600', bg: 'bg-amber-50' },
  { id: 'art', label: 'Art & Architecture', icon: Sparkles, color: 'text-purple-500', bg: 'bg-purple-50' },
  { id: 'coastal', label: 'Coastal Relaxation', icon: Sun, color: 'text-cyan-500', bg: 'bg-cyan-50' },
  { id: 'culinary', label: 'Culinary Journey', icon: Heart, color: 'text-red-500', bg: 'bg-red-50' },
];

const STYLE_INTEREST: Record<string, string> = {
  adventure: 'Adventure', relaxation: 'Relaxation', culture: 'Culture', business: 'Culture',
  history: 'Culture', art: 'Photography', coastal: 'Relaxation', culinary: 'Food',
};

export const ItineraryGenerator: React.FC<ItineraryGeneratorProps> = ({ roadmap, onNavigateToSpend, onShowNotification, onPlanCities }) => {
  const { t, lang } = useI18n();
  // MSJ-486: the plan's card labels, in the reader's language.
  const ptx = (key: PlannerKey, vars?: Record<string, string | number>) => pt(key, vars, lang);
  const { ft } = useFlowI18n();
  const [duration, setDuration] = useState(7);
  const [startDate, setStartDate] = useState<string>(() => readTripDraft().startDate ?? '');
  const [selectedInterests, setSelectedInterests] = useState<string[]>([]);
  const [budget, setBudget] = useState('moderate');
  // The season follows the trip's start date (or today), so a December trip is planned for winter.
  const season = tripSeason(startDate);
  const [style, setStyle] = useState<'adventure' | 'relaxation' | 'culture' | 'business' | 'history' | 'art' | 'coastal' | 'culinary'>('culture');
  const [isBusinessTrip, setIsBusinessTrip] = useState(false);
  const [businessHours, setBusinessHours] = useState(4);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ItineraryResponse | null>(null);
  // Tell the page which cities the plan on screen visits (its header said "No cities yet" above a plan).
  const planCityKey = (result?.itinerary ?? []).map((i) => i.location).join('|');
  useEffect(() => {
    onPlanCities?.(planCityKey ? [...new Set(planCityKey.split('|').filter(Boolean))] : []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [planCityKey]);
  const [includeRoadmap, setIncludeRoadmap] = useState(true);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [emailStatus, setEmailStatus] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [budgetBreakdown, setBudgetBreakdown] = useState<BudgetResult | null>(null);
  const [routeInsights, setRouteInsights] = useState<RouteInsights | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [customDestinations, setCustomDestinations] = useState<string[]>([]);
  const [newDestination, setNewDestination] = useState('');
  const [currency, setCurrency] = useState<Currency>('USD');
  // Who is travelling and why: the plan's pace, day trips, evening spots and advice follow them.
  const [travellers, setTravellers] = useState<Travellers | undefined>(undefined);
  const [purpose, setPurpose] = useState<TripPurpose>('holiday');
  // MSJ-488: once the visitor picks here, the saved profile no longer overrides it.
  const pickedTravellers = useRef(false);
  const pickedPurpose = useRef(false);
  const fx = useFx();
  const [splitOpen, setSplitOpen] = useState(false);
  useEffect(() => { void loadRates(); }, []);

  useEffect(() => {
    const initial = calculateInitialBudget(duration, budget, selectedInterests, currency);
    setBudgetBreakdown(initial);
  }, [duration, budget, selectedInterests, currency, fx.live]);

  useEffect(() => {
    if (result?.itinerary) {
      const insights = calculateRouteInsights(result.itinerary);
      setRouteInsights(insights);
    }
  }, [result]);

  const updateBreakdown = (key: keyof BudgetResult['breakdown'], value: number) => {
    if (!budgetBreakdown) return;
    const newBreakdown = { ...budgetBreakdown.breakdown, [key]: value };
    const newTotal = (Object.values(newBreakdown) as number[]).reduce((a, b) => a + b, 0);
    setBudgetBreakdown({ total: newTotal, breakdown: newBreakdown });
  };

  const updateRouteInsights = (key: keyof RouteInsights, value: number) => {
    if (!routeInsights) return;
    setRouteInsights({ ...routeInsights, [key]: value });
  };

  const { currentUser } = useAuth();
  const cities = useCities();
  // What the Experiences page can show, so day links only point at pages that list something.
  const catalog = useMemo(() => buildCatalog(cities), [cities]);

  const roadmapCities = cities.filter(c => roadmap.includes(c.id));

  // /planner?dest=<slug> (from "Plan a trip to <Name>"): start the roadmap with that destination.
  const [destParam] = useState(() => new URLSearchParams(window.location.search).get('dest'));
  const fromDest = destParam ? cities.find((c) => citySlug(c) === destParam) : undefined;
  useEffect(() => {
    if (!fromDest || roadmap.includes(fromDest.id)) return;
    setCustomDestinations((prev) => (prev.includes(fromDest.name) ? prev : [fromDest.name, ...prev]));
  }, [fromDest, roadmap]);
  const allRoadmapNames = [
    ...roadmapCities.map(c => c.name),
    ...customDestinations
  ];

  const addCustomDestination = (name?: string) => {
    const destToAdd = name || newDestination.trim();
    if (destToAdd && !allRoadmapNames.includes(destToAdd)) {
      setCustomDestinations(prev => [...prev, destToAdd]);
      setNewDestination('');
      onShowNotification?.(ft('planner.destAdded', { city: destToAdd }), "success");
    }
  };

  const removeCustomDestination = (name: string) => {
    setCustomDestinations(prev => prev.filter(d => d !== name));
    onShowNotification?.(ft('planner.destRemoved', { city: name }), "info");
  };

  const toggleInterest = (name: string) => {
    setSelectedInterests(prev => 
      prev.includes(name) ? prev.filter(i => i !== name) : [...prev, name]
    );
  };

  // MSJ-310: suggested settings by role, applied at once (it used to show a fake AI analysis step; CLAUDE.md rule 6).
  // (CLAUDE.md rule 6: no pretend AI).
  const handleMagicFill = () => {
    {
      if (currentUser?.role === 'finance_manager' || currentUser?.role === 'travel_manager') {
        setDuration(3);
        setBudget('moderate');
        setStyle('business');
        setIsBusinessTrip(true);
        setBusinessHours(2);
        setSelectedInterests(['Architecture', 'Food']);
      } else {
        setDuration(10);
        setBudget('luxury');
        setStyle('relaxation');
        setIsBusinessTrip(false);
        setSelectedInterests(['Nature', 'Food', 'History']);
      }
      onShowNotification?.(t('planner.suggestedDone'), "success");
    }
  };

  const handleShare = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(itineraryToText(result));
      onShowNotification?.(t('planner.copied'), "success");
      dataService.saveAuditLog({ action: 'ITINERARY_SHARED', details: `Shared itinerary: ${result.title}`, status: 'success' });
    } catch {
      onShowNotification?.(t('planner.copyFailed'), "error");
    }
  };

  const suggestedCities = cities.filter(city => 
    !allRoadmapNames.includes(city.name) && 
    (newDestination ? city.name.toLowerCase().includes(newDestination.toLowerCase()) : false)
  ).slice(0, 5);

  // Start from the traveller's saved preferences (profile), once.
  const profile = currentUser?.profile;
  useEffect(() => {
    if (profile?.travelStyle) setStyle(profile.travelStyle);
    if (profile?.budgetLevel) setBudget(profile.budgetLevel);
    // MSJ-488: who travels and why, unless the visitor already picked them in the planner.
    if (profile?.travelParty && !pickedTravellers.current) setTravellers(profile.travelParty);
    if (profile?.tripReason && !pickedPurpose.current) setPurpose(profile.tripReason);
    // Saved interests that match the planner's categories, unless the traveller already picked some.
    const saved = (profile?.interests ?? []).filter((i) => CATEGORIES.some((c) => c.name === i));
    if (saved.length) setSelectedInterests((cur) => (cur.length ? cur : saved));
  }, [profile?.travelStyle, profile?.budgetLevel, profile?.interests, profile?.travelParty, profile?.tripReason]);

  /** MSJ-238: quick paths pass their choices directly (state updates arrive after this call). */
  type GenOverrides = { duration?: number; style?: Style; interests?: string[]; cities?: string[]; entry?: string };
  const handleGenerate = async (over: GenOverrides = {}) => {
    setLoading(true);
    setResult(null);
    setSaveStatus('idle');
    setEmailStatus('idle');
    try {
      const useStyle = over.style ?? style;
      const useInterests = over.interests ?? selectedInterests;
      const { data, notice } = await aiService.generateItinerary({
        duration: over.duration ?? duration,
        // No interest picked: plan from the travel style instead of refusing.
        interests: useInterests.length ? useInterests : [STYLE_INTEREST[useStyle]],
        budget,
        season,
        travellers,
        purpose,
        roadmapCities: over.cities ?? (includeRoadmap ? allRoadmapNames : []),
        style: useStyle,
        isBusinessTrip,
        businessHours,
        language: lang,
      });
      setResult(data);
      setYouthMood(over.entry?.startsWith('mood:y-') ? over.entry.slice(5) : null);
      rememberItinerary(data);
      // entry: how the trip was started (form, build_now, mood:<id>, trip:<id>, surprise), for the decide-fast goal.
      track('itinerary_generated', { days: over.duration ?? duration, style: useStyle, source: notice ? 'guide' : 'ai', entry: over.entry ?? 'form' });
      // Bring the plan into view and say it is ready (screen readers hear the status).
      setReadyNote(true);
      requestAnimationFrame(() => resultRef.current?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }));
      if (notice) onShowNotification?.(notice, "info");
    } catch (error) {
      console.error(error);
      onShowNotification?.(t('planner.genFailed'), "error");
    } finally {
      setLoading(false);
    }
  };

  // ---------- MSJ-238/239/241: one-tap paths ----------
  const resultRef = useRef<HTMLDivElement>(null);
  const [readyNote, setReadyNote] = useState(false);
  // The long form is folded away; it opens when the visitor arrives with a destination to edit,
  // or with ?edit=1 (MSJ-440: "Customize this trip" on the home sample, form pre-filled by ?trip=).
  const [showCustom, setShowCustom] = useState(() => {
    const q = new URLSearchParams(window.location.search);
    return q.get('edit') === '1' || (Boolean(destParam) && q.get('go') !== '1');
  });
  const quickMood = (m: Mood) => {
    setStyle(m.style); setSelectedInterests(m.interests);
    void handleGenerate({ style: m.style, interests: m.interests, cities: [], entry: `mood:${m.id}` });
  };
  const quickTrip = (trip: ReadyTrip) => {
    setDuration(trip.days); setStyle(trip.style); setSelectedInterests(trip.interests); setCustomDestinations(trip.cities);
    void handleGenerate({ duration: trip.days, style: trip.style, interests: trip.interests, cities: trip.cities, entry: `trip:${trip.id}` });
  };
  const quickCity = (c: City) => {
    setCustomDestinations([c.name]);
    void handleGenerate({ cities: [c.name], entry: 'surprise' });
  };
  // /planner?trip=<id> or ?mood=<id> (from the home page): build that trip straight away, once.
  const [quickParam] = useState(() => {
    const q = new URLSearchParams(window.location.search);
    // MSJ-415: ?cities=<slug,slug>&days=<n> (from a travel guide or a shared link) builds that trip.
    // ?guide=<slug> ("Load This Itinerary Into Trip Planner") is the guide's cities and length, built at once.
    const plan = guidePlan(q.get('guide'));
    const days = plan?.days ?? Number(q.get('days'));
    return {
      trip: readyTrip(q.get('trip')), mood: moodById(q.get('mood')), go: q.get('go') === '1' || Boolean(plan),
      cities: plan?.cities ?? (q.get('cities') ?? '').split(',').filter(Boolean), days: Number.isFinite(days) && days >= 1 && days <= 30 ? Math.round(days) : undefined,
    };
  });
  const autoRan = useRef(false);
  useEffect(() => {
    if (autoRan.current || !cities.length) return;
    if (quickParam.trip) { autoRan.current = true; quickTrip(quickParam.trip); }
    else if (quickParam.mood) { autoRan.current = true; quickMood(quickParam.mood); }
    else if (quickParam.go && quickParam.cities.length) {
      autoRan.current = true;
      const names = quickParam.cities.map((slug) => cities.find((c) => citySlug(c) === slug)?.name).filter((n): n is string => Boolean(n));
      if (quickParam.days) setDuration(quickParam.days);
      void handleGenerate({ cities: names.length ? names : undefined, duration: quickParam.days, entry: 'guide' });
    }
    else if (quickParam.go) {
      autoRan.current = true;
      // ?dest=<slug>&go=1 (Surprise me on home) or ?go=1 (Build my trip now on home).
      if (fromDest) void handleGenerate({ cities: [fromDest.name], entry: 'surprise' });
      else void handleGenerate({ entry: 'build_now' });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cities.length]);

  // MSJ-343: story card for trips started from a youth mood (flag `youth`).
  const [youthMood, setYouthMood] = useState<string | null>(null);
  const [storyBusy, setStoryBusy] = useState(false);
  const handleStory = async () => {
    if (!result) return;
    setStoryBusy(true);
    try {
      const days = new Set(result.itinerary.map((d) => d.day)).size;
      const blob = await drawStoryCard(result, { headline: t('postcard.headline', { n: String(days) }), brand: 'moroccoaitour.com', dayWord: t('quick.day') }, youthMood);
      const how = await sharePostcard(blob, `morocco-story-${days}-days.jpg`, t('postcard.shareText'), 'https://moroccoaitour.com/planner');
      track('youth_share', { mood: youthMood ?? '', how });
      if (how === 'downloaded') onShowNotification?.(t('youth.story.downloaded'), 'success');
    } catch (e) {
      console.error(e);
      onShowNotification?.(t('postcard.failed'), 'error');
    } finally {
      setStoryBusy(false);
    }
  };

  // MSJ-244: draw the postcard in the browser, then share it (Web Share) or download it.
  const [postcardBusy, setPostcardBusy] = useState(false);
  const handlePostcard = async () => {
    if (!result) return;
    setPostcardBusy(true);
    try {
      const days = new Set(result.itinerary.map((d) => d.day)).size;
      const blob = await drawPostcard(result, { headline: t('postcard.headline', { n: String(days) }), brand: 'moroccoaitour.com', dayWord: t('quick.day') });
      const how = await sharePostcard(blob, `morocco-${days}-days.jpg`, t('postcard.shareText'), 'https://moroccoaitour.com/planner');
      if (how === 'downloaded') onShowNotification?.(t('postcard.downloaded'), 'success');
    } catch (e) {
      console.error(e);
      onShowNotification?.(t('postcard.failed'), 'error');
    } finally {
      setPostcardBusy(false);
    }
  };

  const handleSave = async () => {
    if (!result || !currentUser) return;
    setSaveStatus('saving');
    try {
      await dataService.saveItinerary({ ...result, style, isBusinessTrip, businessHours });
      track('itinerary_saved', { days: result.itinerary.length });
      await dataService.saveAuditLog({ action: 'ITINERARY_SAVED', details: `Saved itinerary: ${result.title}`, status: 'success' });
      setSaveStatus('saved');
    } catch (error) {
      console.error(error);
      onShowNotification?.(t('planner.saveFailed'), "error");
      setSaveStatus('idle');
    }
  };

  /** Opens the traveller's own email app with the itinerary (no server-side email yet). */
  const handleSendEmail = () => {
    if (!result || !currentUser) return;
    const body = itineraryToText(result).slice(0, 1800);
    window.location.href = `mailto:${encodeURIComponent(currentUser.email)}?subject=${encodeURIComponent(result.title)}&body=${encodeURIComponent(body)}`;
    setEmailStatus('sent');
  };

  const getCityWeather = (cityName: string) => findCity(cityName)?.climate;


  const filteredItinerary = result?.itinerary ? filterItinerary(result.itinerary, searchQuery) : [];

  const polylinePositions = result?.itinerary
    .map(item => item.coordinates ? [item.coordinates.lat, item.coordinates.lng] as [number, number] : null)
    .filter((pos): pos is [number, number] => pos !== null) || [];

  const handleResearchLocation = (location: string) => {
    const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(location + ' Morocco tourism attractions')}`;
    window.open(searchUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="max-w-6xl mx-auto py-12 px-4">
      <div className="text-center mb-10 relative">
        <h2 className="text-4xl font-bold font-serif mb-4 text-slate-900">{t(aiKey('planner.title', AI_ENABLED))}</h2>
        <p className="text-slate-600 mb-6">{t(aiKey('planner.subtitle', AI_ENABLED))}</p>
        {fromDest && (
          <p role="status" className="mx-auto mb-6 inline-flex items-center gap-2 rounded-full border border-gold/20 bg-gold/5 px-4 py-2 text-sm font-semibold text-gold-deep">
            <MapPin className="h-4 w-4" aria-hidden="true" />
            {t('planner.fromDest', { name: fromDest.name })}
          </p>
        )}
        
        <div className="flex flex-wrap justify-center gap-4">
          {onNavigateToSpend && (
            <button 
              onClick={onNavigateToSpend}
              className="inline-flex items-center gap-2 px-6 py-3 bg-slate-900 text-white rounded-2xl font-bold text-sm hover:bg-gold transition-all shadow-xl shadow-slate-900/10"
            >
              <DollarSign className="w-4 h-4 text-gold" />
              {t('planner.manageSpend')}
            </button>
          )}
          
          <button
            onClick={handleMagicFill}
            className="btn-secondary"
          >
            <Wand2 className="w-4 h-4" aria-hidden="true" />
            {t('planner.suggested')}
          </button>
        </div>
      </div>

      <div className="mb-6">
        <QuickStart headingLevel="h2" busy={loading} onMood={quickMood} onTrip={quickTrip} onBuildNow={() => void handleGenerate({ entry: 'build_now' })} onPlanCity={quickCity} />
      </div>
      <p role="status" className="sr-only">{readyNote && result ? t('quick.ready') : ''}</p>
      {result && (
        <div className="mb-6 grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl bg-white border border-slate-100 p-4"><PassportStamps compact /></div>
          <DarijaCard />
        </div>
      )}

      <div className="mb-12">
        <button
          type="button"
          aria-expanded={showCustom}
          aria-controls="planner-custom"
          onClick={() => setShowCustom((v) => !v)}
          className="min-h-[44px] inline-flex items-center gap-2 px-4 rounded-xl font-bold text-gold-deep hover:bg-ivoire"
        >
          {showCustom ? t('quick.hideCustom') : t('quick.customise')}
          <span aria-hidden="true" className={`transition-transform ${showCustom ? 'rotate-180' : ''}`}>▾</span>
        </button>
      <div id="planner-custom" hidden={!showCustom} className="bg-white rounded-3xl shadow-xl p-8 border border-slate-100 mt-3">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div>
            <label htmlFor="planner-duration" className="block text-sm font-semibold text-slate-700 mb-2">{t('planner.duration')}</label>
            <input 
              id="planner-duration"
              aria-valuetext={t('planner.days', { n: String(duration) })}
              type="range" min="1" max="14" 
              value={duration} 
              onChange={(e) => setDuration(parseInt(e.target.value))}
              className="w-full accent-gold mb-2"
            />
            <div className="text-end text-gold font-bold" aria-hidden="true">{t('planner.days', { n: String(duration) })}</div>
            <label htmlFor="trip-start-date" className="block text-sm font-semibold text-slate-700 mt-4 mb-2">{t('planner.startDate')}</label>
            <input id="trip-start-date" type="date" value={startDate} onChange={(e) => { setStartDate(e.target.value); setTripStartDate(e.target.value); }} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">{t('planner.budget')}</label>
            <div className="flex gap-2">
              {(['backpacker', 'moderate', 'luxury'] as const).map((b) => (
                <button
                  key={b}
                  onClick={() => setBudget(b)}
                  aria-pressed={budget === b}
                  className={`flex-1 py-2 rounded-xl border text-sm transition-all ${
                    budget === b 
                      ? 'bg-gold border-gold text-white shadow-md' 
                      : 'bg-white border-slate-200 text-slate-600 hover:border-gold/40'
                  }`}
                >
                  {t(`planner.budget.${b}`)}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">{t('planner.travellers')}</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {TRAVEL_PARTIES.map((w) => (
                <button
                  key={w}
                  onClick={() => { pickedTravellers.current = true; setTravellers((cur) => (cur === w ? undefined : w)); }}
                  aria-pressed={travellers === w}
                  className={`py-2 rounded-xl border text-sm transition-all ${
                    travellers === w ? 'bg-gold border-gold text-white shadow-md' : 'bg-white border-slate-200 text-slate-600 hover:border-gold/40'
                  }`}
                >
                  {t(`planner.travellers.${w}` as Key)}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">{t('planner.purpose')}</label>
            <div className="flex flex-wrap gap-2">
              {TRIP_REASONS.map((g) => (
                <button
                  key={g}
                  onClick={() => { pickedPurpose.current = true; setPurpose(g); }}
                  aria-pressed={purpose === g}
                  className={`flex-1 py-2 px-3 rounded-xl border text-sm transition-all ${
                    purpose === g ? 'bg-gold border-gold text-white shadow-md' : 'bg-white border-slate-200 text-slate-600 hover:border-gold/40'
                  }`}
                >
                  {t(`planner.purpose.${g}` as Key)}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-8">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-3">{t('planner.style')}</label>
            <div className="grid grid-cols-2 gap-3">
              {TRAVEL_STYLES.map((s) => (
                <button
                  key={s.id}
                  onClick={() => {
                    setStyle(s.id as typeof style);
                    if (s.id === 'business') setIsBusinessTrip(true);
                    else setIsBusinessTrip(false);
                  }}
                  className={`flex items-center gap-3 p-3 rounded-2xl border transition-all text-left ${
                    style === s.id 
                      ? 'bg-white border-gold shadow-md ring-1 ring-gold/20' 
                      : 'bg-slate-50 border-slate-100 text-slate-500 hover:bg-white hover:border-slate-300'
                  }`}
                >
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${s.bg} ${s.color}`}>
                    <s.icon className="w-4 h-4" />
                  </div>
                  <span className="text-xs font-bold">{t(`planner.style.${s.id}` as Key)}</span>
                </button>
              ))}
            </div>
          </div>
          
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-3">{t('planner.interests')}</label>
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.name}
                  onClick={() => toggleInterest(cat.name)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-full border transition-all ${
                    selectedInterests.includes(cat.name)
                      ? 'bg-cedar border-cedar text-white shadow-md'
                      : 'bg-slate-50 border-slate-100 text-slate-600 hover:bg-white hover:border-slate-300'
                  }`}
                >
                  <span className="text-xs">{cat.icon}</span>
                  <span className="text-xs font-medium">{cat.name}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {isBusinessTrip && (
          <motion.div 
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            className="mt-8 p-6 bg-slate-900 rounded-3xl text-white"
          >
            <div className="flex items-center gap-3 mb-4">
              <Briefcase className="w-5 h-5 text-gold" />
              <h4 className="font-bold">{t('planner.bizOptions')}</h4>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label htmlFor="planner-hours" className="block text-xs font-bold text-white/60 uppercase tracking-widest mb-2">{t('planner.bizHoursLabel')}</label>
                <input 
                  id="planner-hours"
                  aria-valuetext={t('planner.hours', { n: String(businessHours) })}
                  type="range" min="1" max="8" 
                  value={businessHours} 
                  onChange={(e) => setBusinessHours(parseInt(e.target.value))}
                  className="w-full accent-gold mb-2"
                />
                <div className="text-end text-gold-soft font-bold" aria-hidden="true">{t('planner.hours', { n: String(businessHours) })}</div>
              </div>
              <div className="flex flex-col gap-4">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-white/10 rounded-2xl flex items-center justify-center text-gold">
                    <Clock className="w-6 h-6" />
                  </div>
                  <p className="text-xs text-white/60 leading-relaxed">
                    {t('planner.bizNote')}
                  </p>
                </div>
                {onNavigateToSpend && (
                  <button 
                    onClick={onNavigateToSpend}
                    className="flex items-center justify-center gap-2 w-full py-3 bg-gold text-slate-900 rounded-xl font-bold text-xs hover:bg-white transition-all shadow-lg shadow-gold/10"
                  >
                    <DollarSign className="w-4 h-4" /> {t('planner.manageSpend')}
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        )}

        {(roadmap.length > 0 || customDestinations.length > 0 || true) && (
          <div className="mt-8 pt-8 border-t border-slate-50">
            <div className="flex items-center justify-between mb-4">
              <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                <Navigation className="w-4 h-4 text-gold" />
                {t('planner.roadmapTitle')}
              </label>
              <button 
                onClick={() => setIncludeRoadmap(!includeRoadmap)}
                className={`text-xs font-bold px-3 py-1 rounded-lg transition-all ${
                  includeRoadmap ? 'bg-gold/10 text-gold-deep' : 'bg-slate-100 text-slate-400'
                }`}
              >
                {includeRoadmap ? 'Included' : 'Excluded'}
              </button>
            </div>

            <div className="flex flex-col gap-4">
              <div className="flex gap-2 relative">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                  <input 
                    type="text"
                    placeholder={t('planner.addPh')}
                    value={newDestination}
                    onChange={(e) => setNewDestination(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && addCustomDestination()}
                    className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-100 rounded-xl text-xs focus:ring-2 focus:ring-gold/20 focus:border-gold outline-none transition-all"
                  />
                  
                  <AnimatePresence>
                    {suggestedCities.length > 0 && (
                      <motion.div 
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        className="absolute left-0 right-0 top-full mt-1 bg-white rounded-xl shadow-xl border border-slate-100 z-[1001] overflow-hidden"
                      >
                        {suggestedCities.map(city => (
                          <button
                            key={city.id}
                            onClick={() => addCustomDestination(city.name)}
                            className="w-full px-4 py-2 text-left text-xs hover:bg-slate-50 flex items-center gap-2 transition-colors"
                          >
                            <MapPin className="w-3 h-3 text-gold" />
                            <span className="font-medium text-slate-700">{city.name}</span>
                            <span className="text-[10px] text-slate-400 ml-auto">{cityCategoryLabel(city.category, lang)}</span>
                          </button>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
                <button
                  onClick={() => addCustomDestination()}
                  disabled={!newDestination.trim()}
                  className="px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-bold hover:bg-gold transition-all disabled:opacity-50 flex items-center gap-2"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                {roadmapCities.map(city => (
                  <div key={city.id} className="flex items-center gap-2 px-3 py-1.5 bg-slate-50 rounded-xl border border-slate-100 text-xs font-medium text-slate-600">
                    <MapPin className="w-3 h-3 text-red-400" />
                    {city.name}
                  </div>
                ))}
                {customDestinations.map(dest => (
                  <div key={dest} className="flex items-center gap-2 px-3 py-1.5 bg-gold/5 rounded-xl border border-gold/10 text-xs font-medium text-gold-deep group">
                    <MapPin className="w-3 h-3" />
                    {dest}
                    <button 
                      type="button"
                      aria-label={t('planner.remove', { name: dest })}
                      onClick={() => removeCustomDestination(dest)}
                      className="ml-1 text-slate-400 hover:text-red-500 transition-colors"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
            
            <p className="text-[10px] text-slate-500 mt-2 italic">
              * These destinations will be prioritized in your generated itinerary.
            </p>
          </div>
        )}

        {budgetBreakdown && (
          <div className="mt-10 p-8 bg-slate-50 rounded-[32px] border border-slate-100">
            <div className="flex flex-col md:flex-row md:items-center justify-between mb-6 gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-gold/10 rounded-xl flex items-center justify-center text-gold-deep">
                  <DollarSign className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="font-bold text-slate-900">{t('planner.budgetTitle')}</h4>
                  <p className="text-xs text-slate-500">{t('planner.budgetHint')}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {fx.live
                      ? <>{ptx('fx.live')} <a href="https://www.exchangerate-api.com" target="_blank" rel="noopener noreferrer" className="underline hover:text-gold-deep">Rates By Exchange Rate API</a>{fx.updated ? ptx('fx.updated', { date: new Date(fx.updated).toLocaleDateString(lang) }) : ''}</>
                      : ptx('fx.approx')}
                  </p>
                  <button type="button" onClick={() => setSplitOpen(true)} className="mt-1 inline-flex items-center min-h-[44px] text-xs font-bold text-gold-deep underline hover:no-underline">{t('planner.splitCosts')}</button>
                  <SplitCostsDialog open={splitOpen} onClose={() => setSplitOpen(false)} currency={currency} />
                </div>
              </div>
              <div className="flex items-center gap-4">
                <select 
                  aria-label={t('planner.currency')}
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as Currency)}
                  className="px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:ring-2 focus:ring-gold/20 outline-none transition-all"
                >
                  <option value="USD">USD ($)</option>
                  <option value="EUR">EUR (€)</option>
                  <option value="MAD">MAD (DH)</option>
                </select>
                <div className="text-2xl font-bold text-slate-900">
                  {currency === 'USD' ? '$' : currency === 'EUR' ? '€' : 'DH '}{budgetBreakdown.total}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {[
                { key: 'accommodation', label: ptx('budget.stay'), icon: Bed, color: 'text-blue-500', bg: 'bg-blue-50' },
                { key: 'food', label: ptx('budget.food'), icon: Utensils, color: 'text-orange-500', bg: 'bg-orange-50' },
                { key: 'activities', label: ptx('budget.activities'), icon: Sparkles, color: 'text-purple-500', bg: 'bg-purple-50' },
                { key: 'transport', label: ptx('budget.transport'), icon: Car, color: 'text-emerald-500', bg: 'bg-emerald-50' },
              ].map((item) => (
                <div key={item.key} className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm">
                  <div className="flex items-center gap-2 mb-3">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${item.bg} ${item.color}`}>
                      <item.icon className="w-4 h-4" />
                    </div>
                    <span className="text-xs font-bold text-slate-700">{item.label}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-slate-400 text-sm">{currency === 'USD' ? '$' : currency === 'EUR' ? '€' : 'DH'}</span>
                    <input 
                      type="number"
                      aria-label={item.label}
                      value={budgetBreakdown.breakdown[item.key as keyof BudgetResult['breakdown']]}
                      onChange={(e) => updateBreakdown(item.key as keyof BudgetResult['breakdown'], parseInt(e.target.value) || 0)}
                      className="w-full text-lg font-bold text-slate-900 bg-transparent border-none focus:ring-0 p-0"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <button
          onClick={() => void handleGenerate()}
          disabled={loading}
          className="w-full mt-10 bg-gold hover:bg-cedar text-white py-4 rounded-2xl font-bold text-lg shadow-lg hover:shadow-gold/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
        >
          {loading ? (
            <><div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> {t('planner.crafting')}</>
          ) : (
            <>{t('planner.generate')}</>
          )}
        </button>
      </div>
      </div>

      {result && (
        <div ref={resultRef} className="scroll-mt-24 grid grid-cols-1 lg:grid-cols-3 gap-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
          <div className="lg:col-span-2">
            <div className="bg-white rounded-3xl shadow-xl overflow-hidden border border-slate-100">
              <div className="bg-gold p-8 text-white">
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="text-3xl font-serif font-bold mb-2">{result.title}</h3>
                    <p className="leading-relaxed max-w-2xl">{result.summary}</p>
                  </div>
                  <div className="flex flex-col gap-2">
                    <div className="bg-black/25 px-4 py-2 rounded-2xl text-sm font-bold capitalize text-center">
                      {t(`map.season.${season}` as Key)}
                    </div>
                    <div className="bg-black/25 px-4 py-2 rounded-2xl text-sm font-bold capitalize text-center">
                      {t(`planner.style.${style}` as Key)}
                    </div>
                  </div>
                </div>
                
                {(
                  <div className="mt-8 flex flex-wrap gap-3">
                    {currentUser ? (<>
                    <button 
                      onClick={handleSave}
                      disabled={saveStatus !== 'idle'}
                      className="flex items-center gap-2 px-5 py-2.5 bg-white text-slate-900 rounded-xl text-sm font-bold hover:bg-slate-50 transition-all disabled:opacity-50"
                    >
                      {saveStatus === 'saving' ? <Loader2 className="w-4 h-4 animate-spin" /> : saveStatus === 'saved' ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : <Save className="w-4 h-4" />}
                      {saveStatus === 'saved' ? t('planner.saved') : t('planner.save')}
                    </button>
                    <button 
                      onClick={handleSendEmail}
                      disabled={emailStatus !== 'idle'}
                      className="flex items-center gap-2 px-5 py-2.5 bg-slate-900 text-white rounded-xl text-sm font-bold hover:bg-black transition-all disabled:opacity-50"
                    >
                      {emailStatus === 'sending' ? <Loader2 className="w-4 h-4 animate-spin" /> : emailStatus === 'sent' ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : <Send className="w-4 h-4" />}
                      {emailStatus === 'sent' ? t('planner.emailed') : t('planner.email')}
                    </button>
                    </>) : (
                      <p className="w-full text-sm text-white">{t('planner.signInToSave')}</p>
                    )}
                    <button 
                      onClick={handleShare}
                      className="flex items-center gap-2 px-5 py-2.5 bg-white text-slate-900 rounded-xl text-sm font-bold hover:bg-slate-50 transition-all"
                    >
                      <Share2 className="w-4 h-4" />
                      {t('planner.share')}
                    </button>
                    {/* MSJ-244: the itinerary as a postcard image to send to friends. */}
                    <button
                      type="button"
                      onClick={() => void handlePostcard()}
                      disabled={postcardBusy}
                      className="flex items-center gap-2 px-5 py-2.5 bg-white text-gold-deep rounded-xl text-sm font-bold hover:bg-ivoire transition-all disabled:opacity-60"
                    >
                      <Mail className="w-4 h-4" aria-hidden="true" />
                      {postcardBusy ? t('postcard.making') : t('postcard.share')}
                    </button>
                    {featureOn('youth') && youthMood && (
                      <button
                        type="button"
                        onClick={() => void handleStory()}
                        disabled={storyBusy}
                        className="flex items-center gap-2 px-5 py-2.5 bg-white text-gold-deep rounded-xl text-sm font-bold hover:bg-ivoire transition-all disabled:opacity-60"
                      >
                        <Smartphone className="w-4 h-4" aria-hidden="true" />
                        {storyBusy ? t('postcard.making') : t('youth.story.share')}
                      </button>
                    )}
                  </div>
                )}
              </div>
              <div className="p-8">
                <div className="mb-8 flex items-center gap-4">
                  <div className="relative flex-1">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input 
                      type="text"
                      placeholder={t('planner.searchPh')}
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-100 rounded-2xl text-sm focus:ring-2 focus:ring-gold/20 focus:border-gold outline-none transition-all"
                    />
                  </div>
                </div>

                <div className="space-y-8">
                  {filteredItinerary.map((item: ItineraryItem) => {
                    const weather = getCityWeather(item.location);
                    const seasonWeather = weather ? weather[season] : null;
                    // MSJ-384: the stage's city opens its page and offers its stays and restaurants.
                    const stageCity = cityForStage(item.location, cities);

                    return (
                      <div key={item.day} className="flex gap-6">
                        <div className="flex flex-col items-center">
                          <div className="w-10 h-10 rounded-full bg-cedar text-white flex items-center justify-center font-bold text-sm shrink-0 shadow-md">
                            {item.day}
                          </div>
                          <div className="w-px flex-1 bg-slate-100 mt-2" />
                        </div>
                        <div className="pb-4 flex-1">
                          <div className="flex justify-between items-start mb-3">
                            <div className="flex items-center gap-3">
                              <h4 className="text-lg font-bold text-slate-900">{stageCity ? <StageCity city={stageCity} label={item.location} /> : item.location}</h4>
                              <button 
                                onClick={() => handleResearchLocation(item.location)}
                                className="p-1.5 bg-slate-50 text-slate-400 hover:text-gold hover:bg-gold/10 rounded-lg transition-all"
                                title={t('planner.research')}
                                aria-label={`${t('planner.research')}: ${item.location}`}
                                type="button"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            {seasonWeather && (
                              <div className="flex gap-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                                <div className="flex items-center gap-1">
                                  <Thermometer className="w-3 h-3 text-marrakech" />
                                  {seasonWeather.high}° / {seasonWeather.low}°
                                </div>
                                <div className="flex items-center gap-1">
                                  <CloudRain className="w-3 h-3 text-cedar" />
                                  {rainDaysLabel(seasonWeather.rain_days, lang)}
                                </div>
                              </div>
                            )}
                          </div>
                          
                          {(cityHasListings(catalog, item.location, 'riads') || cityHasListings(catalog, item.location)) && (
                            <div className="flex flex-wrap gap-4 mb-2">
                              {cityHasListings(catalog, item.location, 'riads') && (
                                <a href={buildExploreUrl(item.location)} onClick={() => addTripCity(item.location)} className="text-xs font-bold text-cedar hover:underline">{t('planner.browseRiads', { city: item.location })}</a>
                              )}
                              {cityHasListings(catalog, item.location) && (
                                <a href={buildExploreUrl(item.location, item.day)} onClick={() => addTripCity(item.location)} className="text-xs font-bold text-cedar hover:underline">{t('planner.addExperiences', { n: String(item.day) })}{dayToDate(startDate, item.day) ? ` (${dayToDate(startDate, item.day)})` : ''}</a>
                              )}
                            </div>
                          )}
                          <div className="flex flex-wrap gap-4 mb-4">
                            {item.commuteTime && (
                              <div className="flex items-center gap-2 text-xs text-slate-500 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-100">
                                <Clock className="w-3.5 h-3.5 text-blue-500" />
                                <span className="font-medium">{ptx('card.commute', { time: item.commuteTime })}</span>
                              </div>
                            )}
                          </div>

                          <ul className="space-y-2 mb-6">
                            {item.activities.map((act, i) => (
                              <li key={i} className="flex items-start gap-2 text-slate-600 text-sm">
                                <span className="text-green-600 mt-1">•</span>
                                {act}
                              </li>
                            ))}
                          </ul>
                          <StagePlaces city={stageCity} className="-mt-3 mb-6" />

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                            {item.hotel && (
                              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                                <div className="flex items-center gap-2 mb-2">
                                  <Hotel className="w-4 h-4 text-marrakech" />
                                  <span className="text-xs font-bold uppercase tracking-widest text-slate-600">{ptx('card.stay')}</span>
                                </div>
                                <h5 className="font-bold text-slate-900 text-sm">{item.hotel.name}</h5>
                                <p className="text-[10px] text-slate-500 mt-1">{item.hotel.description}</p>
                                <div className="text-[10px] font-bold text-gold mt-2">{/* MSJ-297: the AI's hotel price is a guess, never a quote. */}{t('price.onRequest')}</div>
                              </div>
                            )}
                            {item.monument && (
                              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                                <div className="flex items-center gap-2 mb-2">
                                  <Landmark className="w-4 h-4 text-blue-500" />
                                  <span className="text-xs font-bold uppercase tracking-widest text-slate-600">{ptx('card.visit')}</span>
                                </div>
                                <h5 className="font-bold text-slate-900 text-sm">{item.monument.name}</h5>
                                <p className="text-[10px] text-slate-500 mt-1">{item.monument.description}</p>
                              </div>
                            )}
                            {item.bar && (
                              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                                <div className="flex items-center gap-2 mb-2">
                                  <Coffee className="w-4 h-4 text-orange-500" />
                                  <span className="text-xs font-bold uppercase tracking-widest text-slate-600">{ptx('card.evening')}</span>
                                </div>
                                <h5 className="font-bold text-slate-900 text-sm">{item.bar.name}</h5>
                                <p className="text-[10px] text-slate-500 mt-1">{item.bar.description}</p>
                              </div>
                            )}
                            {item.event && (
                              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                                <div className="flex items-center gap-2 mb-2">
                                  <CalendarIcon className="w-4 h-4 text-emerald-500" />
                                  <span className="text-xs font-bold uppercase tracking-widest text-slate-600">{ptx('card.event')}</span>
                                </div>
                                <h5 className="font-bold text-slate-900 text-sm">{item.event.name}</h5>
                                <p className="text-[10px] text-slate-500 mt-1">{item.event.description}</p>
                                <div className="text-[10px] font-bold text-emerald-600 mt-2">{item.event.time}</div>
                              </div>
                            )}
                          </div>

                          {item.tips?.trim() && (
                            <div className="bg-blue-50 border border-blue-100 rounded-xl p-3 text-xs text-blue-700 flex gap-2">
                              <Lightbulb className="w-4 h-4 shrink-0" aria-hidden="true" />
                              <span className="font-bold">{t('planner.proTip')}</span>
                              <span>{item.tips}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-12 pt-8 border-t border-slate-100">
                  <h4 className="text-xl font-bold font-serif mb-4 flex items-center gap-2">
                    <Landmark className="w-6 h-6 text-gold-deep" aria-hidden="true" /> {t('planner.insights')}
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {result.culturalAdvice.map((advice, i) => (
                      <div key={i} className="flex items-start gap-3 p-4 bg-marrakech/5 rounded-2xl border border-marrakech/10">
                        <div className="text-marrakech font-bold">•</div>
                        <p className="text-slate-700 text-sm leading-relaxed">{advice}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-1">
            <div className="sticky top-24 space-y-6">
              <div className="bg-white rounded-[32px] shadow-xl overflow-hidden border border-slate-100 h-[500px] relative z-0">
                <div className="absolute top-4 left-4 z-[1000] bg-white/90 backdrop-blur-md px-4 py-2 rounded-2xl shadow-lg border border-slate-100 flex items-center gap-2">
                  <Navigation className="w-4 h-4 text-gold" />
                  <span className="text-xs font-bold text-slate-900">{t('planner.routeMap')}</span>
                </div>
                <MapContainer 
                  center={MOROCCO_CENTER} 
                  zoom={MOROCCO_ZOOM} 
                  style={{ height: '100%', width: '100%' }}
                  scrollWheelZoom={false}
                >
                  <BaseTiles />
                  <FitToPoints points={polylinePositions} />
                  {/* MSJ-242: the route draws itself; numbered stop pins drop in along it. */}
                  <StopPins stops={stopsFrom(result.itinerary)} dayWord={t('quick.day')} />
                  <DrawnRoute key={result.title + result.itinerary.length} stops={stopsFrom(result.itinerary)} />
                </MapContainer>
              </div>

              <div className="bg-slate-900 rounded-[32px] p-8 text-white">
                <h4 className="text-xl font-serif font-bold mb-4">{t('planner.routeTitle')}</h4>
                <dl className="space-y-4">
                  <div className="flex justify-between items-center p-3 bg-white/5 rounded-xl">
                    <dt className="text-sm text-white/75">{t('planner.routeDistance')}</dt>
                    <dd className="text-sm font-bold">{routeInsights ? `~${routeInsights.totalDistance} km` : '–'}</dd>
                  </div>
                  <div className="flex justify-between items-center p-3 bg-white/5 rounded-xl">
                    <dt className="text-sm text-white/75">{t('planner.routeTime')}</dt>
                    <dd className="text-sm font-bold">{routeInsights ? `~${routeInsights.estimatedTravelTime} h` : '–'}</dd>
                  </div>
                  <div className="flex justify-between items-center p-3 bg-white/5 rounded-xl">
                    <dt className="text-sm text-white/75">{t('planner.routeCompact')}</dt>
                    <dd className="flex items-center gap-2">
                      <span className="text-sm font-bold text-gold-soft">{routeInsights ? `${routeInsights.efficiencyScore}%` : '–'}</span>
                      <span className="w-16 h-1.5 bg-white/10 rounded-full overflow-hidden" aria-hidden="true">
                        <span className="block h-full bg-gold" style={{ width: `${routeInsights?.efficiencyScore || 0}%` }} />
                      </span>
                    </dd>
                  </div>
                </dl>
                <p className="text-xs text-white/75 leading-relaxed mt-4">{t('planner.routeNote')}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
