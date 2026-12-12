import React, { useMemo, useRef, useState } from 'react';
import { ArrowRight, CalendarDays, MapPin } from 'lucide-react';
import { aiKey, useI18n, type Key } from '../services/i18n';
import { AI_ENABLED } from '../services/brand';
import { useCities } from '../services/cityService';
import { guideItinerary } from '../services/guide';
import { SAMPLE_TRIP, teaser, type ReadyTrip } from '../services/quickTrips';
import { pathFor } from '../services/route';
import { senseFor } from '../services/senses';
import { SmartImage } from './SmartImage';

// MSJ-440: a sample itinerary right under the home hero, so visitors see what the planner gives
// before they tap anything. The days come from the offline guide (services/guide.ts) over real
// destinations in data/morocco.json, exactly what the planner builds for this trip while the AI is off.
// No prices, no invented places. While the AI is off the label says it is a sample from the travel
// guide, never AI output. "Customize this trip" hands SAMPLE_TRIP to the planner (?trip=<id>&edit=1),
// which pre-fills days, style, interests and stops and opens the detailed form.

export interface SampleItineraryPreviewProps {
  onCustomize: (trip: ReadyTrip) => void;
}

/** Query the planner reads for the sample: build it (trip=) and open the editable form (edit=1). */
export const sampleTripQuery = (trip: ReadyTrip = SAMPLE_TRIP) => `trip=${encodeURIComponent(trip.id)}&edit=1`;

export const SampleItineraryPreview: React.FC<SampleItineraryPreviewProps> = ({ onCustomize }) => {
  const { t, lang } = useI18n();
  const cities = useCities();
  const [selected, setSelected] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const trip = SAMPLE_TRIP;

  const days = useMemo(
    () => guideItinerary({
      duration: trip.days, interests: trip.interests, budget: 'moderate', season: '',
      roadmapCities: trip.cities, style: trip.style, isBusinessTrip: false, businessHours: 0,
    }).itinerary,
    // cities: the guide reads the current destination list, which may be refreshed from Supabase.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cities, trip],
  );
  if (!days.length) return null;

  const day = days[Math.min(selected, days.length - 1)];
  const city = cities.find((c) => c.name === day.location);
  const href = `${pathFor('planner')}?${sampleTripQuery(trip)}`;

  const onKey = (e: React.KeyboardEvent, i: number) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const dir = document.documentElement.dir === 'rtl' ? -step : step;
    const next = (i + dir + days.length) % days.length;
    setSelected(next);
    tabs.current[next]?.focus();
  };

  return (
    <section aria-labelledby="sample-trip-title" className="rounded-3xl bg-white border border-slate-100 shadow-xl p-5 sm:p-8">
      <p className="text-xs font-bold uppercase tracking-widest text-gold-deep">{t(aiKey('sample.label', AI_ENABLED))}</p>
      <h2 id="sample-trip-title" className="mt-1 text-2xl sm:text-3xl font-serif font-bold text-slate-900">{t(trip.titleKey as Key)}</h2>
      <p className="text-slate-600 mt-1">{t(trip.pitchKey as Key)}</p>

      <div role="tablist" aria-label={t('sample.days')} className="mt-5 flex flex-wrap gap-2">
        {days.map((d, i) => (
          <button
            key={d.day}
            ref={(el) => { tabs.current[i] = el; }}
            type="button"
            role="tab"
            id={`sample-day-${d.day}`}
            aria-selected={i === selected}
            aria-controls="sample-day-panel"
            tabIndex={i === selected ? 0 : -1}
            onClick={() => setSelected(i)}
            onKeyDown={(e) => onKey(e, i)}
            className={`min-h-[44px] inline-flex items-center gap-2 px-4 rounded-full border font-bold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold ${
              i === selected ? 'border-gold bg-gold text-white' : 'border-slate-200 bg-ivoire text-slate-900 hover:border-gold hover:bg-white'
            }`}
          >
            {t('sample.dayTab', { n: String(d.day), place: d.location })}
          </button>
        ))}
      </div>

      <div
        role="tabpanel"
        id="sample-day-panel"
        aria-labelledby={`sample-day-${day.day}`}
        className="mt-4 rounded-2xl overflow-hidden border border-slate-200 bg-ivoire grid grid-cols-1 sm:grid-cols-[220px_1fr]"
      >
        <div className="relative h-40 sm:h-full min-h-[160px] bg-gradient-to-br from-[#E9D8B4] to-[#C65B39]">
          {city?.image && <SmartImage src={city.image} alt={city.name} thumbWidth={500} className="absolute inset-0 w-full h-full object-cover" />}
        </div>
        <div className="p-4 sm:p-5">
          <p className="inline-flex items-center gap-1 text-sm font-bold text-gold-deep">
            <CalendarDays className="w-4 h-4" aria-hidden="true" /> {t('quick.day')} {day.day}
            <span aria-hidden="true">·</span>
            <MapPin className="w-4 h-4" aria-hidden="true" /> {day.location}
          </p>
          {city && <p className="text-sm text-slate-700 mt-1">{senseFor(city.name, lang) ?? teaser(city)}</p>}
          <ul className="mt-3 grid gap-1.5">
            {day.activities.map((a) => (
              <li key={a} className="flex gap-2 text-slate-900">
                <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-gold" />
                <span>{a}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <p className="text-xs text-slate-600 mt-3">{t(aiKey('sample.note', AI_ENABLED))} {t('sample.pace')}</p>

      <a
        href={href}
        onClick={(e) => { e.preventDefault(); onCustomize(trip); }}
        className="mt-4 w-full sm:w-auto min-h-[52px] inline-flex items-center justify-center gap-2 px-8 rounded-2xl bg-gold text-white font-bold text-lg shadow-lg hover:bg-cedar focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold"
      >
        {t('sample.customize')} <ArrowRight className="w-5 h-5 rtl:rotate-180" aria-hidden="true" />
      </a>
    </section>
  );
};
