
import React from 'react';
import { City } from '../types';

interface CityCardProps {
  city: City;
  onClick: () => void;
}

export const CityCard: React.FC<CityCardProps> = ({ city, onClick }) => {
  return (
    <div 
      onClick={onClick}
      className="group relative overflow-hidden rounded-2xl cursor-pointer bg-white shadow-sm hover:shadow-xl transition-all duration-300"
    >
      <div className="aspect-[4/5] overflow-hidden">
        <img 
          src={city.image} 
          alt={city.name} 
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
        />
      </div>
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent opacity-60 group-hover:opacity-80 transition-opacity" />
      <div className="absolute bottom-0 left-0 p-6 text-white">
        <h3 className="text-2xl font-bold mb-1 font-serif">{city.name}</h3>
        <p className="text-sm opacity-90 line-clamp-2 mb-3 leading-relaxed">
          {city.description}
        </p>
        <div className="flex flex-wrap gap-2">
          {city.highlights.slice(0, 2).map((h) => (
            <span key={h} className="text-[10px] uppercase tracking-wider bg-white/20 backdrop-blur-md px-2 py-1 rounded">
              {h}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};
