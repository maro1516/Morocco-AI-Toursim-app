import React, { useState } from 'react';
import { foodExperiences } from '../../data/morocco';
import { ExperienceGrid, ExperienceCard } from '../molecules/ExperienceGrid';
import { ExperienceDetail, type ExperienceDetailItem } from '../molecules/ExperienceDetail';
import { useI18n } from '../../services/i18n';
import { Clock, MapPin } from 'lucide-react';
import { openBookingRequest } from '../../services/bookingRequest';

export const FoodExperiences: React.FC<{ onOpenCity?: (slug: string) => void }> = ({ onOpenCity }) => {
  const { t } = useI18n();
  const [open, setOpen] = useState<ExperienceDetailItem | null>(null);
  return (
    <>
      <ExperienceGrid
        title="Explore Menus & Food"
        description="Savor the flavors of Morocco. From street food tours to traditional cooking classes and fine dining."
      >
        {foodExperiences().map((food) => (
          <ExperienceCard
            key={food.id}
            title={food.title}
            subtitle={food.type}
            image={food.image}
            description={food.description}
            price={food.price}
            tags={food.menuHighlights}
            footerInfo={[
              { icon: <Clock className="w-3.5 h-3.5" />, text: food.duration },
              { icon: <MapPin className="w-3.5 h-3.5" />, text: food.city },
            ]}
            onRequest={() => openBookingRequest({ kind: 'experience', id: String(food.id), name: food.title, city: food.city })}
            openLabel={t('detail.open', { title: food.title })}
            onClick={() => setOpen({
              title: food.title, subtitle: food.type, image: food.image, description: food.description, city: food.city,
              tags: food.menuHighlights, facts: [{ label: t('detail.duration'), value: food.duration }, { label: t('detail.city'), value: food.city }],
            })}
          />
        ))}
      </ExperienceGrid>
      <ExperienceDetail item={open} onClose={() => setOpen(null)} onOpenCity={onOpenCity} />
    </>
  );
};
