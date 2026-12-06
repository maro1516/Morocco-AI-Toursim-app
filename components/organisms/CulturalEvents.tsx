
import React from 'react';
import { CULTURAL_EVENTS } from '../../constants';
import { ExperienceGrid, ExperienceCard } from '../molecules/ExperienceGrid';
import { openBookingRequest } from '../../services/bookingRequest';
import { Calendar, MapPin, Music } from 'lucide-react';

export const CulturalEvents: React.FC = () => {
  return (
    <ExperienceGrid 
      title="Cultural Events" 
      description="Immerse yourself in the vibrant traditions of Morocco. From world-renowned music festivals to local art exhibitions."
    >
      {CULTURAL_EVENTS.map((event) => (
        <ExperienceCard
          key={event.id}
          onRequest={() => openBookingRequest({ kind: 'experience', id: String(event.id), name: event.name })}
          title={event.name}
          subtitle={event.category}
          image={event.image}
          description={event.description}
          tags={[event.category, event.city]}
          footerInfo={[
            { icon: <Calendar className="w-3.5 h-3.5" />, text: event.date },
            { icon: <MapPin className="w-3.5 h-3.5" />, text: event.city }
          ]}
        />
      ))}
    </ExperienceGrid>
  );
};
