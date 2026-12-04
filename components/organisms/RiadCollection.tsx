
import React from 'react';
import { RIADS } from '../../constants';
import { ExperienceGrid, ExperienceCard } from '../molecules/ExperienceGrid';
import { MapPin, Coffee, Wifi, Waves } from 'lucide-react';

export const RiadCollection: React.FC = () => {
  return (
    <ExperienceGrid 
      title="The Riad Collection" 
      description="Experience authentic Moroccan hospitality in our curated selection of boutique riads, where tradition meets modern luxury."
    >
      {RIADS.map((riad) => (
        <ExperienceCard
          key={riad.id}
          title={riad.name}
          subtitle={riad.city}
          image={riad.image}
          description={riad.description}
          price={riad.price}
          tags={riad.amenities}
          // MSJ-303: seed ratings and availability are not real, so they are not shown.
          footerInfo={[
            { icon: <MapPin className="w-3.5 h-3.5" />, text: riad.city }
          ]}
        />
      ))}
    </ExperienceGrid>
  );
};
