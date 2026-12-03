
import React from 'react';
import { SAHARA_TREKS } from '../../constants';
import { ExperienceGrid, ExperienceCard } from '../molecules/ExperienceGrid';
import { Clock, Mountain, Sun } from 'lucide-react';

export const SaharaTreks: React.FC = () => {
  return (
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
            { icon: <Mountain className="w-3.5 h-3.5" />, text: trek.difficulty }
          ]}
        />
      ))}
    </ExperienceGrid>
  );
};
