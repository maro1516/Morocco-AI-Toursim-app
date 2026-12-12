import React, { useState } from 'react';
import { treks } from '../../data/morocco';
import { ExperienceGrid, ExperienceCard } from '../molecules/ExperienceGrid';
import { ExperienceDetail, type ExperienceDetailItem } from '../molecules/ExperienceDetail';
import { useI18n } from '../../services/i18n';
import { Clock, Mountain } from 'lucide-react';
import { openBookingRequest } from '../../services/bookingRequest';

export const SaharaTreks: React.FC<{ onOpenCity?: (slug: string) => void }> = ({ onOpenCity }) => {
  const { t } = useI18n();
  const [open, setOpen] = useState<ExperienceDetailItem | null>(null);
  return (
    <>
      <ExperienceGrid
        title="Sahara Treks"
        description="Embark on an unforgettable journey into the heart of the Sahara. From camel caravans to luxury desert camps, discover the magic of the dunes."
      >
        {treks().map((trek) => (
          <ExperienceCard
            key={trek.id}
            title={trek.title}
            subtitle={trek.difficulty}
            image={trek.image}
            description={trek.description}
            price={trek.price}
            tags={trek.highlights}
            footerInfo={[
              { icon: <Clock className="w-3.5 h-3.5" />, text: trek.duration },
              { icon: <Mountain className="w-3.5 h-3.5" />, text: trek.difficulty },
            ]}
            onRequest={() => openBookingRequest({ kind: 'experience', id: String(trek.id), name: trek.title, city: trek.city })}
            openLabel={t('detail.open', { title: trek.title })}
            onClick={() => setOpen({
              title: trek.title, subtitle: trek.difficulty, image: trek.image, description: trek.description,
              city: trek.city, tags: trek.highlights, itinerary: trek.itinerary,
              facts: [{ label: t('detail.duration'), value: trek.duration }, { label: t('detail.level'), value: trek.difficulty }],
            })}
          />
        ))}
      </ExperienceGrid>
      <ExperienceDetail item={open} onClose={() => setOpen(null)} onOpenCity={onOpenCity} />
    </>
  );
};
