import { useI18n } from '../../services/i18n';
import { ScrollStrip } from '../molecules/ScrollStrip';
import { citySlug } from '../../services/slug';
import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  format, 
  startOfMonth, 
  endOfMonth, 
  startOfWeek, 
  endOfWeek, 
  eachDayOfInterval, 
  isSameMonth, 
  isSameDay, 
  addMonths, 
  subMonths 
} from 'date-fns';
import { 
  ChevronLeft, 
  ChevronRight, 
  Calendar as CalendarIcon, 
  Map as MapIcon, 
  Navigation, 
  CheckCircle2,
  Clock,
  MapPin,
  Star,
  CalendarDays,
  ChevronRight as ChevronRightIcon,
  Hotel,
  Ticket
} from 'lucide-react';

// Lucide 'hotel' as raw SVG for the Leaflet marker (MSJ-390: no emoji, brand cedar instead of red).
const HOTEL_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="2" width="16" height="20" rx="2"/><path d="M10 22v-6.57M14 15.43V22M15 16a5 5 0 0 0-6 0M8 7h.01M12 7h.01M16 7h.01M8 11h.01M12 11h.01M16 11h.01"/></svg>';
import { MapContainer, Marker, Popup, Polyline } from 'react-leaflet';
import { BaseTiles, FitToPoints, MOROCCO_CENTER, MOROCCO_ZOOM } from '../map/MapKit';
import L from 'leaflet';
import { useCities } from '../../services/cityService';
import { useContentText } from '../../services/contentI18n';
import { City, ReservationItem } from '../../types';



interface RoadmapVisualProps {
  roadmap: string[];
  reservations: ReservationItem[];
  /** MSJ-385: "Explore" in a map popup opens the city guide. */
  onOpenCity?: (slug: string) => void;
}

export const RoadmapVisual: React.FC<RoadmapVisualProps> = ({ roadmap, reservations, onOpenCity }) => {
  const { t } = useI18n();
  const cities = useCities();
  const ct = useContentText(); // MSJ-485
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(new Date());
  const [view, setView] = useState<'split' | 'map' | 'calendar'>('split');
  const [hoveredCity, setHoveredCity] = useState<City | null>(null);
  const [activeCity, setActiveCity] = useState<City | null>(null);

  const roadmapCities = useMemo(() => {
    return roadmap.map(id => cities.find(c => c.id === id)).filter((c): c is City => c !== undefined);
  }, [roadmap, cities]);

  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(monthStart);
  const startDate = startOfWeek(monthStart);
  const endDate = endOfWeek(monthEnd);

  const calendarDays = eachDayOfInterval({
    start: startDate,
    end: endDate,
  });

  const reservationsByDate = useMemo(() => {
    const map: Record<string, ReservationItem[]> = {};
    reservations.forEach(res => {
      const dateStr = format(new Date(res.date), 'yyyy-MM-dd');
      if (!map[dateStr]) map[dateStr] = [];
      map[dateStr].push(res);
    });
    return map;
  }, [reservations]);

  const selectedDateReservations = useMemo(() => {
    if (!selectedDate) return [];
    return reservationsByDate[format(selectedDate, 'yyyy-MM-dd')] || [];
  }, [selectedDate, reservationsByDate]);


  const polylinePositions = useMemo(() => {
    return roadmapCities
      .map(c => c.coordinates ? [c.coordinates.lat, c.coordinates.lng] as [number, number] : null)
      .filter((pos): pos is [number, number] => pos !== null);
  }, [roadmapCities]);

  // Selected city first, otherwise the whole roadmap.
  const mapFocus = useMemo<[number, number][]>(
    () => (activeCity?.coordinates ? [[activeCity.coordinates.lat, activeCity.coordinates.lng]] : polylinePositions),
    [activeCity, polylinePositions],
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-8">
        <div>
          <h2 className="text-5xl font-serif font-bold text-slate-900 mb-4">{t('roadmap.title')}</h2>
          <p className="text-slate-600 max-w-xl">{t('roadmap.subtitle')}</p>
        </div>
        <div className="flex bg-slate-100 p-1 rounded-2xl">
          <button 
            onClick={() => setView('split')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${view === 'split' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-400'}`}
          >
            <Navigation className="w-4 h-4" /> {t('roadmap.split')}
          </button>
          <button 
            onClick={() => setView('map')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${view === 'map' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-400'}`}
          >
            <MapIcon className="w-4 h-4" /> {t('roadmap.mapOnly')}
          </button>
          <button 
            onClick={() => setView('calendar')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${view === 'calendar' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-400'}`}
          >
            <CalendarIcon className="w-4 h-4" /> {t('roadmap.calOnly')}
          </button>
        </div>
      </div>

      <div className={`grid gap-8 ${view === 'split' ? 'grid-cols-1 lg:grid-cols-12' : 'grid-cols-1'}`}>
        {/* Calendar Sidebar */}
        {(view === 'split' || view === 'calendar') && (
          <div className={`${view === 'split' ? 'lg:col-span-4' : ''} space-y-8`}>
            <div className="bg-white p-6 rounded-[32px] border border-slate-100 shadow-sm">
              <div className="flex items-center justify-between mb-6">
                <h3 className="font-bold text-slate-900">{format(currentDate, 'MMMM yyyy')}</h3>
                <div className="flex gap-2">
                  <button onClick={() => setCurrentDate(subMonths(currentDate, 1))} className="p-2 hover:bg-slate-50 rounded-lg transition-colors">
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button onClick={() => setCurrentDate(addMonths(currentDate, 1))} className="p-2 hover:bg-slate-50 rounded-lg transition-colors">
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-1 mb-2">
                {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(day => (
                  <div key={day} className="text-center text-[10px] font-bold text-slate-400 uppercase tracking-widest py-2">
                    {day}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1">
                {calendarDays.map((day, i) => {
                  const dateStr = format(day, 'yyyy-MM-dd');
                  const hasReservations = !!reservationsByDate[dateStr];
                  const isSelected = selectedDate && isSameDay(day, selectedDate);
                  const isCurrentMonth = isSameMonth(day, monthStart);

                  return (
                    <button
                      key={i}
                      onClick={() => setSelectedDate(day)}
                      className={`
                        relative aspect-square flex flex-col items-center justify-center rounded-xl text-xs font-bold transition-all
                        ${!isCurrentMonth ? 'text-slate-200' : 'text-slate-600'}
                        ${isSelected ? 'bg-slate-900 text-white shadow-lg' : 'hover:bg-slate-50'}
                      `}
                    >
                      {format(day, 'd')}
                      {hasReservations && (
                        <div className={`absolute bottom-1.5 w-1 h-1 rounded-full ${isSelected ? 'bg-gold' : 'bg-red-500'}`} />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="bg-white p-6 rounded-[32px] border border-slate-100 shadow-sm">
              <h3 className="font-bold text-slate-900 mb-4 flex items-center gap-2">
                <Clock className="w-4 h-4 text-gold" />
                {selectedDate ? format(selectedDate, 'MMM d, yyyy') : 'Select a date'}
              </h3>
              
              <div className="space-y-4">
                {selectedDateReservations.length > 0 ? (
                  selectedDateReservations.map((res) => (
                    <div key={res.id} className="p-4 bg-slate-50 rounded-2xl border border-slate-100 flex items-center gap-4">
                      <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center text-xl shadow-sm">
                        {res.category === 'Hotel' ? <Hotel className="w-5 h-5 text-gold-deep" aria-hidden="true" /> : <Ticket className="w-5 h-5 text-gold-deep" aria-hidden="true" />}
                      </div>
                      <div className="flex-1">
                        <h4 className="text-sm font-bold text-slate-900">{res.name}</h4>
                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">{res.category}</p>
                      </div>
                      <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                    </div>
                  ))
                ) : (
                  <div className="text-center py-8 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                    <p className="text-xs text-slate-400">{t('roadmap.noRes')}</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Map Area */}
        {(view === 'split' || view === 'map') && (
          <div className={`${view === 'split' ? 'lg:col-span-8' : ''} h-[700px] relative rounded-[40px] overflow-hidden shadow-xl border border-slate-100 bg-white`}>
            <div className="absolute top-6 left-6 z-[1000] flex gap-2">
              <div className="bg-white/90 backdrop-blur-md px-6 py-3 rounded-2xl shadow-lg border border-slate-100 flex items-center gap-3">
                <MapIcon className="w-5 h-5 text-gold" />
                <span className="text-sm font-bold text-slate-900">{t('roadmap.map')}</span>
              </div>
              {hoveredCity && (
                <motion.div 
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="bg-slate-900 text-white px-6 py-3 rounded-2xl shadow-lg flex items-center gap-3"
                >
                  <MapPin className="w-4 h-4 text-gold" />
                  <span className="text-sm font-bold">{hoveredCity.name}</span>
                </motion.div>
              )}
            </div>

            <MapContainer center={MOROCCO_CENTER} zoom={MOROCCO_ZOOM} style={{ height: '100%', width: '100%' }}>
              <BaseTiles />
              <FitToPoints points={mapFocus} />
              
              {/* Destinations Markers */}
              {cities.map((city) => (
                city.coordinates && (
                  <Marker 
                    key={city.id} 
                    position={[city.coordinates.lat, city.coordinates.lng]} 
                    eventHandlers={{
                      mouseover: () => setHoveredCity(city),
                      mouseout: () => setHoveredCity(null),
                      click: () => setActiveCity(city),
                    }}
                  >
                    <Popup>
                      <div className="w-64 p-2">
                        <div className="relative h-32 rounded-xl overflow-hidden mb-3">
                          <img src={city.image} alt={city.name} className="w-full h-full object-cover" />
                          <div className="absolute top-2 right-2 px-2 py-1 bg-white/90 backdrop-blur-sm rounded-lg text-[10px] font-bold text-slate-900">
                            {city.category}
                          </div>
                        </div>
                        <h4 className="font-bold text-slate-900 mb-1">{city.name}</h4>
                        <p className="text-xs text-slate-500 line-clamp-2 mb-3">{ct(city.description)}</p>
                        
                        <div className="space-y-2">
                          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{t('roadmap.highlights')}</p>
                          <div className="flex flex-wrap gap-1">
                            {city.highlights.slice(0, 2).map(h => (
                              <span key={h} className="px-2 py-1 bg-slate-50 rounded-lg text-[10px] text-slate-600 border border-slate-100">
                                {ct(h)}
                              </span>
                            ))}
                          </div>
                        </div>

                        {onOpenCity && (
                          <button type="button" onClick={() => onOpenCity(citySlug(city))} className="w-full mt-4 py-2 bg-slate-900 text-white rounded-xl text-[10px] font-bold hover:bg-gold transition-all">
                            {t('roadmap.explore')}
                          </button>
                        )}
                      </div>
                    </Popup>
                  </Marker>
                )
              ))}

              {/* Reservation Markers */}
              {reservations.map((res) => {
                const city = cities.find(c => c.id === res.cityId);
                if (!city || !city.coordinates) return null;
                
                // Offset slightly if multiple reservations in same city
                const position: [number, number] = [
                  city.coordinates.lat + (Math.random() - 0.5) * 0.01,
                  city.coordinates.lng + (Math.random() - 0.5) * 0.01
                ];

                return (
                  <Marker 
                    key={res.id} 
                    position={position}
                    icon={L.divIcon({
                      className: 'custom-div-icon',
                      html: `<div class="w-8 h-8 bg-[#0F4C3A] rounded-full border-2 border-white shadow-lg flex items-center justify-center text-white">${HOTEL_SVG}</div>`,
                      iconSize: [32, 32],
                      iconAnchor: [16, 16],
                    })}
                  >
                    <Popup>
                      <div className="p-2">
                        <h4 className="font-bold text-slate-900">{res.name}</h4>
                        <p className="text-[10px] text-slate-400 uppercase tracking-widest font-bold mb-2">{res.category}</p>
                        <div className="flex items-center gap-2 text-xs text-slate-600">
                          <CalendarDays className="w-3 h-3" />
                          {format(new Date(res.date), 'MMM d, yyyy')}
                        </div>
                      </div>
                    </Popup>
                  </Marker>
                );
              })}

              {/* Roadmap Route */}
              {polylinePositions.length > 1 && (
                <Polyline 
                  positions={polylinePositions} 
                  color="#C8A25A" 
                  weight={3} 
                  opacity={0.6} 
                  dashArray="8, 8" 
                />
              )}
            </MapContainer>

            {/* Floating Legend */}
            <div className="absolute bottom-6 right-6 z-[1000] bg-white/90 backdrop-blur-md p-4 rounded-2xl shadow-lg border border-slate-100 space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-3 h-3 rounded-full bg-gold" />
                <span className="text-[10px] font-bold text-slate-600 uppercase tracking-widest">{t('roadmap.route')}</span>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-3 h-3 rounded-full bg-red-500" />
                <span className="text-[10px] font-bold text-slate-600 uppercase tracking-widest">Reservation</span>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-3 h-3 rounded-full bg-slate-300" />
                <span className="text-[10px] font-bold text-slate-600 uppercase tracking-widest">Destination</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Responsive Destinations Browser */}
      <div className="bg-white p-8 rounded-[40px] border border-slate-100 shadow-sm">
        <div className="flex items-center justify-between mb-8">
          <h3 className="text-2xl font-serif font-bold text-slate-900">{t('roadmap.browse')}</h3>
        </div>

        <ScrollStrip className="gap-6 pb-4" fadeFrom="from-white">
          {cities.map((city) => (
            <motion.div 
              key={city.id}
              whileHover={{ y: -5 }}
              onClick={() => {
                setActiveCity(city);
                setView('map');
              }}
              className="min-w-[280px] bg-slate-50 rounded-3xl overflow-hidden border border-slate-100 group cursor-pointer"
            >
              <div className="relative h-40">
                <img src={city.image} alt={city.name} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110" />
                <div className="absolute top-4 left-4 px-3 py-1 bg-white/90 backdrop-blur-sm rounded-xl text-[10px] font-bold text-slate-900">
                  {city.category}
                </div>
              </div>
              <div className="p-6">
                <h4 className="font-bold text-slate-900 mb-1">{city.name}</h4>
                <p className="text-xs text-slate-500 line-clamp-2 mb-4">{ct(city.description)}</p>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1 text-gold">
                    <MapPin className="w-3 h-3" />
                    <span className="text-[10px] font-bold uppercase tracking-widest">{t('roadmap.viewMap')}</span>
                  </div>
                  <ChevronRightIcon className="w-4 h-4 text-slate-300 group-hover:text-gold transition-colors" />
                </div>
              </div>
            </motion.div>
          ))}
        </ScrollStrip>
      </div>
    </div>
  );
};
