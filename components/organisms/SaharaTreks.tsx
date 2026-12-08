import React, { useState } from 'react';
import { SAHARA_TREKS } from '../../constants';
import { ExperienceGrid, ExperienceCard } from '../molecules/ExperienceGrid';
import { ExperienceDetail, type ExperienceDetailItem } from '../molecules/ExperienceDetail';
import { useI18n } from '../../services/i18n';
import { Clock, Mountain } from 'lucide-react';

// The trek data has no city field: the start town is the city the traveller adds or opens.
const TREK_CITY: Record<string, string> = { 'trek-01': 'Merzouga', 'trek-02': 'Zagora' };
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
        {SAHARA_TREKS.map((trek) => (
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
            onRequest={() => openBookingRequest({ kind: 'experience', id: String(trek.id), name: trek.title, city: TREK_CITY[trek.id] })}
            openLabel={t('detail.open', { title: trek.title })}
            onClick={() => setOpen({
              title: trek.title, subtitle: trek.difficulty, image: trek.image, description: trek.description,
              city: TREK_CITY[trek.id], tags: trek.highlights, itinerary: trek.itinerary,
              facts: [{ label: t('detail.duration'), value: trek.duration }, { label: t('detail.level'), value: trek.difficulty }],
            })}
          />
        ))}
      </ExperienceGrid>
      <ExperienceDetail item={open} onClose={() => setOpen(null)} onOpenCity={onOpenCity} />
    </>
  );
};
