import React, { useState } from 'react';
import { readTripDraft, clearTripCities } from '../services/tripDraft';

export const TripContextBanner: React.FC = () => {
  const [dismissed, setDismissed] = useState(false);
  const [, setTick] = useState(0);
  const cities = readTripDraft().cities;
  if (dismissed || cities.length === 0) return null;

  return (
    <div className="mx-auto max-w-5xl mb-6 flex items-center justify-between gap-4 rounded-2xl border border-gold/30 bg-gold/10 px-5 py-3 text-sm text-slate-700">
      <span>Your trip cities: {cities.join(', ')}</span>
      <div className="flex items-center gap-3">
        <button type="button" onClick={() => { clearTripCities(); setTick(t => t + 1); }} className="font-bold text-cedar hover:underline">Clear trip cities</button>
        <button type="button" aria-label="Dismiss" onClick={() => setDismissed(true)} className="text-slate-400 hover:text-slate-700">×</button>
      </div>
    </div>
  );
};
