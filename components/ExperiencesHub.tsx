// MSJ-413/414 (epic MSJ-409): the "Experiences & Riads" page at /experiences, target of the top-bar link and of
// "See Riads & Experiences in [City]". Category pills and a city picker, kept in the URL
// (/experiences?category=riads&city=marrakech) so links land pre-filtered; arriving for a city shows a
// dismissible banner with a "Show All Morocco" reset. Each card can be saved to the trip draft (MSJ-417) or
// requested without payment (MSJ-419); ?day= from the Trip Planner shows which day is being planned (MSJ-418).
// Car with driver offers (published chauffeurs, loaded from the database) are one more category.
import React, { useEffect, useMemo, useState } from 'react';
import { MapPin, X, Info } from 'lucide-react';
import { SmartImage } from './SmartImage';
import { ExperienceDetail, type ExperienceDetailItem } from './molecules/ExperienceDetail';
import { useI18n } from '../services/i18n';
import { useFlowI18n, type FlowKey } from '../services/i18nFlow';
import { useCities } from '../services/cityService';
import { useContentText } from '../services/contentI18n';
import {
  buildCatalog, catalogCounts, catalogQuery, filterCatalog, parseCatalogQuery,
  CATALOG_CATEGORIES, type CatalogFilter,
} from '../services/catalog';
import { priceText } from '../services/pricing';
import { slugify } from '../services/slug';
import { useTripDraft } from '../hooks/useTripDraft';
import { toggleTripItem } from '../services/tripDraft';
import { openBookingRequest, requestButtonLabel } from '../services/bookingRequest';
import { parseExploreParams } from '../services/experienceTaxonomy';
import { TripContextBanner } from './TripContextBanner';
import { ChauffeurCardFacts } from './molecules/ChauffeurCardFacts';
import { CarRentalLinks } from './CarRentalLinks';
import { toChauffeurItems, useChauffeurRows, type ChauffeurCardInfo } from '../services/chauffeurs';
import { useChauffeurI18n } from '../services/i18nChauffeur';

const pill = (on: boolean) =>
  `inline-flex items-center gap-1.5 min-h-[44px] rounded-full border px-4 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-deep ${
    on ? 'border-cedar bg-cedar text-white' : 'border-slate-200 bg-white text-slate-800 hover:border-gold-deep'
  }`;

interface Props {
  onOpenCity?: (slug: string) => void;
}

export const ExperiencesHub: React.FC<Props> = ({ onOpenCity }) => {
  const { t } = useI18n();
  const { ft } = useFlowI18n();
  const cities = useCities();
  const { ct: cht } = useChauffeurI18n();
  const chauffeurRows = useChauffeurRows();
  const defaultChauffeurText = cht('card.defaultDesc');
  const catalog = useMemo(
    () => [...buildCatalog(cities), ...toChauffeurItems(chauffeurRows, cities, defaultChauffeurText)],
    [cities, chauffeurRows, defaultChauffeurText],
  );
  const ct = useContentText(); // MSJ-485: titles and descriptions in French and Spanish (the detail translates its own)
  const [filter, setFilter] = useState<CatalogFilter>(() => parseCatalogQuery(window.location.search));
  // The banner shows when the page was opened for the trip's cities (from the planner or a city page).
  const [context, setContext] = useState(() => filter.cities.length > 0);
  const [open, setOpen] = useState<ExperienceDetailItem | null>(null);
  const draft = useTripDraft();
  const savedIds = new Set(draft.items.map((i) => i.id));
  // The URL is rewritten to the filters below, so the planner's day is read once.
  const [planDay] = useState(() => parseExploreParams(window.location.search).day);

  useEffect(() => {
    const path = `/experiences${catalogQuery(filter)}`;
    if (window.location.pathname + window.location.search !== path) window.history.replaceState(null, '', path);
  }, [filter]);

  const shown = filterCatalog(catalog, filter);
  const counts = catalogCounts(catalog, filter.cities);
  const catalogCities = useMemo(() => {
    const seen = new Map<string, string>();
    for (const i of catalog) if (i.citySlug && i.city) seen.set(i.citySlug, i.city);
    return [...seen.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [catalog]);
  const cityName = (slug: string) => catalogCities.find(([s]) => s === slug)?.[1] ?? cities.find((c) => slugify(c.name) === slug)?.name ?? slug;

  const showAll = () => { setFilter({ category: filter.category, cities: [] }); setContext(false); };

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-6 py-10 md:py-14">
      <h1 className="text-3xl md:text-4xl font-serif font-bold text-slate-900 mb-2">{ft('exp.title')}</h1>
      <p className="text-slate-600 max-w-2xl mb-6">{ft('exp.subtitle')}</p>

      {context && filter.cities.length > 0 && (
        <div role="status" className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl border border-gold/30 bg-gold/5 px-4 py-3" data-trip-context>
          <Info className="w-5 h-5 text-gold-deep shrink-0" aria-hidden="true" />
          <div className="flex-1 min-w-[12rem]">
            <p className="text-sm font-semibold text-slate-900">{ft('exp.context', { cities: filter.cities.map(cityName).join(', ') })}</p>
          </div>
          <button type="button" onClick={showAll} className="min-h-[44px] rounded-xl bg-white border border-slate-200 px-4 text-sm font-bold text-cedar hover:border-gold-deep">
            {ft('exp.showAll')}
          </button>
          <button type="button" onClick={() => setContext(false)} aria-label={ft('exp.dismiss')} className="inline-flex items-center justify-center w-11 h-11 rounded-full text-slate-500 hover:bg-white">
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      <div className="flex flex-col gap-3 mb-4">
        <div className="flex flex-wrap gap-2" role="group" aria-label={ft('exp.categories')}>
          <button type="button" aria-pressed={!filter.category} onClick={() => setFilter({ ...filter, category: '' })} className={pill(!filter.category)}>
            {ft('exp.cat.all')} <span className="font-normal opacity-80">{counts.all}</span>
          </button>
          {CATALOG_CATEGORIES.map((c) => (
            <button key={c} type="button" aria-pressed={filter.category === c}
              onClick={() => setFilter({ ...filter, category: filter.category === c ? '' : c })} className={pill(filter.category === c)}>
              {ft(`exp.cat.${c}` as FlowKey)} <span className="font-normal opacity-80">{counts[c]}</span>
            </button>
          ))}
        </div>
        <label className="flex flex-col text-xs font-semibold text-slate-700 max-w-xs">
          {ft('exp.city')}
          <select className="mt-1 min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal"
            value={filter.cities.length === 1 ? filter.cities[0] : filter.cities.length ? 'trip' : ''}
            onChange={(e) => { const v = e.target.value; if (v !== 'trip') { setFilter({ ...filter, cities: v ? [v] : [] }); setContext(false); } }}>
            <option value="">{ft('exp.allCities')}</option>
            {filter.cities.length > 1 && <option value="trip">{filter.cities.map(cityName).join(', ')}</option>}
            {/* MSJ-480: a city with nothing listed keeps its own option, so the picker shows the filter in use. */}
            {filter.cities.length === 1 && !catalogCities.some(([s]) => s === filter.cities[0]) && <option value={filter.cities[0]}>{cityName(filter.cities[0])}</option>}
            {catalogCities.map(([slug, name]) => <option key={slug} value={slug}>{name}</option>)}
          </select>
        </label>
      </div>

      <p className="mb-4 text-sm text-slate-600" role="status" aria-live="polite">
        {shown.length === 1 ? ft('exp.countOne') : shown.length ? ft('exp.count', { n: shown.length }) : ft('exp.empty')}
      </p>
      {!shown.length && filter.cities.length > 0 && (
        <button type="button" onClick={showAll} className="mb-6 min-h-[44px] rounded-xl bg-cedar px-5 text-sm font-bold text-white">{ft('exp.showAll')}</button>
      )}

      {planDay && <TripContextBanner day={planDay} city={filter.cities[0] ? cityName(filter.cities[0]) : undefined} />}
      <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6" data-catalog>
        {shown.map((item) => {
          const kind = item.category === 'riads' ? 'riad' : item.category === 'chauffeurs' ? 'chauffeur' : 'experience';
          const chauffeur = (item as { chauffeur?: ChauffeurCardInfo }).chauffeur;
          const saved = savedIds.has(item.id);
          return (
            <li key={item.id} className="flex flex-col rounded-2xl bg-white border border-slate-100 shadow-sm overflow-hidden" data-catalog-item={item.category}>
              <button type="button" className="relative aspect-[4/3] overflow-hidden text-start group" aria-label={t('detail.open', { title: item.title })}
                onClick={() => setOpen({
                  title: item.title, subtitle: item.subtitle, image: item.image, description: item.description, city: item.city, tags: item.tags, itinerary: item.itinerary,
                  facts: item.facts?.map((f) => ({ label: f.label === 'duration' ? t('detail.duration') : t('detail.level'), value: f.value })),
                })}>
                <SmartImage src={item.image} alt="" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
                <span className="absolute top-3 start-3 rounded-full bg-white/95 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-800">{ft(`exp.cat.${item.category}` as FlowKey)}</span>
              </button>
              <div className="flex flex-1 flex-col p-4">
                <h2 className="font-serif text-lg font-bold text-slate-900">{ct(item.title)}</h2>
                {item.city && <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-slate-500"><MapPin className="w-3.5 h-3.5" aria-hidden="true" /> {item.city}</p>}
                <p className="mt-2 text-sm text-slate-600 line-clamp-3 flex-1">{ct(item.description)}</p>
                {chauffeur
                  ? <ChauffeurCardFacts info={chauffeur} />
                  : <p className="mt-2 text-xs font-semibold text-slate-500">{priceText(item, ft('exp.priceOnRequest'))}</p>}
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" aria-pressed={saved}
                    onClick={() => toggleTripItem({ id: item.id, type: kind === 'riad' ? 'riad' : 'experience', name: item.title, city: item.city })}
                    className={`min-h-[44px] rounded-full border px-4 text-xs font-bold transition-colors ${saved ? 'border-gold-deep bg-gold-deep text-white' : 'border-gold-deep/50 text-cedar hover:border-gold-deep'}`}>
                    {saved ? t('trip.saved') : t('trip.save')}
                  </button>
                  <button type="button"
                    onClick={() => openBookingRequest({ kind, id: item.id, name: item.title, city: item.city, ...(chauffeur ? { cancellation: chauffeur.facts?.cancellation ?? null } : {}) })}
                    className="min-h-[44px] rounded-full bg-cedar px-4 text-xs font-bold text-white hover:bg-slate-900">
                    {requestButtonLabel(kind)}
                  </button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      <CarRentalLinks />
      <ExperienceDetail item={open} onClose={() => setOpen(null)} onOpenCity={onOpenCity} />
    </div>
  );
};
