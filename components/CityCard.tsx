
import React, { useState, useEffect } from 'react';
import { City, User } from '../types';
import { Heart, MapPin, Sparkles, Map as MapIcon, Info, Loader2, Star } from 'lucide-react';
import { storageService } from '../services/storageService';
import { aiService } from '../services/aiService';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { motion, AnimatePresence } from 'framer-motion';

// Fix for default marker icon in Leaflet
const icon = L.icon({
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
});

interface CityCardProps {
  city: City;
  onClick: () => void;
  onShowNotification?: (message: string, type?: any) => void;
}

export const CityCard: React.FC<CityCardProps> = ({ city, onClick, onShowNotification }) => {
  const [isFavorite, setIsFavorite] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isInteractiveMap, setIsInteractiveMap] = useState(false);
  const [insights, setInsights] = useState<string | null>(null);
  const [isLoadingInsights, setIsLoadingInsights] = useState(false);

  useEffect(() => {
    const user = storageService.getCurrentUser();
    setCurrentUser(user);
    if (user && user.favorites) {
      setIsFavorite(user.favorites.includes(city.id));
    }
  }, [city.id]);

  const handleToggleFavorite = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!currentUser) {
      onShowNotification?.('Please sign in to save favorites', 'error');
      return;
    }
    storageService.toggleFavorite(currentUser.id, city.id);
    setIsFavorite(!isFavorite);
    onShowNotification?.(isFavorite ? 'Removed from favorites' : 'Added to favorites', 'success');
  };

  const handleGetInsights = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (insights) {
      setInsights(null); // Toggle off
      return;
    }
    setIsLoadingInsights(true);
    const result = await aiService.getCityInsights(city.name, city.coordinates.lat, city.coordinates.lng);
    setInsights(result);
    setIsLoadingInsights(false);
  };

  const toggleInteractiveMap = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsInteractiveMap(!isInteractiveMap);
  };

  // Mock aggregated ratings for the city
  const cityRating = city.name === 'Marrakech' ? 4.8 : 4.6;

  return (
    <article className="relative aspect-[4/5] rounded-2xl overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300 group bg-slate-100 flex flex-col">
      <MapContainer 
        center={[city.coordinates.lat, city.coordinates.lng]} 
        zoom={isInteractiveMap ? 13 : 12} 
        scrollWheelZoom={isInteractiveMap}
        dragging={isInteractiveMap}
        zoomControl={isInteractiveMap}
        attributionControl={false}
        className="absolute inset-0 z-0"
        style={{ height: '100%', width: '100%' }}
      >
        <TileLayer
          url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
        />
        <Marker position={[city.coordinates.lat, city.coordinates.lng]} icon={icon}>
          {isInteractiveMap && (
            <Popup>
              <div className="text-center">
                <strong className="block font-serif text-lg">{city.name}</strong>
                <span className="text-xs text-slate-500">
                  {city.coordinates.lat.toFixed(4)}, {city.coordinates.lng.toFixed(4)}
                </span>
              </div>
            </Popup>
          )}
        </Marker>
      </MapContainer>

      {/* Top Action Buttons */}
      <div className="absolute top-4 right-4 z-20 flex flex-col gap-2">
        <button 
          onClick={handleToggleFavorite}
          className={`p-2 rounded-full backdrop-blur-md transition-all shadow-md ${
            isFavorite ? 'bg-marrakech text-white' : 'bg-white/80 text-slate-600 hover:bg-white'
          }`}
          title="Save to favorites"
        >
          <Heart className={`w-4 h-4 ${isFavorite ? 'fill-current' : ''}`} />
        </button>
        <button 
          onClick={toggleInteractiveMap}
          className={`p-2 rounded-full backdrop-blur-md transition-all shadow-md ${
            isInteractiveMap ? 'bg-gold text-white' : 'bg-white/80 text-slate-600 hover:bg-white'
          }`}
          title={isInteractiveMap ? "Close Interactive Map" : "Open Interactive Map"}
        >
          {isInteractiveMap ? <Info className="w-4 h-4" /> : <MapIcon className="w-4 h-4" />}
        </button>
      </div>

      {/* Coordinate Badge */}
      <div className="absolute top-4 left-4 z-20">
        <div className="flex items-center gap-1 bg-white/80 backdrop-blur-md px-2 py-1 rounded-lg shadow-sm text-[10px] font-mono text-slate-600 mb-2 w-fit">
          <MapPin className="w-3 h-3 text-gold" />
          {city.coordinates.lat.toFixed(2)}, {city.coordinates.lng.toFixed(2)}
        </div>
      </div>

      {/* Content Overlay */}
      <div 
        onClick={!isInteractiveMap ? onClick : undefined}
        className={`relative z-10 h-full w-full flex flex-col justify-end transition-all duration-300 ${
          isInteractiveMap ? 'pointer-events-none opacity-0' : 'cursor-pointer opacity-100'
        }`}
      >
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent opacity-70 group-hover:opacity-90 transition-opacity z-10 pointer-events-none" />
        
        <div className="relative z-20 p-6 text-white w-full flex flex-col mt-auto">
          <div className="flex items-center gap-2 mb-2">
            {city.category && (
              <span className="text-[10px] uppercase font-bold bg-gold px-2 py-0.5 rounded shadow-sm">
                {city.category}
              </span>
            )}
            {city.budget && (
              <span className="text-[10px] font-bold bg-white/20 backdrop-blur-md px-2 py-0.5 rounded">
                {city.budget}
              </span>
            )}
          </div>
          <h3 className="text-2xl font-bold mb-2 font-serif flex items-center justify-between">
            {city.name}
          </h3>

          <div className="flex gap-2 mb-3">
             <div className="flex items-center gap-1.5 bg-green-500/20 backdrop-blur-md px-2 py-1 rounded-md border border-green-500/30">
                 <div className="w-3.5 h-3.5 bg-green-500 rounded-full flex items-center justify-center">
                    <div className="w-1.5 h-1.5 bg-white rounded-full flex items-center justify-center">
                        <div className="w-0.5 h-0.5 bg-black rounded-full" />
                    </div>
                 </div>
                 <div className="flex text-green-400">
                    {Array.from({length: 5}).map((_, i) => (
                       <span key={i} className={`text-[8px] leading-none ${i < Math.floor(cityRating) ? 'text-green-400' : 'text-green-900'}`}>●</span>
                    ))}
                 </div>
             </div>
             
             <div className="flex items-center gap-1.5 bg-[#00b67a]/20 backdrop-blur-md px-2 py-1 rounded-md border border-[#00b67a]/30">
                 <div className="w-3.5 h-3.5 bg-[#00b67a] flex items-center justify-center relative transform rotate-45 rounded-[2px]">
                     <Star className="w-2 h-2 text-white fill-white transform -rotate-45" />
                 </div>
                 <span className="text-[8px] font-bold text-white uppercase tracking-widest">TS {Math.min(5, cityRating + 0.2).toFixed(1)}</span>
             </div>
          </div>
          
          <AnimatePresence mode="wait">
            {insights ? (
              <motion.div 
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="text-xs bg-white/10 backdrop-blur-md p-3 rounded-xl mb-3 border border-white/20 max-h-32 overflow-y-auto no-scrollbar"
              >
                <div className="flex items-center gap-1 text-gold mb-1 font-bold">
                  <Sparkles className="w-3 h-3" /> Local Insights
                </div>
                {insights}
              </motion.div>
            ) : (
              <motion.p 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="text-sm opacity-90 line-clamp-2 mb-3 leading-relaxed"
              >
                {city.description}
              </motion.p>
            )}
          </AnimatePresence>

          <div className="flex flex-wrap gap-2 mb-4">
            {city.highlights.slice(0, 2).map((h) => (
              <span key={h} className="text-[10px] uppercase tracking-wider bg-white/20 backdrop-blur-md px-2 py-1 rounded">
                {h}
              </span>
            ))}
          </div>

          <button 
            onClick={handleGetInsights}
            disabled={isLoadingInsights}
            className="w-full py-2 bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/30 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2"
          >
            {isLoadingInsights ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <>
                <Sparkles className="w-4 h-4 text-gold" />
                {insights ? 'Hide Insights' : 'AI Local Insights'}
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  );
};
