import React, { useState } from 'react';
import { CULTURAL_EVENTS } from '../../constants';
import { ExperienceGrid, ExperienceCard } from '../molecules/ExperienceGrid';
import { ExperienceDetail, type ExperienceDetailItem } from '../molecules/ExperienceDetail';
import { useI18n } from '../../services/i18n';
import { Calendar, MapPin } from 'lucide-react';
import { openBookingRequest } from '../../services/bookingRequest';

export const CulturalEvents: React.FC<{ onOpenCity?: (slug: string) => void }> = ({ onOpenCity }) => {
  const { t } = useI18n();
  const [open, setOpen] = useState<ExperienceDetailItem | null>(null);
  return (
    <>
      <ExperienceGrid
        title="Cultural Events"
        description="Immerse yourself in the vibrant traditions of Morocco. From world-renowned music festivals to local art exhibitions."
      >
        {CULTURAL_EVENTS.map((event) => (
          <ExperienceCard
            key={event.id}
            title={event.name}
            subtitle={event.category}
            image={event.image}
            description={event.description}
            tags={[event.category, event.city]}
            footerInfo={[
              { icon: <Calendar className="w-3.5 h-3.5" />, text: event.date },
              { icon: <MapPin className="w-3.5 h-3.5" />, text: event.city },
            ]}
            onRequest={() => openBookingRequest({ kind: 'experience', id: String(event.id), name: event.name, city: event.city })}
            openLabel={t('detail.open', { title: event.name })}
            onClick={() => setOpen({
              title: event.name, subtitle: event.category, image: event.image, description: event.description, city: event.city,
              facts: [{ label: t('detail.date'), value: event.date }, { label: t('detail.city'), value: event.city }],
            })}
          />
        ))}
      </ExperienceGrid>
      <ExperienceDetail item={open} onClose={() => setOpen(null)} onOpenCity={onOpenCity} />
    </>
  );
};
