// MSJ-307: one row of filters for the destination list: type chips with counts, a region picker with counts,
// and a clear button. Controlled, so the Destinations grid and the Explore map (MSJ-209) can share one state.
import React, { useMemo } from 'react';
import { X } from 'lucide-react';
import { useI18n, type Key } from '../../services/i18n';
import { CITY_TYPES, hasPlaceFilters, NO_PLACE_FILTERS, placeFilterCounts, type CityType, type PlaceFilters } from '../../services/cityFilters';
import type { City } from '../../types';

interface Props {
  cities: Pick<City, 'category' | 'region'>[];
  value: PlaceFilters;
  onChange: (next: PlaceFilters) => void;
  /** id of the list the filters control, for aria-controls. */
  controls?: string;
}

const chip = (on: boolean) =>
  `inline-flex items-center gap-1.5 min-h-[44px] rounded-full border px-4 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-deep ${
    on ? 'border-cedar bg-cedar text-white' : 'border-slate-200 bg-white text-slate-800 hover:border-gold-deep'
  }`;

export const CityFilterBar: React.FC<Props> = ({ cities, value, onChange, controls }) => {
  const { t } = useI18n();
  const counts = useMemo(() => placeFilterCounts(cities, value), [cities, value]);
  const regions = useMemo(() => Object.keys(counts.regions).sort((a, b) => a.localeCompare(b)), [counts]);
  const setType = (type: CityType | '') => onChange({ ...value, type: value.type === type ? '' : type });

  return (
    <div className="flex flex-col gap-3" data-city-filters>
      <div className="flex flex-wrap gap-2" role="group" aria-label={t('filter.type')}>
        <button type="button" aria-pressed={!value.type} aria-controls={controls} onClick={() => setType('')} className={chip(!value.type)}>
          {t('filter.all')} <span className="font-normal opacity-80">{counts.all}</span>
        </button>
        {CITY_TYPES.filter((ty) => counts.types[ty] > 0 || value.type === ty).map((ty) => (
          <button key={ty} type="button" aria-pressed={value.type === ty} aria-controls={controls} onClick={() => setType(ty)} className={chip(value.type === ty)}>
            {t(`filter.type.${ty}` as Key)} <span className="font-normal opacity-80">{counts.types[ty]}</span>
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex flex-col text-xs font-semibold text-slate-700 min-w-[12rem]">
          {t('map.region')}
          <select
            className="mt-1 min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal"
            value={value.region}
            aria-controls={controls}
            onChange={(e) => onChange({ ...value, region: e.target.value })}
          >
            <option value="">{t('filter.allRegions')}</option>
            {regions.map((r) => <option key={r} value={r}>{r} ({counts.regions[r]})</option>)}
          </select>
        </label>
        {hasPlaceFilters(value) && (
          <button type="button" onClick={() => onChange(NO_PLACE_FILTERS)}
            className="inline-flex items-center gap-1 min-h-[44px] rounded-xl px-3 text-sm font-semibold text-slate-700 hover:text-gold-deep">
            <X className="w-4 h-4" aria-hidden="true" /> {t('filter.clear')}
          </button>
        )}
      </div>
    </div>
  );
};
