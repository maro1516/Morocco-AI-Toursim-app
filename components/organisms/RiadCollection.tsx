import React, { useState } from 'react';
import { riads } from '../../data/morocco';
import { parseExploreParams } from '../../services/experienceTaxonomy';
import { ExperienceGrid, ExperienceCard } from '../molecules/ExperienceGrid';
import { ExperienceDetail, type ExperienceDetailItem } from '../molecules/ExperienceDetail';
import { useI18n } from '../../services/i18n';
import { MapPin } from 'lucide-react';
import { useTripDraft } from '../../hooks/useTripDraft';
import { toggleTripItem } from '../../services/tripDraft';
import { openBookingRequest } from '../../services/bookingRequest';

export const RiadCollection: React.FC<{ onOpenCity?: (slug: string) => void }> = ({ onOpenCity }) => {
  const { t } = useI18n();
  const [open, setOpen] = useState<ExperienceDetailItem | null>(null);
  const draft = useTripDraft();
  const savedIds = new Set(draft.items.map(i => i.id));
  // MSJ-418: ?city= from the Trip Planner narrows the riads; every riad shows when the city has none.
  const city = typeof window !== 'undefined' ? parseExploreParams(window.location.search).city : undefined;
  const all = riads();
  const inCity = city ? all.filter(r => r.city.toLowerCase() === city.toLowerCase()) : all;
  const list = inCity.length > 0 ? inCity : all;
  return (
    <>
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
            tags={riad.amenities}
            // MSJ-303: seed ratings and availability are not real, so they are not shown.
            footerInfo={[{ icon: <MapPin className="w-3.5 h-3.5" />, text: riad.city }]}
            // MSJ-417 / MSJ-419: save to the trip draft, or ask the host (no payment). Seed prices stay hidden (MSJ-297).
            saved={savedIds.has(riad.id)}
            onToggleSave={() => toggleTripItem({ id: riad.id, type: 'riad', name: riad.name, city: riad.city })}
            requestKind="riad"
            onRequest={() => openBookingRequest({ kind: 'riad', id: riad.id, name: riad.name, city: riad.city })}
            openLabel={t('detail.open', { title: riad.name })}
            // MSJ-377: the card opens its detail instead of leading nowhere.
            onClick={() => setOpen({ title: riad.name, subtitle: riad.city, image: riad.image, description: riad.description, city: riad.city, tags: riad.amenities })}
          />
        ))}
      </ExperienceGrid>
      <ExperienceDetail item={open} onClose={() => setOpen(null)} onOpenCity={onOpenCity} />
    </>
  );
};
