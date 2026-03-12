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
  Info,
  CheckCircle2,
  Clock,
  MapPin,
  Star,
  CalendarDays,
  ChevronRight as ChevronRightIcon
} from 'lucide-react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import { POPULAR_CITIES } from '../../constants';
import { City, ReservationItem } from '../../types';

// Fix for default marker icon in Leaflet
import 'leaflet/dist/leaflet.css';
const DefaultIcon = L.icon({
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});
L.Marker.prototype.options.icon = DefaultIcon;

const MapUpdater: React.FC<{ center: [number, number], zoom: number }> = ({ center, zoom }) => {
  const map = useMap();
  React.useEffect(() => {
    map.setView(center, zoom);
  }, [center, zoom, map]);
  return null;
};

interface RoadmapVisualProps {
  roadmap: string[];
  reservations: ReservationItem[];
}

export const RoadmapVisual: React.FC<RoadmapVisualProps> = ({ roadmap, reservations }) => {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(new Date());
  const [view, setView] = useState<'split' | 'map' | 'calendar'>('split');
  const [hoveredCity, setHoveredCity] = useState<City | null>(null);
  const [activeCity, setActiveCity] = useState<City | null>(null);

  const roadmapCities = useMemo(() => {
    return roadmap.map(id => POPULAR_CITIES.find(c => c.id === id)).filter((c): c is City => c !== undefined);
  }, [roadmap]);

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

  const mapCenter: [number, number] = useMemo(() => {
    if (activeCity?.coordinates) {
      return [activeCity.coordinates.lat, activeCity.coordinates.lng];
    }
    if (roadmapCities.length > 0 && roadmapCities[0].coordinates) {
      return [roadmapCities[0].coordinates.lat, roadmapCities[0].coordinates.lng];
    }
    return [31.7917, -7.0926]; // Morocco center
  }, [roadmapCities, activeCity]);

  const polylinePositions = useMemo(() => {
    return roadmapCities
      .map(c => c.coordinates ? [c.coordinates.lat, c.coordinates.lng] as [number, number] : null)
      .filter((pos): pos is [number, number] => pos !== null);
  }, [roadmapCities]);

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-8">
        <div>
          <h2 className="text-5xl font-serif font-bold text-slate-900 mb-4">Interactive Roadmap</h2>
          <p className="text-slate-600 max-w-xl">Visualize your Moroccan journey through time and space. Browse destinations and manage your reservations on the map.</p>
        </div>
        <div className="flex bg-slate-100 p-1 rounded-2xl">
          <button 
            onClick={() => setView('split')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${view === 'split' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-400'}`}
          >
            <Navigation className="w-4 h-4" /> Split View
          </button>
          <button 
            onClick={() => setView('map')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${view === 'map' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-400'}`}
          >
            <MapIcon className="w-4 h-4" /> Map Only
          </button>
          <button 
            onClick={() => setView('calendar')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${view === 'calendar' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-400'}`}
          >
            <CalendarIcon className="w-4 h-4" /> Calendar Only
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
                        {res.category === 'Hotel' ? '🏨' : '🐪'}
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
                    <p className="text-xs text-slate-400">No reservations for this day.</p>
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
                <span className="text-sm font-bold text-slate-900">Interactive Map</span>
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

            <MapContainer center={mapCenter} zoom={6} style={{ height: '100%', width: '100%' }}>
              <TileLayer
                url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              />
              <MapUpdater center={mapCenter} zoom={6} />
              
              {/* Destinations Markers */}
              {POPULAR_CITIES.map((city) => (
                city.coordinates && (
                  <Marker 
                    key={city.id} 
                    position={[city.coordinates.lat, city.coordinates.lng]} 
                    icon={DefaultIcon}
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
                        <p className="text-xs text-slate-500 line-clamp-2 mb-3">{city.description}</p>
                        
                        <div className="space-y-2">
                          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Top Highlights</p>
                          <div className="flex flex-wrap gap-1">
                            {city.highlights.slice(0, 2).map(h => (
                              <span key={h} className="px-2 py-1 bg-slate-50 rounded-lg text-[10px] text-slate-600 border border-slate-100">
                                {h}
                              </span>
                            ))}
                          </div>
                        </div>

                        <button className="w-full mt-4 py-2 bg-slate-900 text-white rounded-xl text-[10px] font-bold hover:bg-gold transition-all">
                          Explore Destination
                        </button>
                      </div>
                    </Popup>
                  </Marker>
                )
              ))}

              {/* Reservation Markers */}
              {reservations.map((res) => {
                const city = POPULAR_CITIES.find(c => c.id === res.cityId);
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
                      html: `<div class="w-8 h-8 bg-red-500 rounded-full border-2 border-white shadow-lg flex items-center justify-center text-white text-xs">🏨</div>`,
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
                <span className="text-[10px] font-bold text-slate-600 uppercase tracking-widest">Planned Route</span>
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
          <h3 className="text-2xl font-serif font-bold text-slate-900">Browse Destinations</h3>
          <div className="flex gap-2">
            <button className="p-2 bg-slate-50 rounded-xl text-slate-400 hover:text-gold transition-all">
              <Info className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex gap-6 overflow-x-auto pb-4 no-scrollbar">
          {POPULAR_CITIES.map((city) => (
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
                <p className="text-xs text-slate-500 line-clamp-2 mb-4">{city.description}</p>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1 text-gold">
                    <MapPin className="w-3 h-3" />
                    <span className="text-[10px] font-bold uppercase tracking-widest">View on Map</span>
                  </div>
                  <ChevronRightIcon className="w-4 h-4 text-slate-300 group-hover:text-gold transition-colors" />
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
};
