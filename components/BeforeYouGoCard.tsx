// Before you go: a small taste card for a city in a trip. Photo, what it is, three highlights,
// and the Explorer quest it counts toward. Reads only data the app already has.
import React from 'react';
import { Compass, CheckCircle2 } from 'lucide-react';
import type { City } from '../types';
import { citySlug } from '../services/slug';
import { beforeYouGo } from '../services/beforeYouGo';

const QUEST_LABEL: Record<string, string> = {
  'blue-pearl': 'Blue Pearl',
  imperial: 'Imperial',
  dunes: 'Dunes',
  atlantic: 'Atlantic',
  'high-atlas': 'High Atlas',
};

export function BeforeYouGoCard({ city, placeIds, hasSaharaPack }: { city: City; placeIds: string[]; hasSaharaPack: boolean }) {
  const q = beforeYouGo(city.id, placeIds, hasSaharaPack);
  const highlights = city.highlights.slice(0, 3);
  return (
    <div className="rounded-xl border border-stone-200 bg-white overflow-hidden" data-testid="before-you-go">
      {city.image && <img src={city.image} alt={city.name} className="h-32 w-full object-cover" loading="lazy" />}
      <div className="p-3 space-y-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-stone-800">
          <Compass className="h-4 w-4 text-amber-600" aria-hidden /> Before you go: {city.name}
        </div>
        {city.description && <p className="text-xs text-stone-600 line-clamp-2">{city.description}</p>}
        {highlights.length > 0 && (
          <ul className="text-xs text-stone-700 list-disc pl-4">
            {highlights.map((h) => <li key={h}>{h}</li>)}
          </ul>
        )}
        {q.questId && (
          <div className="text-xs flex items-center gap-1 text-stone-700">
            {q.complete && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden />}
            <span>
              {QUEST_LABEL[q.questId]} quest: {q.done} of {q.total}
              {!q.complete && q.nextCityName ? ` · next: ${q.nextCityName}` : ''}
            </span>
          </div>
        )}
        <a href={`/destinations/${citySlug(city.name)}`} className="text-xs font-medium text-amber-700 hover:underline">
          Explore {city.name}
        </a>
      </div>
    </div>
  );
}
