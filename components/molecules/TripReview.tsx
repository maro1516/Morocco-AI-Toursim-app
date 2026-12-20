// MSJ-515: "Trip review" in the saved-trip view. An offline review of the saved itinerary (route, pace, things worth
// checking) and a short list of add-ons in the trip's cities: catalogue experiences and riads ranked by the trip style,
// Bazaar stalls of those cities, and a car with a driver where a long transfer starts. Same Save to trip and request
// controls as the Experiences page; no price unless a partner confirmed it (MSJ-297). Logic: services/tripReview.ts.
import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, ShoppingBag, Sparkles, MapPin } from 'lucide-react';
import type { City, SavedItinerary, Stall } from '../../types';
import { SmartImage } from '../SmartImage';
import { useI18n } from '../../services/i18n';
import { useFlowI18n, type FlowKey } from '../../services/i18nFlow';
import { useContentText } from '../../services/contentI18n';
import { buildCatalog, type CatalogItem } from '../../services/catalog';
import { toChauffeurItems, useChauffeurRows } from '../../services/chauffeurs';
import { useChauffeurI18n } from '../../services/i18nChauffeur';
import { dataService } from '../../services/dataService';
import { priceText } from '../../services/pricing';
import { toggleTripItem } from '../../services/tripDraft';
import { openBookingRequest, requestButtonLabel, type BookingRequestKind } from '../../services/bookingRequest';
import { useTripDraft } from '../../hooks/useTripDraft';
import { reviewTrip, type AddOn } from '../../services/tripReview';

/** In-app navigation to the Bazaar (App listens to popstate), like openCityPage. */
function openBazaar(): void {
  window.history.pushState(null, '', '/bazaar');
  window.dispatchEvent(new PopStateEvent('popstate'));
  window.scrollTo?.(0, 0);
}

/** Live Bazaar stalls. Empty while loading or when the database is unreachable: sample stalls are never suggested. */
function useLiveStalls(): Stall[] {
  const [stalls, setStalls] = useState<Stall[]>([]);
  useEffect(() => {
    try {
      return dataService.subscribeToStalls((rows) => setStalls(rows));
    } catch {
      return undefined;
    }
  }, []);
  return stalls;
}

const kindFor = (item: CatalogItem): BookingRequestKind =>
  item.category === 'riads' ? 'riad' : item.category === 'chauffeurs' ? 'chauffeur' : 'experience';

export const TripReview: React.FC<{ trip: SavedItinerary; cities: City[]; onNavigate?: () => void }> = ({ trip, cities, onNavigate }) => {
  const { t } = useI18n();
  const { ft } = useFlowI18n();
  const ct = useContentText();
  const { ct: cht } = useChauffeurI18n();
  const chauffeurRows = useChauffeurRows();
  const stalls = useLiveStalls();
  const draft = useTripDraft();
  // Items saved before the review opened are not suggested; one saved from here stays listed as "Saved".
  const [savedBefore] = useState(() => new Set(draft.items.map((i) => i.id)));
  const defaultChauffeurText = cht('card.defaultDesc');
  const catalog = useMemo(
    () => [...buildCatalog(cities), ...toChauffeurItems(chauffeurRows, cities, defaultChauffeurText)],
    [cities, chauffeurRows, defaultChauffeurText],
  );
  const review = useMemo(
    () => reviewTrip({ trip, cities, catalog, stalls, draftItems: draft.items, draftStartDate: draft.startDate, excludeIds: savedBefore }),
    [trip, cities, catalog, stalls, draft.items, draft.startDate, savedBefore],
  );
  const savedIds = new Set(draft.items.map((i) => i.id));

  // A trip whose stages are none of our cities has nothing to review against the catalogue.
  if (!review.cities.length) return null;

  const checks: string[] = [
    ...review.longLegs.map((l) => ft('tr.longLeg', { day: l.day, from: l.from, to: l.to, km: l.km })),
    ...review.emptyDays.map((d) => ft('tr.emptyDay', { day: d })),
    ...(review.missingStays.length ? [ft('tr.noStay', { cities: review.missingStays.join(', ') })] : []),
    ...(review.noDates ? [ft('tr.noDates')] : []),
  ];

  const why = (a: AddOn): string => {
    if (a.kind === 'stall') return ft('tr.why.bazaar', { city: a.city });
    const key = `tr.why.${a.reason}` as FlowKey;
    return ft(key, { city: a.item.city ?? '' });
  };

  const goBazaar = () => { onNavigate?.(); openBazaar(); };

  return (
    <section className="mt-6 rounded-2xl bg-white p-5" aria-labelledby="trip-review-title" data-testid="trip-review">
      <h3 id="trip-review-title" className="mb-3 flex items-center gap-2 font-bold text-slate-900">
        <Sparkles className="h-4 w-4 text-gold-deep" aria-hidden="true" /> {ft('tr.title')}
      </h3>

      <dl className="grid grid-cols-3 gap-2 text-center">
        {([['tr.statDays', review.totalDays], ['tr.statCities', review.cities.length], ['tr.statMoves', review.moves]] as const).map(([k, n]) => (
          <div key={k} className="rounded-xl bg-slate-50 p-3">
            <dt className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{ft(k)}</dt>
            <dd className="text-xl font-bold text-slate-900">{n}</dd>
          </div>
        ))}
      </dl>

      <p className="mt-4 text-xs font-bold uppercase tracking-wider text-slate-500">{ft('tr.route')}</p>
      <ol className="mt-2 flex flex-wrap gap-2">
        {review.stops.map((s) => (
          <li key={`${s.city.id}-${s.firstDay}`} aria-label={ft('tr.stopAria', { city: s.city.name, n: s.days })}
            className="rounded-full bg-gold/10 px-3 py-1 text-xs font-bold text-slate-700">
            {s.city.name} <span className="font-normal text-slate-500">· {s.days}</span>
          </li>
        ))}
      </ol>
      <p className="mt-2 text-sm text-slate-600" data-testid="trip-pace">{ft(`tr.pace.${review.pace}` as FlowKey)}</p>

      <div className="mt-4">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-500">{ft('tr.checks')}</p>
        {checks.length ? (
          <ul className="mt-2 space-y-1.5" data-testid="trip-checks">
            {checks.map((c) => (
              <li key={c} className="flex items-start gap-2 text-sm text-slate-700">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" /> {c}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 flex items-center gap-2 text-sm text-emerald-700">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> {ft('tr.allGood')}
          </p>
        )}
      </div>

      <div className="mt-5">
        <h4 className="font-bold text-slate-900">{ft('tr.addOns')}</h4>
        <p className="mt-1 text-xs text-slate-500">{ft('tr.addOnsHint')}</p>
        {review.addOns.length === 0 && !review.showBazaarLink && <p className="mt-2 text-sm text-slate-500">{ft('tr.noAddOns')}</p>}
        <ul className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2" data-testid="trip-addons">
          {review.addOns.map((a) => a.kind === 'stall' ? (
            <li key={`stall-${a.stall.id}`} className="flex gap-3 rounded-xl border border-slate-100 p-3" data-addon="bazaar">
              <SmartImage src={a.stall.image} alt="" className="h-16 w-16 shrink-0 rounded-lg object-cover" />
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-gold-deep">{why(a)}</p>
                <p className="truncate text-sm font-bold text-slate-900">{a.stall.name}</p>
                <button type="button" onClick={goBazaar} className="mt-2 min-h-[36px] rounded-full bg-cedar px-3 text-xs font-bold text-white hover:bg-slate-900">
                  {ft('tr.stallOpen')}
                </button>
              </div>
            </li>
          ) : (
            <li key={a.item.id} className="flex gap-3 rounded-xl border border-slate-100 p-3" data-addon={a.item.category}>
              <SmartImage src={a.item.image} alt="" className="h-16 w-16 shrink-0 rounded-lg object-cover" />
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-gold-deep">{why(a)}</p>
                <p className="truncate text-sm font-bold text-slate-900">{ct(a.item.title)}</p>
                {a.item.city && <p className="flex items-center gap-1 text-xs text-slate-500"><MapPin className="h-3 w-3" aria-hidden="true" />{a.item.city}</p>}
                {a.item.category !== 'chauffeurs' && <p className="text-xs text-slate-500">{priceText(a.item, ft('exp.priceOnRequest'))}</p>}
                <div className="mt-2 flex flex-wrap gap-2">
                  <button type="button" aria-pressed={savedIds.has(a.item.id)}
                    onClick={() => toggleTripItem({ id: a.item.id, type: a.item.category === 'riads' ? 'riad' : 'experience', name: a.item.title, city: a.item.city })}
                    className={`min-h-[36px] rounded-full border px-3 text-xs font-bold ${savedIds.has(a.item.id) ? 'border-gold-deep bg-gold-deep text-white' : 'border-gold-deep/50 text-cedar hover:border-gold-deep'}`}>
                    {savedIds.has(a.item.id) ? t('trip.saved') : t('trip.save')}
                  </button>
                  <button type="button"
                    onClick={() => openBookingRequest({ kind: kindFor(a.item), id: a.item.id, name: a.item.title, city: a.item.city })}
                    className="min-h-[36px] rounded-full bg-cedar px-3 text-xs font-bold text-white hover:bg-slate-900">
                    {requestButtonLabel(kindFor(a.item))}
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
        {review.showBazaarLink && (
          <div className="mt-3 flex items-start gap-3 rounded-xl bg-slate-50 p-3" data-addon="bazaar-link">
            <ShoppingBag className="mt-0.5 h-5 w-5 shrink-0 text-gold-deep" aria-hidden="true" />
            <div>
              <p className="text-sm font-bold text-slate-900">{ft('xs.bazaar')}</p>
              <p className="text-xs text-slate-600">{ft('xs.bazaarText')}</p>
              <button type="button" onClick={goBazaar} className="mt-2 min-h-[36px] rounded-full border border-cedar px-3 text-xs font-bold text-cedar hover:bg-cedar hover:text-white">
                {ft('xs.bazaarOpen')}
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
