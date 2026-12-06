
import React from 'react';
import { RIADS } from '../../constants';
import { parseExploreParams } from '../../services/experienceTaxonomy';
import { ExperienceGrid, ExperienceCard } from '../molecules/ExperienceGrid';
import { MapPin, Star, Coffee, Wifi, Waves } from 'lucide-react';
import { useTripDraft } from '../../hooks/useTripDraft';
import { toggleTripItem } from '../../services/tripDraft';
import { openBookingRequest } from '../../services/bookingRequest';

export const RiadCollection: React.FC = () => {
  const draft = useTripDraft();
  const savedIds = new Set(draft.items.map(i => i.id));
  const city = typeof window !== 'undefined' ? parseExploreParams(window.location.search).city : undefined;
  const inCity = city ? RIADS.filter(r => r.city.toLowerCase() === city.toLowerCase()) : RIADS;
  // Fall back to every riad when the city has none, so the tab is never empty.
  const list = inCity.length > 0 ? inCity : RIADS;
  return (
    <ExperienceGrid 
      title="The Riad Collection" 
      description="Experience authentic Moroccan hospitality in our curated selection of boutique riads, where tradition meets modern luxury."
    >
      {list.map((riad) => (
        <ExperienceCard
          key={riad.id}
          title={riad.name}
          subtitle={riad.city}
          image={riad.image}
          description={riad.description}
          price={riad.price}
          saved={savedIds.has(riad.id)}
          requestKind="riad"
          onRequest={() => openBookingRequest({ kind: 'riad', id: riad.id, name: riad.name, city: riad.city, price: riad.price })}
          onToggleSave={() => toggleTripItem({ id: riad.id, type: 'riad', name: riad.name, city: riad.city, price: riad.price })}
          rating={riad.rating}
          tags={riad.amenities}
          badge={{
            text: riad.availability,
            variant: riad.availability === 'Available' ? 'success' : 
                     riad.availability === 'Limited' ? 'warning' : 'error'
          }}
          footerInfo={[
            { icon: <MapPin className="w-3.5 h-3.5" />, text: riad.city },
            { icon: <Star className="w-3.5 h-3.5" />, text: riad.rating.toString() }
          ]}
        />
      ))}
    </ExperienceGrid>
  );
};
