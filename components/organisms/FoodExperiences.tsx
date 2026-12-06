
import React from 'react';
import { FOOD_EXPERIENCES } from '../../constants';
import { ExperienceGrid, ExperienceCard } from '../molecules/ExperienceGrid';
import { openBookingRequest } from '../../services/bookingRequest';
import { Utensils, Clock, MapPin } from 'lucide-react';

export const FoodExperiences: React.FC = () => {
  return (
    <ExperienceGrid 
      title="Explore Menus & Food" 
      description="Savor the flavors of Morocco. From street food tours to traditional cooking classes and fine dining."
    >
      {FOOD_EXPERIENCES.map((food) => (
        <ExperienceCard
          key={food.id}
          onRequest={() => openBookingRequest({ kind: 'experience', id: String(food.id), name: food.title, price: food.price })}
          title={food.title}
          subtitle={food.type}
          image={food.image}
          description={food.description}
          price={food.price}
          tags={food.menuHighlights}
          footerInfo={[
            { icon: <Clock className="w-3.5 h-3.5" />, text: food.duration },
            { icon: <MapPin className="w-3.5 h-3.5" />, text: food.city }
          ]}
        />
      ))}
    </ExperienceGrid>
  );
};
