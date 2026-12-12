import React, { useId } from 'react';
import { MapPin, BedDouble, UtensilsCrossed } from 'lucide-react';
import type { City, Place } from '../../types';
import { useI18n } from '../../services/i18n';
import { citySlug } from '../../services/slug';
import { canShowPrice, priceText } from '../../services/pricing';
import { openBookingRequest, requestButtonLabel } from '../../services/bookingRequest';
import { toggleTripItem } from '../../services/tripDraft';
import { useTripDraft } from '../../hooks/useTripDraft';

// MSJ-384 (Z8): an itinerary stage is never plain text when its city is ours. The city name opens the city page
// (/destinations/<slug>) and the stage lists up to 3 stays and 3 restaurants from that city's `places`, each with the
// same "Save to trip" and request controls as the Experiences catalogue. A kind with no places shows nothing.

export const STAGE_LIMIT = 3;

/** Lower-case and strip accents so "Fes", "Fès" and "FÈS" match (same rule as cityService.findCity). */
const norm = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase();

/** The city a stage's location names ("Marrakech", "Marrakech medina", "Fès"), or undefined. */
export function cityForStage(location: string, cities: City[]): City | undefined {
  const key = norm(location);
  if (!key) return undefined;
  return cities.find((c) => norm(c.name) === key || c.id === location)
    // The longest contained name wins, so "Volubilis & Moulay Idriss" beats a shorter name inside it.
    ?? [...cities].filter((c) => key.includes(norm(c.name))).sort((a, b) => b.name.length - a.name.length)[0]
    ?? cities.find((c) => norm(c.name).startsWith(key));
}

/** Stays (hotels, camps) and restaurants of a city, at most STAGE_LIMIT of each, in data order. */
export function stagePlaces(city: City | undefined): { stays: Place[]; restaurants: Place[] } {
  const places = city?.places ?? [];
  return {
    stays: places.filter((p) => p.category === 'Hotel' || p.category === 'Camp').slice(0, STAGE_LIMIT),
    restaurants: places.filter((p) => p.category === 'Restaurant').slice(0, STAGE_LIMIT),
  };
}

/** In-app navigation to the city page: a real href (new tab works), pushState otherwise, like ExplorerQuests. */
export function openCityPage(slug: string): void {
  window.history.pushState(null, '', `/destinations/${slug}`);
  window.dispatchEvent(new PopStateEvent('popstate'));
  window.scrollTo?.(0, 0);
}

/** The stage's city name as a link to its city page. `onOpenCity` replaces the default navigation (e.g. close a modal first). */
export const StageCity: React.FC<{ city: City; label?: string; onOpenCity?: (slug: string) => void }> = ({ city, label, onOpenCity }) => {
  const { t } = useI18n();
  const slug = citySlug(city);
  const onClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (onOpenCity) onOpenCity(slug);
    else openCityPage(slug);
  };
  return (
    <a href={`/destinations/${slug}`} onClick={onClick} data-stage-city={slug}
      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg text-cedar underline decoration-gold/60 underline-offset-4 hover:text-gold-deep focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold">
      <MapPin className="h-4 w-4 shrink-0 text-gold-deep" aria-hidden="true" />
      <span>{label ?? city.name}</span>
      <span className="sr-only">, {t('stage.cityGuide')}</span>
    </a>
  );
};

const PlaceRow: React.FC<{ place: Place; city: City; kind: 'riad' | 'experience'; saved: boolean }> = ({ place, city, kind, saved }) => {
  const { t } = useI18n();
  const nameId = useId();
  const verified = canShowPrice(place as Place & { priceVerified?: boolean });
  return (
    <li className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2" data-stage-place={place.id}>
      <span id={nameId} className="min-w-0 flex-1 text-sm font-semibold text-slate-800">{place.name}</span>
      {verified && <span className="text-xs font-semibold text-slate-600" data-price-verified>{priceText(place as Place & { priceVerified?: boolean }, '')}</span>}
      <button type="button" aria-pressed={saved} aria-describedby={nameId}
        onClick={() => toggleTripItem({ id: place.id, type: kind, name: place.name, city: city.name })}
        className={`min-h-[44px] rounded-full border px-3 text-xs font-bold transition-colors ${saved ? 'border-gold-deep bg-gold-deep text-white' : 'border-gold-deep/50 text-cedar hover:border-gold-deep'}`}>
        {saved ? t('trip.saved') : t('trip.save')}
      </button>
      <button type="button" aria-describedby={nameId}
        onClick={() => openBookingRequest({ kind, id: place.id, name: place.name, city: city.name })}
        className="min-h-[44px] rounded-full bg-cedar px-3 text-xs font-bold text-white hover:bg-slate-900">
        {requestButtonLabel(kind)}
      </button>
    </li>
  );
};

/** "Where to stay" / "Where to eat" for one stage. Renders nothing when the city has neither. */
export const StagePlaces: React.FC<{ city: City | undefined; className?: string }> = ({ city, className }) => {
  const { t } = useI18n();
  const draft = useTripDraft();
  const { stays, restaurants } = stagePlaces(city);
  if (!city || (!stays.length && !restaurants.length)) return null;
  const savedIds = new Set(draft.items.map((i) => i.id));
  const section = (title: string, Icon: typeof BedDouble, list: Place[], kind: 'riad' | 'experience', key: string) => list.length > 0 && (
    <section className="mt-3" aria-label={`${title}: ${city.name}`} data-stage-section={key}>
      <h5 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600">
        <Icon className="h-3.5 w-3.5 text-gold-deep" aria-hidden="true" /> {title}
      </h5>
      <ul className="space-y-2">
        {list.map((p) => <PlaceRow key={p.id} place={p} city={city} kind={kind} saved={savedIds.has(p.id)} />)}
      </ul>
    </section>
  );
  return (
    <div className={className} data-stage-places={citySlug(city)}>
      {section(t('stage.stay'), BedDouble, stays, 'riad', 'stay')}
      {section(t('stage.eat'), UtensilsCrossed, restaurants, 'experience', 'eat')}
    </div>
  );
};
