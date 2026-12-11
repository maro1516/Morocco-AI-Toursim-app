
import React, { Suspense, lazy, useState } from 'react';
import { City } from '../types';
import { Heart, Sparkles, Map as MapIcon, Image as ImageIcon, Loader2 } from 'lucide-react';
import { SmartImage } from './SmartImage';
import { dataService } from '../services/dataService';
import { cityDisplayName } from '../services/cityNames';
import { useAuth } from '../hooks/useAuth';
import { RichText } from './atoms/RichText';
import { useContentText } from '../services/contentI18n';
import { aiService } from '../services/aiService';
import { useI18n } from '../services/i18n';
import { cityCategoryLabel } from '../services/categoryLabels';
const CityCardMap = lazy(() => import('./CityCardMap'));
import { motion, AnimatePresence } from 'framer-motion';


interface CityCardProps {
  city: City;
  onClick: () => void;
  onShowNotification?: (message: string, type?: any) => void;
}

export const CityCard: React.FC<CityCardProps> = ({ city, onClick, onShowNotification }) => {
  const { t, lang } = useI18n();
  const { currentUser } = useAuth();
  const { lang: nameLang } = useI18n(); // MSJ-481: shown name in the reader's language
  const isFavorite = Boolean(currentUser?.favorites?.includes(city.id));
  const [isInteractiveMap, setIsInteractiveMap] = useState(false);
  const [insights, setInsights] = useState<string | null>(null);
  const [isLoadingInsights, setIsLoadingInsights] = useState(false);
  const ct = useContentText(); // MSJ-485

  const handleToggleFavorite = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!currentUser) {
      onShowNotification?.('Please sign in to save favorites', 'error');
      return;
    }
    try {
      await dataService.toggleFavorite(city.id);
      onShowNotification?.(isFavorite ? 'Removed from favorites' : 'Added to favorites', 'success');
    } catch (err) {
      onShowNotification?.(err instanceof Error ? err.message : 'Could not update favourites.', 'error');
    }
  };

  const handleGetInsights = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (insights) {
      setInsights(null); // Toggle off
      return;
    }
    setIsLoadingInsights(true);
    try {
      setInsights(await aiService.cityInsights(city));
    } finally {
      setIsLoadingInsights(false);
    }
  };

  const toggleInteractiveMap = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsInteractiveMap(!isInteractiveMap);
  };

  return (
    <article className="relative aspect-[4/5] rounded-2xl overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300 group bg-slate-100 flex flex-col">
      {isInteractiveMap ? (
        <Suspense fallback={<div className="absolute inset-0 bg-slate-100" aria-hidden="true" />}>
          <CityCardMap lat={city.coordinates.lat} lng={city.coordinates.lng} name={city.name} />
        </Suspense>
      ) : (
        <SmartImage src={city.image} alt={`${city.name}, Morocco`} className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" />
      )}

      {/* Top Action Buttons */}
      <div className="absolute top-4 right-4 z-20 flex flex-col gap-2">
        <button 
          onClick={handleToggleFavorite}
          className={`w-11 h-11 inline-flex items-center justify-center rounded-full backdrop-blur-md transition-all shadow-md ${
            isFavorite ? 'bg-marrakech text-white' : 'bg-white/80 text-slate-600 hover:bg-white'
          }`}
          title="Save to favorites"
          aria-label={isFavorite ? `Remove ${city.name} from favourites` : `Save ${city.name} to favourites`}
          aria-pressed={isFavorite}
        >
          <Heart className={`w-4 h-4 ${isFavorite ? 'fill-current' : ''}`} />
        </button>
        <button 
          onClick={toggleInteractiveMap}
          className={`w-11 h-11 inline-flex items-center justify-center rounded-full backdrop-blur-md transition-all shadow-md ${
            isInteractiveMap ? 'bg-gold text-white' : 'bg-white/80 text-slate-600 hover:bg-white'
          }`}
          title={isInteractiveMap ? 'Show photo' : 'Show map'}
          aria-label={isInteractiveMap ? `Show photo of ${city.name}` : `Show ${city.name} on a map`}
        >
          {isInteractiveMap ? <ImageIcon className="w-4 h-4" /> : <MapIcon className="w-4 h-4" />}
        </button>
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
                {cityCategoryLabel(city.category, lang)}
              </span>
            )}
            {city.budget && (
              <span className="text-[10px] font-bold bg-white/20 backdrop-blur-md px-2 py-0.5 rounded">
                {city.budget}
              </span>
            )}
          </div>
          <h3 className="text-2xl font-bold mb-2 font-serif flex items-center justify-between">
            {cityDisplayName(city.name, nameLang)}
          </h3>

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
                <RichText text={insights} />
              </motion.div>
            ) : (
              <motion.p 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="text-sm opacity-90 line-clamp-2 mb-3 leading-relaxed"
              >
                {ct(city.description)}
              </motion.p>
            )}
          </AnimatePresence>

          <div className="flex flex-wrap gap-2 mb-4">
            {/* MSJ-438: a space between badges, so text extraction reads "Jemaa el-Fnaa Bahia Palace", not one glued word. */}
            {city.highlights.slice(0, 2).map((h, i) => (
              <React.Fragment key={h}>
                {i > 0 && ' '}
                <span className="text-[10px] uppercase tracking-wider bg-white/20 backdrop-blur-md px-2 py-1 rounded">
                  {ct(h)}
                </span>
              </React.Fragment>
            ))}
          </div>

          <button 
            onClick={handleGetInsights}
            disabled={isLoadingInsights}
            // MSJ-301: a solid, readable button; the faint outline read as disabled.
            className="w-full min-h-[44px] py-2.5 bg-white text-slate-900 hover:bg-gold hover:text-white rounded-xl text-sm font-bold shadow-md transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {isLoadingInsights ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <>
                <Sparkles className="w-4 h-4 text-gold-deep" aria-hidden="true" />
                {insights ? t('city.insightsHide') : t('city.insights')}
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  );
};
