
import React, { useState, useEffect } from 'react';
import { 
  DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, DragEndEvent 
} from '@dnd-kit/core';
import { 
  arrayMove, SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy, useSortable 
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useCities } from '../services/cityService';
import { useContentText } from '../services/contentI18n';
import { getDistance, optimizeRoute } from '../services/routeUtils';
import { City } from '../types';
import { useI18n } from '../services/i18n';
import { cityCategoryLabel } from '../services/categoryLabels';
import { MapPin, GripVertical, Trash2, Plus, Navigation, Clock, DollarSign, Sparkles, Map as MapIcon } from 'lucide-react';
import { MapContainer, Marker, Popup, Polyline } from 'react-leaflet';
import { BaseTiles, FitToPoints, MOROCCO_CENTER, MOROCCO_ZOOM } from './map/MapKit';



interface SortableItemProps {
  id: string;
  city: City;
  onRemove: (id: string) => void;
}

const SortableItem: React.FC<SortableItemProps> = ({ id, city, onRemove }) => {
  const { lang } = useI18n();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 100 : 0,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div 
      ref={setNodeRef} 
      style={style} 
      className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm mb-4 flex items-center gap-4 group"
    >
      <div {...attributes} {...listeners} className="cursor-grab active:cursor-grabbing p-2 text-slate-300 hover:text-gold transition-colors">
        <GripVertical className="w-5 h-5" />
      </div>
      <div className="w-16 h-16 rounded-2xl overflow-hidden shrink-0">
        <img src={city.image} className="w-full h-full object-cover" />
      </div>
      <div className="flex-1">
        <h4 className="font-bold text-slate-900">{city.name}</h4>
        <div className="flex items-center gap-2 text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-1">
          <MapPin className="w-3 h-3 text-gold" />
          {cityCategoryLabel(city.category, lang)}
        </div>
      </div>
      <button 
        onClick={() => onRemove(id)}
        className="p-3 text-slate-300 hover:text-rose-500 transition-all opacity-0 group-hover:opacity-100"
      >
        <Trash2 className="w-5 h-5" />
      </button>
    </div>
  );
};

export const TourBuilder: React.FC<{ roadmap: string[], onUpdateRoadmap: (ids: string[]) => void }> = ({ roadmap, onUpdateRoadmap }) => {
  const [selectedCities, setSelectedCities] = useState<City[]>([]);
  const cities = useCities();
  const ct = useContentText(); // MSJ-485

  useEffect(() => {
    setSelectedCities(roadmap.map((id) => cities.find((c) => c.id === id)).filter((c): c is City => c !== undefined));
  }, [roadmap, cities]);

  /** Reorders stops for the shortest drive (deterministic, no AI call needed). */
  const handleOptimize = () => {
    if (selectedCities.length <= 2) return;
    onUpdateRoadmap(optimizeRoute(selectedCities).map((c) => c.id));
  };

  const last = selectedCities[selectedCities.length - 1]?.coordinates;
  const nearby = cities
    .filter((c) => !roadmap.includes(c.id) && c.coordinates)
    .sort((a, b) => (last ? getDistance(last.lat, last.lng, a.coordinates!.lat, a.coordinates!.lng) - getDistance(last.lat, last.lng, b.coordinates!.lat, b.coordinates!.lng) : 0))
    .slice(0, 6);
  const byRegion = cities.reduce<Record<string, City[]>>((acc, c) => {
    (acc[c.region ?? 'Other'] ??= []).push(c);
    return acc;
  }, {});

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      const oldIndex = selectedCities.findIndex(c => c.id === active.id);
      const newIndex = selectedCities.findIndex(c => c.id === over.id);
      const newOrder = arrayMove(selectedCities, oldIndex, newIndex);
      setSelectedCities(newOrder);
      onUpdateRoadmap(newOrder.map((c: City) => c.id));
    }
  };

  const handleRemoveCity = (id: string) => {
    const newOrder = selectedCities.filter(c => c.id !== id);
    setSelectedCities(newOrder);
    onUpdateRoadmap(newOrder.map(c => c.id));
  };

  const handleAddCity = (city: City) => {
    if (selectedCities.some(c => c.id === city.id)) return;
    const newOrder = [...selectedCities, city];
    setSelectedCities(newOrder);
    onUpdateRoadmap(newOrder.map(c => c.id));
  };

  const polylinePositions = selectedCities
    .map(c => c.coordinates ? [c.coordinates.lat, c.coordinates.lng] as [number, number] : null)
    .filter((pos): pos is [number, number] => pos !== null);

  return (
    <div className="max-w-7xl mx-auto px-6 py-12">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-12 gap-8">
        <div>
          <h2 className="text-5xl font-serif font-bold text-slate-900 mb-4">Tour Architect</h2>
          <p className="text-slate-600 max-w-xl">Design your perfect Moroccan odyssey. Drag to reorder, add destinations, and visualize your route in real-time.</p>
        </div>
        <div className="flex gap-3">
          <button 
            onClick={handleOptimize}
            disabled={selectedCities.length <= 2}
            title={selectedCities.length <= 2 ? 'Add at least 3 stops to optimise' : 'Reorder stops for the shortest drive'}
            className="flex items-center gap-2 px-6 py-3 bg-slate-900 text-white rounded-2xl font-bold hover:bg-cedar transition-all shadow-lg shadow-slate-900/10 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Sparkles className="w-5 h-5 text-gold" /> Optimize Route
          </button>
        </div>
      </div>


      <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
        <div className="lg:col-span-1 space-y-8">
          <div className="bg-white p-8 rounded-[40px] border border-slate-100 shadow-sm">
            <h3 className="text-xl font-bold mb-6 flex items-center gap-2">
              <Navigation className="w-5 h-5 text-gold" />
              Your Itinerary
            </h3>
            
            {selectedCities.length > 0 ? (
              <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                <SortableContext items={selectedCities.map(c => c.id)} strategy={verticalListSortingStrategy}>
                  {selectedCities.map((city) => (
                    <SortableItem key={city.id} id={city.id} city={city} onRemove={handleRemoveCity} />
                  ))}
                </SortableContext>
              </DndContext>
            ) : (
              <div className="text-center py-12 bg-slate-50 rounded-3xl border border-dashed border-slate-200">
                <p className="text-slate-500 text-sm">Your roadmap is empty. Add cities below to start building your tour.</p>
              </div>
            )}

            <div className="mt-8 pt-8 border-t border-slate-50">
              <h4 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-4">{last ? 'Nearby stops' : 'Quick Add'}</h4>
              <select
                aria-label="Add any destination"
                value=""
                onChange={(e) => { const c = cities.find((x) => x.id === e.target.value); if (c) handleAddCity(c); }}
                className="w-full mb-3 p-3 bg-slate-50 border border-slate-100 rounded-xl text-sm font-medium text-slate-700"
              >
                <option value="">Add any destination…</option>
                {Object.entries(byRegion).map(([region, list]) => (
                  <optgroup key={region} label={region}>
                    {list.filter((c) => !roadmap.includes(c.id)).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </optgroup>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-3">
                {nearby.map(city => (
                  <button
                    key={city.id}
                    onClick={() => handleAddCity(city)}
                    className="flex items-center gap-2 p-3 bg-slate-50 rounded-xl border border-slate-100 hover:border-gold/40 transition-all text-left group"
                  >
                    <Plus className="w-4 h-4 text-gold group-hover:scale-110 transition-transform" />
                    <span className="text-xs font-bold text-slate-700">{city.name}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="bg-slate-900 rounded-[40px] p-8 text-white">
            <h3 className="text-xl font-serif font-bold mb-6">Route Insights</h3>
            <div className="space-y-6">
              <div className="flex justify-between items-center p-4 bg-white/5 rounded-2xl">
                <div className="flex items-center gap-3">
                  <Clock className="w-5 h-5 text-blue-400" />
                  <span className="text-sm text-white/60">Total Travel Time</span>
                </div>
                <span className="text-sm font-bold">~14.5 Hours</span>
              </div>
              <div className="flex justify-between items-center p-4 bg-white/5 rounded-2xl">
                <div className="flex items-center gap-3">
                  <DollarSign className="w-5 h-5 text-emerald-400" />
                  <span className="text-sm text-white/60">Estimated Fuel/Fees</span>
                </div>
                <span className="text-sm font-bold">~$180</span>
              </div>
              <div className="p-4 bg-gold/10 border border-gold/20 rounded-2xl">
                <p className="text-xs text-gold leading-relaxed">
                  <span className="font-bold">Pro Tip:</span> Reordering your route to start in Tangier and end in Agadir could save you up to 3 hours of travel time.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-2">
          <div className="bg-white rounded-[40px] shadow-xl overflow-hidden border border-slate-100 h-[700px] relative">
            <div className="absolute top-6 left-6 z-[1000] bg-white/90 backdrop-blur-md px-6 py-3 rounded-2xl shadow-lg border border-slate-100 flex items-center gap-3">
              <MapIcon className="w-5 h-5 text-gold" />
              <span className="text-sm font-bold text-slate-900">Interactive Roadmap</span>
            </div>
            <MapContainer center={MOROCCO_CENTER} zoom={MOROCCO_ZOOM} style={{ height: '100%', width: '100%' }}>
              <BaseTiles />
              <FitToPoints points={polylinePositions} />
              {selectedCities.map((city, idx) => (
                city.coordinates && (
                  <Marker key={city.id} position={[city.coordinates.lat, city.coordinates.lng]}>
                    <Popup>
                      <div className="p-2">
                        <div className="flex items-center gap-2 mb-2">
                          <span className="w-6 h-6 rounded-full bg-gold text-white flex items-center justify-center text-[10px] font-bold">
                            {idx + 1}
                          </span>
                          <h4 className="font-bold text-slate-900">{city.name}</h4>
                        </div>
                        <img src={city.image} className="w-full h-24 object-cover rounded-lg mb-2" />
                        <p className="text-[10px] text-slate-500 line-clamp-2">{ct(city.description)}</p>
                      </div>
                    </Popup>
                  </Marker>
                )
              ))}
              {polylinePositions.length > 1 && (
                <Polyline positions={polylinePositions} color="#C8A25A" weight={4} opacity={0.8} dashArray="12, 12" />
              )}
            </MapContainer>
          </div>
        </div>
      </div>
    </div>
  );
};
