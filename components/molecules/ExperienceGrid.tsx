
import React from 'react';
import { motion } from 'framer-motion';
import { SmartImage } from '../SmartImage';
import { Star, MapPin, Clock, Calendar, ArrowRight } from 'lucide-react';
import { canShowPrice, priceText } from '../../services/pricing';
import { BookingRequestKind, requestButtonLabel } from '../../services/bookingRequest';
import { useI18n } from '../../services/i18n';
import { useContentText } from '../../services/contentI18n';

interface ExperienceCardProps {
  title: string;
  subtitle?: string;
  image: string;
  description: string;
  price?: number;
  /** MSJ-297: true only for a partner-confirmed price. */
  priceVerified?: boolean;
  rating?: number;
  tags?: string[];
  badge?: {
    text: string;
    variant: 'success' | 'warning' | 'error' | 'info';
  };
  footerInfo?: {
    icon: React.ReactNode;
    text: string;
  }[];
  onClick?: () => void;
  /** Accessible name of the card when it opens a detail (MSJ-377). */
  openLabel?: string;
  saved?: boolean;
  onToggleSave?: () => void;
  onRequest?: () => void;
  requestKind?: BookingRequestKind;
  reviews?: {
    tripadvisor?: { rating: number; count: number };
    trustpilot?: { rating: number; count: number };
  };
}

export const ExperienceCard: React.FC<ExperienceCardProps> = ({
  title,
  subtitle,
  image,
  description,
  price,
  priceVerified,
  rating,
  tags,
  badge,
  footerInfo,
  onClick,
  openLabel,
  saved,
  onToggleSave,
  onRequest,
  requestKind = 'experience',
  reviews
}) => {
  // MSJ-303: never invent reviews or ratings. Third-party scores render only when real ones are passed in;
  // the bundled seed rating is not a review, so it is not shown either.
  const { t } = useI18n();
  const ct = useContentText(); // MSJ-485
  const finalReviews = reviews ?? {};
  void rating;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -8 }}
      className={`group flex flex-col h-full bg-white rounded-2xl overflow-hidden shadow-sm border border-slate-100 hover:shadow-xl transition-all duration-500 ${onClick ? 'cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold' : ''}`}
      // MSJ-377: a card that looks clickable must open something; without onClick it is plain content.
      onClick={onClick}
      {...(onClick ? {
        role: 'button', tabIndex: 0, 'aria-label': openLabel ?? title,
        onKeyDown: (e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(); } },
      } : {})}
    >
      <div className="relative aspect-[4/3] shrink-0 overflow-hidden">
        <SmartImage
          src={image}
          alt={title}
          className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent pointer-events-none" />
        
        <div className="absolute top-6 left-6 flex flex-col gap-2">
          {badge && (
            <div className={`px-3 py-1.5 rounded-xl text-[10px] font-bold uppercase tracking-wider w-fit shadow-lg ${
              badge.variant === 'success' ? 'bg-emerald-500 text-white' :
              badge.variant === 'warning' ? 'bg-amber-500 text-white' :
              badge.variant === 'error' ? 'bg-rose-500 text-white' :
              'bg-blue-500 text-white'
            }`}>
              {badge.text}
            </div>
          )}
        </div>

        {/* MSJ-297: seed prices are never shown; a confirmed price arrives with partner listings. */}
        {canShowPrice({ price, priceVerified }) && (
          <div className="absolute top-6 right-6 px-4 py-2 bg-white rounded-2xl shadow-lg text-slate-900 font-bold text-sm">
            {priceText({ price, priceVerified }, '')}
          </div>
        )}

        <div className="absolute bottom-6 left-6 right-6 text-white flex justify-between items-end">
          <div>
            {subtitle && (
              <div className="flex items-center gap-2 mb-1">
                <MapPin className="w-3.5 h-3.5 text-gold" />
                <span className="text-[10px] font-bold uppercase tracking-widest text-white/80">{ct(subtitle)}</span>
              </div>
            )}
            <h3 className="text-2xl font-bold font-serif">{ct(title)}</h3>
          </div>
        </div>
      </div>

      <div className="p-6 md:p-8 flex flex-col flex-1">
        <div className="flex items-center gap-3 mb-4">
            {finalReviews.tripadvisor && (
              <div className="flex items-center gap-1.5 bg-green-50 px-2 py-1.5 rounded-lg border border-green-100">
                 {/* Tripadvisor Logo Mock */}
                 <div className="w-4 h-4 bg-green-500 rounded-full flex items-center justify-center">
                    <div className="w-2 h-2 bg-white rounded-full flex items-center justify-center">
                        <div className="w-1 h-1 bg-black rounded-full" />
                    </div>
                 </div>
                 <div className="flex flex-col">
                    <div className="flex text-green-500">
                        {Array.from({length: 5}).map((_, i) => (
                           <span key={i} className={`text-[10px] leading-none ${i < Math.floor(finalReviews.tripadvisor!.rating) ? 'text-green-500' : 'text-green-200'}`}>●</span>
                        ))}
                    </div>
                    <span className="text-[8px] font-bold text-green-700 uppercase">{finalReviews.tripadvisor.count} reviews</span>
                 </div>
              </div>
            )}
            
            {finalReviews.trustpilot && (
              <div className="flex items-center gap-1.5 bg-blue-50 px-2 py-1.5 rounded-lg border border-blue-100">
                 {/* Trustpilot Logo Mock */}
                 <div className="w-4 h-4 bg-[#00b67a] flex items-center justify-center relative transform rotate-45">
                     <Star className="w-3 h-3 text-white fill-white transform -rotate-45" />
                 </div>
                 <div className="flex flex-col">
                    <div className="flex gap-0.5">
                       {Array.from({length: 5}).map((_, i) => (
                         <div key={i} className={`w-2 h-2 flex items-center justify-center ${i < Math.floor(finalReviews.trustpilot!.rating) ? 'bg-[#00b67a]' : 'bg-slate-200'}`}>
                            <Star className="w-1.5 h-1.5 text-white fill-white" />
                         </div>
                       ))}
                    </div>
                    <span className="text-[8px] font-bold text-slate-600 uppercase">TrustScore {finalReviews.trustpilot.rating.toFixed(1)}</span>
                 </div>
              </div>
            )}
        </div>

        {onToggleSave && (
          <button
            type="button"
            aria-pressed={!!saved}
            onClick={(e) => { e.stopPropagation(); onToggleSave(); }}
            className={`mb-4 self-start rounded-full border px-3 py-1.5 text-xs font-bold transition-all ${saved ? 'border-gold bg-gold text-white' : 'border-gold/40 text-gold hover:bg-gold/10'}`}
          >
            {saved ? t('trip.saved') : t('trip.save')}
          </button>
        )}

        {onRequest && (
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onRequest(); }}
            className="mb-4 self-start rounded-full bg-slate-900 px-4 py-1.5 text-xs font-bold text-white transition-all hover:bg-gold"
          >
            {requestButtonLabel(requestKind as BookingRequestKind)}
          </button>
        )}

        <p className="text-slate-600 text-sm leading-relaxed mb-4 md:mb-6 line-clamp-2">
          {ct(description)}
        </p>

        {tags && (
          <div className="flex flex-wrap gap-2 mb-4 md:mb-6 mt-auto">
            {tags.map(tag => (
              <span key={tag} className="text-[9px] md:text-[10px] font-bold text-slate-600 uppercase tracking-wider bg-slate-50 px-2 py-1 rounded-lg">
                {ct(tag)}
              </span>
            ))}
          </div>
        )}

        <div className="pt-4 md:pt-6 border-t border-slate-50 flex justify-between items-center mt-auto">
          <div className="flex gap-3 md:gap-4">
            {footerInfo?.map((info, idx) => (
              <div key={idx} className="flex items-center gap-1.5 text-slate-400 text-[10px] md:text-xs">
                {info.icon}
                {info.text}
              </div>
            ))}
          </div>
          {onClick && (
            <span aria-hidden="true" className="p-1.5 md:p-2 bg-slate-50 text-slate-400 rounded-xl group-hover:bg-gold group-hover:text-white transition-all">
              <ArrowRight className="w-4 h-4 md:w-5 md:h-5 rtl:rotate-180" />
            </span>
          )}
        </div>
      </div>
    </motion.div>
  );
};

interface ExperienceGridProps {
  title: string;
  description: string;
  children: React.ReactNode;
}

export const ExperienceGrid: React.FC<ExperienceGridProps> = ({ title, description, children }) => {
  return (
    <div className="max-w-7xl mx-auto px-4 md:px-6 py-12 md:py-16">
      <div className="mb-8 md:mb-12">
        <h2 className="text-3xl md:text-4xl font-serif font-bold text-slate-900 mb-3 md:mb-4">{title}</h2>
        <p className="text-slate-600 text-sm md:text-base max-w-2xl">{description}</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8 hover-grid">
        {children}
      </div>
    </div>
  );
};
