import React, { useState } from 'react';
import { RIADS } from '../../constants';
import { ExperienceGrid, ExperienceCard } from '../molecules/ExperienceGrid';
import { ExperienceDetail, type ExperienceDetailItem } from '../molecules/ExperienceDetail';
import { useI18n } from '../../services/i18n';
import { MapPin } from 'lucide-react';

export const RiadCollection: React.FC<{ onOpenCity?: (slug: string) => void }> = ({ onOpenCity }) => {
  const { t } = useI18n();
  const [open, setOpen] = useState<ExperienceDetailItem | null>(null);
  return (
    <>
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
            footerInfo={[{ icon: <MapPin className="w-3.5 h-3.5" />, text: riad.city }]}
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
