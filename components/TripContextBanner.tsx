import React, { useState } from 'react';
import { readTripDraft, clearTripCities, dayToDate, tripCityName } from '../services/tripDraft';
import { parseExploreParams } from '../services/experienceTaxonomy';
import { useI18n } from '../services/i18n';

// `day` / `city` come from the page when it rewrites its own URL (the /experiences filters).
export const TripContextBanner: React.FC<{ day?: number; city?: string }> = (props) => {
  const { t } = useI18n();
  const [dismissed, setDismissed] = useState(false);
  const [, setTick] = useState(0);
  const draft = readTripDraft();
  const fromUrl = typeof window !== 'undefined' ? parseExploreParams(window.location.search) : {};
  const params = { day: props.day ?? fromUrl.day, city: props.city ?? fromUrl.city };
  const cities = draft.cities;
  if (dismissed || (cities.length === 0 && !params.day)) return null;

  const date = params.day ? dayToDate(draft.startDate, params.day) : undefined;
  const planning = params.day
    ? `${t('trip.planningDay', { n: String(params.day) })}${params.city ? ` ${t('trip.planningIn', { city: params.city })}` : ''}${date ? ` (${date})` : ''}`
    : null;

  return (
    <div className="mx-auto max-w-5xl mb-6 flex items-center justify-between gap-4 rounded-2xl border border-gold/30 bg-gold/10 px-5 py-3 text-sm text-slate-700">
      <span>
        {planning && <strong className="me-2">{planning}.</strong>}
        {cities.length > 0 && <>{t('trip.yourCities', { cities: cities.map(tripCityName).join(', ') })}</>}
      </span>
      <div className="flex items-center gap-3">
        {cities.length > 0 && (
          <button type="button" onClick={() => { clearTripCities(); setTick(n => n + 1); }} className="font-bold text-cedar hover:underline">{t('trip.clearCities')}</button>
        )}
        <button type="button" aria-label={t('trip.dismiss')} onClick={() => setDismissed(true)} className="text-slate-400 hover:text-slate-700">×</button>
      </div>
    </div>
  );
};
