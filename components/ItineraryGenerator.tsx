import { addTripCity, buildExploreUrl, readTripDraft, setTripStartDate, dayToDate } from '../services/tripDraft';

import React, { useState, useEffect } from 'react';
import { generateItinerary } from '../services/geminiService';
import { ItineraryResponse, ItineraryItem, Climate } from '../types';
import { CATEGORIES, POPULAR_CITIES } from '../constants';
import { calculateInitialBudget, BudgetResult, Currency, convertCurrency } from '../services/budgetUtils';
import { calculateRouteInsights, RouteInsights } from '../services/routeUtils';
import { filterItinerary } from '../services/itineraryUtils';
import { 
  Thermometer, CloudRain, Sun, Wind, Map as MapIcon, Clock, DollarSign, 
  Navigation, MapPin, Sparkles, Briefcase, Heart, Compass, History, 
  Send, Save, CheckCircle2, AlertCircle, Loader2, Hotel, Beer, Landmark, Calendar as CalendarIcon, Wand2,
  Utensils, Car, Bed, Route, Search, ExternalLink, Plus, X, Share2
} from 'lucide-react';
import { storageService } from '../services/storageService';
import { dataService } from '../services/dataService';
import { User } from '../types';
import { motion, AnimatePresence } from 'framer-motion';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';

// Fix for default marker icon in Leaflet with React
const DefaultIcon = L.icon({
    iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
    shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
    iconSize: [25, 41],
    iconAnchor: [12, 41]
});

L.Marker.prototype.options.icon = DefaultIcon;

const MapUpdater: React.FC<{ center: [number, number], zoom: number }> = ({ center, zoom }) => {
  const map = useMap();
  useEffect(() => {
    map.setView(center, zoom);
  }, [center, zoom, map]);
  return null;
};

interface ItineraryGeneratorProps {
  roadmap: string[];
  onNavigateToSpend?: () => void;
  onShowNotification?: (message: string, type?: any) => void;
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

export const ItineraryGenerator: React.FC<ItineraryGeneratorProps> = ({ roadmap, onNavigateToSpend, onShowNotification }) => {
  const [duration, setDuration] = useState(7);
  const [startDate, setStartDate] = useState<string>(() => readTripDraft().startDate ?? '');
  const [selectedInterests, setSelectedInterests] = useState<string[]>([]);
  const [budget, setBudget] = useState('moderate');
  const [season, setSeason] = useState<'spring' | 'summer' | 'autumn' | 'winter'>('spring');
  const [style, setStyle] = useState<'adventure' | 'relaxation' | 'culture' | 'business' | 'history' | 'art' | 'coastal' | 'culinary'>('culture');
  const [isBusinessTrip, setIsBusinessTrip] = useState(false);
  const [businessHours, setBusinessHours] = useState(4);
  const [loading, setLoading] = useState(false);
  const [isMagicFilling, setIsMagicFilling] = useState(false);
  const [result, setResult] = useState<ItineraryResponse | null>(null);
  const [mapCenter, setMapCenter] = useState<[number, number]>([31.7917, -7.0926]); // Center of Morocco
  const [mapZoom, setMapZoom] = useState(6);
  const [includeRoadmap, setIncludeRoadmap] = useState(true);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [emailStatus, setEmailStatus] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [budgetBreakdown, setBudgetBreakdown] = useState<BudgetResult | null>(null);
  const [routeInsights, setRouteInsights] = useState<RouteInsights | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [customDestinations, setCustomDestinations] = useState<string[]>([]);
  const [newDestination, setNewDestination] = useState('');
  const [currency, setCurrency] = useState<Currency>('USD');

  useEffect(() => {
    const initial = calculateInitialBudget(duration, budget, selectedInterests, currency);
    setBudgetBreakdown(initial);
  }, [duration, budget, selectedInterests, currency]);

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

  const currentUser = storageService.getCurrentUser();

  const roadmapCities = POPULAR_CITIES.filter(c => roadmap.includes(c.id));
  const allRoadmapNames = [
    ...roadmapCities.map(c => c.name),
    ...customDestinations
  ];

  const addCustomDestination = (name?: string) => {
    const destToAdd = name || newDestination.trim();
    if (destToAdd && !allRoadmapNames.includes(destToAdd)) {
      setCustomDestinations(prev => [...prev, destToAdd]);
      setNewDestination('');
      onShowNotification?.(`Added ${destToAdd} to your roadmap.`, "success");
    }
  };

  const removeCustomDestination = (name: string) => {
    setCustomDestinations(prev => prev.filter(d => d !== name));
    onShowNotification?.(`Removed ${name} from your roadmap.`, "info");
  };

  const toggleInterest = (name: string) => {
    setSelectedInterests(prev => 
      prev.includes(name) ? prev.filter(i => i !== name) : [...prev, name]
    );
  };

  const handleMagicFill = () => {
    setIsMagicFilling(true);
    // Simulate AI analyzing user profile to set smart defaults
    setTimeout(() => {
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
      setIsMagicFilling(false);
      onShowNotification?.("AI has optimized your preferences based on your profile.", "success");
    }, 800);
  };

  const handleShare = () => {
    if (!result) return;
    const shareUrl = `${window.location.origin}/itinerary/${Math.random().toString(36).substr(2, 9)}`;
    navigator.clipboard.writeText(shareUrl);
    onShowNotification?.("Shareable link copied to clipboard!", "success");
    
    dataService.saveAuditLog({
      action: 'ITINERARY_SHARED',
      details: `Shared itinerary: ${result.title}`,
      userId: currentUser?.id || 'anonymous',
      status: 'success'
    });
  };

  const suggestedCities = POPULAR_CITIES.filter(city => 
    !allRoadmapNames.includes(city.name) && 
    (newDestination ? city.name.toLowerCase().includes(newDestination.toLowerCase()) : false)
  ).slice(0, 5);

  const handleGenerate = async () => {
    if (selectedInterests.length === 0 && (!includeRoadmap || roadmap.length === 0)) {
      onShowNotification?.("Please select at least one interest or add cities to your roadmap.", "error");
      return;
    }
    setLoading(true);
    setResult(null);
    setSaveStatus('idle');
    setEmailStatus('idle');
    try {
      const data = await generateItinerary(
        duration, 
        selectedInterests, 
        budget, 
        season,
        includeRoadmap ? allRoadmapNames : [],
        style,
        isBusinessTrip,
        businessHours
      );
      setResult(data);
      
      // Update map center to the first location
      if (data.itinerary.length > 0 && data.itinerary[0].coordinates) {
        setMapCenter([data.itinerary[0].coordinates.lat, data.itinerary[0].coordinates.lng]);
        setMapZoom(7);
      }
    } catch (error) {
      console.error(error);
      onShowNotification?.("Something went wrong generating your itinerary.", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!result || !currentUser) return;
    setSaveStatus('saving');
    
    const savedItinerary = {
      ...result,
      id: Math.random().toString(36).substr(2, 9),
      userId: currentUser.id,
      createdAt: new Date().toISOString(),
      style,
      isBusinessTrip,
      businessHours
    };

    try {
      await dataService.saveItinerary(savedItinerary);
      await dataService.saveAuditLog({
        action: 'ITINERARY_SAVED',
        details: `Saved itinerary: ${result.title}`,
        userId: currentUser.id,
        status: 'success'
      });
      setSaveStatus('saved');
    } catch (error) {
      console.error(error);
      setSaveStatus('idle');
    }
  };

  const handleSendEmail = async () => {
    if (!result || !currentUser) return;
    setEmailStatus('sending');
    
    try {
      await dataService.saveAuditLog({
        action: 'ITINERARY_EMAILED',
        details: `Emailed itinerary: ${result.title} to ${currentUser.email}`,
        userId: currentUser.id,
        status: 'success'
      });
      setEmailStatus('sent');
    } catch (error) {
      console.error(error);
      setEmailStatus('idle');
    }
  };

  const getCityWeather = (cityName: string) => {
    return POPULAR_CITIES.find(c => c.name.toLowerCase() === cityName.toLowerCase() || cityName.toLowerCase().includes(c.name.toLowerCase()))?.climate;
  };

  const filteredItinerary = result?.itinerary ? filterItinerary(result.itinerary, searchQuery) : [];

  const polylinePositions = result?.itinerary
    .map(item => item.coordinates ? [item.coordinates.lat, item.coordinates.lng] as [number, number] : null)
    .filter((pos): pos is [number, number] => pos !== null) || [];

  const handleResearchLocation = (location: string) => {
    const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(location + ' Morocco tourism attractions')}`;
    window.open(searchUrl, '_blank');
  };

  return (
    <div className="max-w-6xl mx-auto py-12 px-4">
      <div className="text-center mb-10 relative">
        <h2 className="text-4xl font-bold font-serif mb-4 text-slate-900">AI Trip Planner</h2>
        <p className="text-slate-600 mb-6">Tell us your preferences and let our AI craft your dream Moroccan adventure optimized for budget and travel time.</p>
        
        <div className="flex flex-wrap justify-center gap-4">
          {onNavigateToSpend && (
            <button 
              onClick={onNavigateToSpend}
              className="inline-flex items-center gap-2 px-6 py-3 bg-slate-900 text-white rounded-2xl font-bold text-sm hover:bg-gold transition-all shadow-xl shadow-slate-900/10"
            >
              <DollarSign className="w-4 h-4 text-gold" />
              Manage Trip Spending
            </button>
          )}
          
          <button
            onClick={handleMagicFill}
            disabled={isMagicFilling}
            className="inline-flex items-center gap-2 px-6 py-3 bg-purple-50 text-purple-700 rounded-2xl font-bold text-sm hover:bg-purple-100 transition-all border border-purple-100 disabled:opacity-50"
          >
            {isMagicFilling ? (
              <Sparkles className="w-4 h-4 animate-pulse" />
            ) : (
              <Wand2 className="w-4 h-4" />
            )}
            {isMagicFilling ? 'Analyzing Profile...' : 'Smart Auto-fill'}
          </button>
        </div>
      </div>

      <div className="bg-white rounded-3xl shadow-xl p-8 border border-slate-100 mb-12">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">Duration (Days)</label>
            <input 
              type="range" min="1" max="14" 
              value={duration} 
              onChange={(e) => setDuration(parseInt(e.target.value))}
              className="w-full accent-gold mb-2"
            />
            <div className="text-right text-gold font-bold">{duration} Days</div>
            <label className="block text-sm font-semibold text-slate-700 mt-4 mb-2">Trip start date</label>
            <input type="date" value={startDate} onChange={(e) => { setStartDate(e.target.value); setTripStartDate(e.target.value); }} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">Budget Level</label>
            <div className="flex gap-2">
              {['Backpacker', 'Moderate', 'Luxury'].map((b) => (
                <button
                  key={b}
                  onClick={() => setBudget(b.toLowerCase())}
                  className={`flex-1 py-2 rounded-xl border text-sm transition-all ${
                    budget === b.toLowerCase() 
                      ? 'bg-gold border-gold text-white shadow-md' 
                      : 'bg-white border-slate-200 text-slate-600 hover:border-gold/40'
                  }`}
                >
                  {b}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-8">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-3">Travel Style</label>
            <div className="grid grid-cols-2 gap-3">
              {TRAVEL_STYLES.map((s) => (
                <button
                  key={s.id}
                  onClick={() => {
                    setStyle(s.id as any);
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
                  <span className="text-xs font-bold">{s.label}</span>
                </button>
              ))}
            </div>
          </div>
          
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-3">Interests</label>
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
              <h4 className="font-bold">Business Trip Options</h4>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-xs font-bold text-white/60 uppercase tracking-widest mb-2">Sightseeing Hours Available</label>
                <input 
                  type="range" min="1" max="8" 
                  value={businessHours} 
                  onChange={(e) => setBusinessHours(parseInt(e.target.value))}
                  className="w-full accent-gold mb-2"
                />
                <div className="text-right text-gold font-bold">{businessHours} Hours / Day</div>
              </div>
              <div className="flex flex-col gap-4">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-white/10 rounded-2xl flex items-center justify-center text-gold">
                    <Clock className="w-6 h-6" />
                  </div>
                  <p className="text-xs text-white/60 leading-relaxed">
                    We'll prioritize landmarks closest to major business districts and ensure activities fit within your limited schedule.
                  </p>
                </div>
                {onNavigateToSpend && (
                  <button 
                    onClick={onNavigateToSpend}
                    className="flex items-center justify-center gap-2 w-full py-3 bg-gold text-slate-900 rounded-xl font-bold text-xs hover:bg-white transition-all shadow-lg shadow-gold/10"
                  >
                    <DollarSign className="w-4 h-4" /> Manage Trip Spending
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
                Your Trip Roadmap
              </label>
              <button 
                onClick={() => setIncludeRoadmap(!includeRoadmap)}
                className={`text-xs font-bold px-3 py-1 rounded-lg transition-all ${
                  includeRoadmap ? 'bg-gold/10 text-gold' : 'bg-slate-100 text-slate-400'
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
                    placeholder="Search or add a destination (e.g. 'Ifrane', 'Ouzoud')..."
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
                            <span className="text-[10px] text-slate-400 ml-auto">{city.category}</span>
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
                  <div key={dest} className="flex items-center gap-2 px-3 py-1.5 bg-gold/5 rounded-xl border border-gold/10 text-xs font-medium text-gold group">
                    <MapPin className="w-3 h-3" />
                    {dest}
                    <button 
                      onClick={() => removeCustomDestination(dest)}
                      className="ml-1 text-slate-400 hover:text-red-500 transition-colors"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
            
            <p className="text-[10px] text-slate-400 mt-2 italic">
              * These destinations will be prioritized in your generated itinerary.
            </p>
          </div>
        )}

        {budgetBreakdown && (
          <div className="mt-10 p-8 bg-slate-50 rounded-[32px] border border-slate-100">
            <div className="flex flex-col md:flex-row md:items-center justify-between mb-6 gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-gold/10 rounded-xl flex items-center justify-center text-gold">
                  <DollarSign className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="font-bold text-slate-900">Estimated Trip Budget</h4>
                  <p className="text-xs text-slate-500">Adjust the breakdown to match your spending plan</p>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <select 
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
                { key: 'accommodation', label: 'Stay', icon: Bed, color: 'text-blue-500', bg: 'bg-blue-50' },
                { key: 'food', label: 'Food', icon: Utensils, color: 'text-orange-500', bg: 'bg-orange-50' },
                { key: 'activities', label: 'Activities', icon: Sparkles, color: 'text-purple-500', bg: 'bg-purple-50' },
                { key: 'transport', label: 'Transport', icon: Car, color: 'text-emerald-500', bg: 'bg-emerald-50' },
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
                      value={budgetBreakdown.breakdown[item.key as keyof BudgetResult['breakdown']]}
                      onChange={(e) => updateBreakdown(item.key as any, parseInt(e.target.value) || 0)}
                      className="w-full text-lg font-bold text-slate-900 bg-transparent border-none focus:ring-0 p-0"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <button
          onClick={handleGenerate}
          disabled={loading}
          className="w-full mt-10 bg-gold hover:bg-cedar text-white py-4 rounded-2xl font-bold text-lg shadow-lg hover:shadow-gold/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
        >
          {loading ? (
            <><div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Crafting your trip...</>
          ) : (
            <>Generate My Itinerary ✨</>
          )}
        </button>
      </div>

      {result && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
          <div className="lg:col-span-2">
            <div className="bg-white rounded-3xl shadow-xl overflow-hidden border border-slate-100">
              <div className="bg-gold p-8 text-white">
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="text-3xl font-serif font-bold mb-2">{result.title}</h3>
                    <p className="opacity-90 leading-relaxed max-w-2xl">{result.summary}</p>
                  </div>
                  <div className="flex flex-col gap-2">
                    <div className="bg-white/20 backdrop-blur-md px-4 py-2 rounded-2xl text-sm font-bold capitalize text-center">
                      {season}
                    </div>
                    <div className="bg-white/20 backdrop-blur-md px-4 py-2 rounded-2xl text-sm font-bold capitalize text-center">
                      {style}
                    </div>
                  </div>
                </div>
                
                {currentUser && (
                  <div className="mt-8 flex gap-3">
                    <button 
                      onClick={handleSave}
                      disabled={saveStatus !== 'idle'}
                      className="flex items-center gap-2 px-5 py-2.5 bg-white text-slate-900 rounded-xl text-sm font-bold hover:bg-slate-50 transition-all disabled:opacity-50"
                    >
                      {saveStatus === 'saving' ? <Loader2 className="w-4 h-4 animate-spin" /> : saveStatus === 'saved' ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : <Save className="w-4 h-4" />}
                      {saveStatus === 'saved' ? 'Saved to Dashboard' : 'Save Roadmap'}
                    </button>
                    <button 
                      onClick={handleSendEmail}
                      disabled={emailStatus !== 'idle'}
                      className="flex items-center gap-2 px-5 py-2.5 bg-slate-900 text-white rounded-xl text-sm font-bold hover:bg-black transition-all disabled:opacity-50"
                    >
                      {emailStatus === 'sending' ? <Loader2 className="w-4 h-4 animate-spin" /> : emailStatus === 'sent' ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : <Send className="w-4 h-4" />}
                      {emailStatus === 'sent' ? 'Sent to Email' : 'Send to My Email'}
                    </button>
                    <button 
                      onClick={handleShare}
                      className="flex items-center gap-2 px-5 py-2.5 bg-gold/20 text-gold rounded-xl text-sm font-bold hover:bg-gold/30 transition-all"
                    >
                      <Share2 className="w-4 h-4" />
                      Share Plan
                    </button>
                  </div>
                )}
              </div>
              <div className="p-8">
                <div className="mb-8 flex items-center gap-4">
                  <div className="relative flex-1">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input 
                      type="text"
                      placeholder="Search within itinerary (e.g. 'mosque', 'marrakech')..."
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
                              <h4 className="text-lg font-bold text-slate-900">{item.location}</h4>
                              <button 
                                onClick={() => handleResearchLocation(item.location)}
                                className="p-1.5 bg-slate-50 text-slate-400 hover:text-gold hover:bg-gold/10 rounded-lg transition-all"
                                title="Research this location"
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
                                  {seasonWeather.rain_days} days rain
                                </div>
                              </div>
                            )}
                          </div>
                          
                          <div className="flex flex-wrap gap-4 mb-2">
                            <a href={buildExploreUrl(item.location)} onClick={() => addTripCity(item.location)} className="text-xs font-bold text-cedar hover:underline">Browse Riads in {item.location}</a>
                            <a href={buildExploreUrl(item.location, item.day)} onClick={() => addTripCity(item.location)} className="text-xs font-bold text-cedar hover:underline">Add Experiences for Day {item.day}{dayToDate(startDate, item.day) ? ` (${dayToDate(startDate, item.day)})` : ''}</a>
                          </div>
                          <div className="flex flex-wrap gap-4 mb-4">
                            {item.commuteTime && (
                              <div className="flex items-center gap-2 text-xs text-slate-500 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-100">
                                <Clock className="w-3.5 h-3.5 text-blue-500" />
                                <span className="font-medium">Commute: {item.commuteTime}</span>
                              </div>
                            )}
                            {item.commuteFees && (
                              <div className="flex items-center gap-2 text-xs text-slate-500 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-100">
                                <DollarSign className="w-3.5 h-3.5 text-green-500" />
                                <span className="font-medium">Fees: {item.commuteFees}</span>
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

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                            {item.hotel && (
                              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                                <div className="flex items-center gap-2 mb-2">
                                  <Hotel className="w-4 h-4 text-marrakech" />
                                  <span className="text-xs font-bold uppercase tracking-widest text-slate-400">Stay</span>
                                </div>
                                <h5 className="font-bold text-slate-900 text-sm">{item.hotel.name}</h5>
                                <p className="text-[10px] text-slate-500 mt-1">{item.hotel.description}</p>
                                <div className="text-[10px] font-bold text-gold mt-2">{item.hotel.price}</div>
                              </div>
                            )}
                            {item.monument && (
                              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                                <div className="flex items-center gap-2 mb-2">
                                  <Landmark className="w-4 h-4 text-blue-500" />
                                  <span className="text-xs font-bold uppercase tracking-widest text-slate-400">Visit</span>
                                </div>
                                <h5 className="font-bold text-slate-900 text-sm">{item.monument.name}</h5>
                                <p className="text-[10px] text-slate-500 mt-1">{item.monument.description}</p>
                              </div>
                            )}
                            {item.bar && (
                              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                                <div className="flex items-center gap-2 mb-2">
                                  <Beer className="w-4 h-4 text-orange-500" />
                                  <span className="text-xs font-bold uppercase tracking-widest text-slate-400">Evening</span>
                                </div>
                                <h5 className="font-bold text-slate-900 text-sm">{item.bar.name}</h5>
                                <p className="text-[10px] text-slate-500 mt-1">{item.bar.description}</p>
                              </div>
                            )}
                            {item.event && (
                              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                                <div className="flex items-center gap-2 mb-2">
                                  <CalendarIcon className="w-4 h-4 text-emerald-500" />
                                  <span className="text-xs font-bold uppercase tracking-widest text-slate-400">Event</span>
                                </div>
                                <h5 className="font-bold text-slate-900 text-sm">{item.event.name}</h5>
                                <p className="text-[10px] text-slate-500 mt-1">{item.event.description}</p>
                                <div className="text-[10px] font-bold text-emerald-600 mt-2">{item.event.time}</div>
                              </div>
                            )}
                          </div>

                          <div className="bg-blue-50 border border-blue-100 rounded-xl p-3 text-xs text-blue-700 flex gap-2">
                            <span className="font-bold">💡 Pro Tip:</span>
                            <span>{item.tips}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-12 pt-8 border-t border-slate-100">
                  <h4 className="text-xl font-bold font-serif mb-4 flex items-center gap-2">
                    <span className="text-2xl">🍯</span> Cultural Insights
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
                  <span className="text-xs font-bold text-slate-900">Route Map</span>
                </div>
                <MapContainer 
                  center={mapCenter} 
                  zoom={mapZoom} 
                  style={{ height: '100%', width: '100%' }}
                  scrollWheelZoom={false}
                >
                  <TileLayer
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                  />
                  <MapUpdater center={mapCenter} zoom={mapZoom} />
                  {result.itinerary.map((item, idx) => (
                    item.coordinates && (
                      <Marker key={idx} position={[item.coordinates.lat, item.coordinates.lng]}>
                        <Popup>
                          <div className="p-1">
                            <p className="font-bold text-slate-900 mb-1">Day {item.day}: {item.location}</p>
                            <p className="text-[10px] text-slate-500">{item.tips.substring(0, 60)}...</p>
                          </div>
                        </Popup>
                      </Marker>
                    )
                  ))}
                  {polylinePositions.length > 1 && (
                    <Polyline positions={polylinePositions} color="#C8A25A" weight={3} opacity={0.6} dashArray="10, 10" />
                  )}
                </MapContainer>
              </div>

              <div className="bg-slate-900 rounded-[32px] p-8 text-white">
                <h4 className="text-xl font-serif font-bold mb-4">Route Insights</h4>
                <div className="space-y-4">
                  <div className="flex justify-between items-center p-3 bg-white/5 rounded-xl">
                    <span className="text-sm text-white/60">Total Distance (km)</span>
                    <input 
                      type="number"
                      value={routeInsights?.totalDistance || 0}
                      onChange={(e) => updateRouteInsights('totalDistance', parseInt(e.target.value) || 0)}
                      className="w-20 text-sm font-bold text-right bg-transparent border-none focus:ring-0 p-0 text-white"
                    />
                  </div>
                  <div className="flex justify-between items-center p-3 bg-white/5 rounded-xl">
                    <span className="text-sm text-white/60">Travel Time (hours)</span>
                    <input 
                      type="number"
                      value={routeInsights?.estimatedTravelTime || 0}
                      onChange={(e) => updateRouteInsights('estimatedTravelTime', parseInt(e.target.value) || 0)}
                      className="w-20 text-sm font-bold text-right bg-transparent border-none focus:ring-0 p-0 text-white"
                    />
                  </div>
                  <div className="flex justify-between items-center p-3 bg-white/5 rounded-xl">
                    <span className="text-sm text-white/60">Efficiency Score (%)</span>
                    <div className="flex items-center gap-2">
                      <input 
                        type="number"
                        min="0" max="100"
                        value={routeInsights?.efficiencyScore || 0}
                        onChange={(e) => updateRouteInsights('efficiencyScore', parseInt(e.target.value) || 0)}
                        className="w-12 text-sm font-bold text-right bg-transparent border-none focus:ring-0 p-0 text-gold"
                      />
                      <div className="w-16 h-1.5 bg-white/10 rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-gold transition-all duration-1000" 
                          style={{ width: `${routeInsights?.efficiencyScore || 0}%` }}
                        />
                      </div>
                    </div>
                  </div>
                  <p className="text-xs text-white/40 leading-relaxed mt-4">
                    {routeInsights && routeInsights.efficiencyScore > 80 
                      ? "This route is highly optimized with minimal backtracking." 
                      : "We've balanced travel time with your preferred interests."}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
