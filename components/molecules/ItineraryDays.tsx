import React from 'react';
import { MapPin, Lightbulb } from 'lucide-react';
import type { City, ItineraryItem } from '../../types';
import { useCities } from '../../services/cityService';
import { StageCity, StagePlaces, cityForStage } from './StagePlaces';

/** Day-by-day view of an itinerary. Used wherever a saved trip is shown.
 *  MSJ-384: a stage whose city is ours links to the city page and lists its stays and restaurants. */
export const ItineraryDays: React.FC<{ days: ItineraryItem[]; cities?: City[]; onOpenCity?: (slug: string) => void }> = ({ days, cities, onOpenCity }) => {
  const live = useCities();
  const list = cities ?? live;
  return (
    <ol className="space-y-4">
      {days.map((d) => {
        const city = cityForStage(d.location, list);
        return (
          <li key={d.day} className="rounded-2xl border border-slate-100 bg-white p-4 sm:p-5">
            <div className="mb-2 flex items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gold/10 text-sm font-bold text-gold-deep">
                {d.day}
              </span>
              <h4 className="flex items-center gap-1.5 font-bold text-slate-900">
                {city ? <StageCity city={city} label={d.location} onOpenCity={onOpenCity} /> : (
                  <><MapPin className="h-4 w-4 text-slate-400" aria-hidden="true" />{d.location}</>
                )}
              </h4>
            </div>
            {d.activities.length > 0 && (
              <ul className="ms-12 list-disc space-y-1 text-sm text-slate-600">
                {d.activities.map((a, i) => <li key={i}>{a}</li>)}
              </ul>
            )}
            {d.tips && (
              <p className="ms-12 mt-3 flex gap-1.5 text-xs text-slate-500">
                <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold" aria-hidden="true" />
                {d.tips}
              </p>
            )}
            <StagePlaces city={city} className="ms-12" />
          </li>
        );
      })}
    </ol>
  );
};
