// MSJ-250..256: the interactive map is the main way to explore Morocco. Ask it a question, filter by
// mood / season / region, surprise yourself, tap a city for its guide card and add it to your trip.
// Loaded on demand (see Destinations): Leaflet stays out of the first page load. The city list under the
// map works offline; map tiles need a connection like any map.
import React, { useEffect, useMemo, useState } from 'react';
import L from 'leaflet';
import { MapContainer, Marker } from 'react-leaflet';
import { BaseTiles, FitToPoints, MOROCCO_CENTER, MOROCCO_ZOOM } from '../map/MapKit';
import { DrawnRoute, StopPins, stopsFrom } from '../map/RouteAnimation';
import { TripFlyover } from '../map/TripFlyover';
import { useI18n, aiKey, type Key } from '../../services/i18n';
import { AI_ENABLED } from '../../services/brand';
import { useCities } from '../../services/cityService';
import { useContentText } from '../../services/contentI18n';
import { useRoadmap } from '../../hooks/useRoadmap';
import { aiService } from '../../services/aiService';
import { filterCities, parseMapQuery, regionsOf, EMPTY_ANSWER, type MapAnswer, type MapFilters } from '../../services/mapQuery';
import { MOODS, pickSurprise, teaser, type MoodId, type Season } from '../../services/quickTrips';
import { track } from '../../services/telemetry';
import type { City } from '../../types';
import { WhenWho } from '../molecules/WhenWho';
import { applyPlaceFilters, NO_PLACE_FILTERS, type PlaceFilters } from '../../services/cityFilters';

interface ExploreMapProps {
  /** MSJ-307: type/region filters owned by the page (Destinations). The map then hides its own region picker. */
  placeFilters?: PlaceFilters;
  /** MSJ-307: the page shows the cities as cards, so the map's own name list would repeat them. */
  hideCityList?: boolean;
  /** MSJ-307: called with the cities the map currently shows (filters + question), so the page lists the same ones. */
  onListChange?: (cities: City[], asked: boolean) => void;
}

// MSJ-258: one tap runs a ready question. The query stays in English so the offline guide always understands it.
export const STARTERS: { key: Key; query: string }[] = [
  { key: 'map.starter.fes3', query: '3 days from Fès' },
  { key: 'map.starter.beaches', query: 'beaches' },
  { key: 'map.starter.desert', query: 'desert' },
  { key: 'map.starter.mountains', query: 'mountains' },
];

const SEASONS: Season[] = ['spring', 'summer', 'autumn', 'winter'];

const cityIcon = (active: boolean) => L.divIcon({
  className: '',
  html: `<span style="display:block;width:${active ? 26 : 14}px;height:${active ? 26 : 14}px;border-radius:9999px;background:${active ? '#8C6A1C' : '#fff'};border:${active ? 3 : 2}px solid ${active ? '#fff' : '#8C6A1C'};box-shadow:0 2px 6px rgba(0,0,0,.3)"></span>`,
  iconSize: [active ? 26 : 14, active ? 26 : 14],
  iconAnchor: [active ? 13 : 7, active ? 13 : 7],
});

const ExploreMap: React.FC<ExploreMapProps> = ({ placeFilters, hideCityList = false, onListChange }) => {
  const { t } = useI18n();
  const cities = useCities();
  const ct = useContentText(); // MSJ-485
  const { roadmap, addToRoadmap, isInRoadmap } = useRoadmap();
  const regions = useMemo(() => regionsOf(cities), [cities]);

  const [query, setQuery] = useState('');
  const [asked, setAsked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [answer, setAnswer] = useState<MapAnswer>(EMPTY_ANSWER);
  const [notice, setNotice] = useState<string | null>(null);
  const [filters, setFilters] = useState<MapFilters>({ mood: '', season: '', region: '' });
  const [selected, setSelected] = useState<City | null>(null);
  const [playing, setPlaying] = useState(false);

  const controlled = Boolean(placeFilters);
  const shown = useMemo(
    () => applyPlaceFilters(filterCities(cities, controlled ? { ...filters, region: '' } : filters), placeFilters ?? NO_PLACE_FILTERS),
    [cities, filters, placeFilters, controlled],
  );
  const answerIds = new Set(answer.cities.map((c) => c.id));
  // A question (or a surprise) narrows the list to its cities that also pass the filters; otherwise the filters alone decide.
  const shownIds = new Set(shown.map((c) => c.id));
  const list = asked ? answer.cities.filter((c) => shownIds.has(c.id)) : shown;
  const listKey = `${asked ? 'q' : 'f'}:${list.map((c) => c.id).join('|')}`;
  // Keyed on the ids: list is a new array every render.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { onListChange?.(list, asked); }, [listKey]);

  // The route on the map: the answer's route if the question asked one, otherwise the traveller's own trip.
  const tripCities = roadmap
    .map((id) => cities.find((c) => c.id === id))
    .filter((c): c is City => Boolean(c?.coordinates));
  const routeCities = answer.route.length >= 2 ? answer.route : tripCities.length >= 2 ? tripCities : [];
  const routeKey = routeCities.map((c) => c.id).join('|');
  // Keyed on the ids, not the array: routeCities is a new array every render (MSJ-267).
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const stops = useMemo(() => stopsFrom(routeCities.map((c, i) => ({
    day: i + 1, location: c.name, coordinates: c.coordinates, tips: c.description,
  }))), [routeKey]);

  // A new route stops any trip that is playing (MSJ-330).
  useEffect(() => { setPlaying(false); }, [routeKey]);

  const points: [number, number][] = list
    .filter((c) => c.coordinates)
    .map((c) => [c.coordinates!.lat, c.coordinates!.lng]);

  const select = (c: City) => {
    setSelected(c);
    track('destination_opened', { city: c.id });
  };

  const ask = (e: React.FormEvent) => { e.preventDefault(); return run(query); };
  const starter = (q: string) => { setQuery(q); track('chat_question', { source: 'map_starter' }); return run(q, true); };

  const run = async (raw: string, fromStarter = false) => {
    const text = raw.trim();
    setNotice(null);
    if (!text) { setAsked(false); setAnswer(EMPTY_ANSWER); return; }
    setAsked(true);
    if (!fromStarter) track('chat_question', { source: 'map' });
    // AI off (production today): the guide answers at once, labelled as such.
    if (!AI_ENABLED) { setAnswer(parseMapQuery(text, cities)); return; }
    setBusy(true);
    const r = await aiService.mapQuery(text, cities);
    setBusy(false);
    setAnswer(r.data);
    setNotice(r.notice ?? null);
  };

  const surprise = () => {
    const c = pickSurprise(cities);
    if (!c) return;
    setAsked(true);
    setNotice(null);
    setAnswer({ cities: [c], route: [], reason: '', source: 'guide' });
    select(c);
  };

  const sourceLabel = answer.source === 'ai' && AI_ENABLED ? t('map.sourceAi') : t('map.sourceGuide');
  const empty = asked && !busy && list.length === 0;

  return (
    <section aria-labelledby="explore-map-title" className="mt-12 md:mt-16">
      <h2 id="explore-map-title" className="text-2xl md:text-3xl font-serif font-bold text-slate-900 mb-2">
        {t(aiKey('map.title', AI_ENABLED))}
      </h2>
      <p className="text-slate-600 text-sm md:text-base max-w-2xl mb-3">{t(aiKey('map.subtitle', AI_ENABLED))}</p>
      {/* MSJ-209: the full map page with every place listed beside it. */}
      <a href="/map" className="link mb-5 inline-flex min-h-[44px] items-center font-semibold"
        onClick={(e) => { e.preventDefault(); window.history.pushState(null, '', '/map'); window.dispatchEvent(new PopStateEvent('popstate')); window.scrollTo(0, 0); }}>
        {t('mapPage.open')}
      </a>

      <WhenWho />

      <div className="flex flex-wrap gap-2 mb-3" role="group" aria-label={t('map.starters')}>
        {STARTERS.map((st) => (
          <button key={st.key} type="button" onClick={() => starter(st.query)}
            className="min-h-[44px] rounded-full border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-800 hover:border-gold-deep">
            {t(st.key)}
          </button>
        ))}
      </div>

      <form onSubmit={ask} className="flex flex-col sm:flex-row gap-2 mb-4" role="search">
        <label htmlFor="map-ask" className="sr-only">{t('map.ask')}</label>
        <input
          id="map-ask"
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('map.askPlaceholder')}
          className="flex-1 min-h-[44px] rounded-2xl border border-slate-200 px-4 text-base"
        />
        <button type="submit" disabled={busy} className="min-h-[44px] rounded-2xl bg-slate-900 text-white px-5 font-semibold disabled:opacity-60">
          {t('map.askSubmit')}
        </button>
      </form>

      <div className={`grid grid-cols-2 ${controlled ? 'md:grid-cols-3' : 'md:grid-cols-4'} gap-2 mb-4`}>
        <label className="flex flex-col text-xs font-semibold text-slate-700">
          {t('map.mood')}
          <select className="mt-1 min-h-[44px] rounded-xl border border-slate-200 px-3 text-sm font-normal" value={filters.mood}
            onChange={(e) => setFilters({ ...filters, mood: e.target.value as MoodId | '' })}>
            <option value="">{t('map.any')}</option>
            {MOODS.map((m) => <option key={m.id} value={m.id}>{t(m.labelKey as Key)}</option>)}
          </select>
        </label>
        <label className="flex flex-col text-xs font-semibold text-slate-700">
          {t('map.season')}
          <select className="mt-1 min-h-[44px] rounded-xl border border-slate-200 px-3 text-sm font-normal" value={filters.season}
            onChange={(e) => setFilters({ ...filters, season: e.target.value as Season | '' })}>
            <option value="">{t('map.any')}</option>
            {SEASONS.map((s) => <option key={s} value={s}>{t(`map.season.${s}` as Key)}</option>)}
          </select>
        </label>
        {!controlled && <label className="flex flex-col text-xs font-semibold text-slate-700">
          {t('map.region')}
          <select className="mt-1 min-h-[44px] rounded-xl border border-slate-200 px-3 text-sm font-normal" value={filters.region}
            onChange={(e) => setFilters({ ...filters, region: e.target.value })}>
            <option value="">{t('map.any')}</option>
            {regions.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </label>}
        <div className="flex items-end">
          <button type="button" onClick={surprise} className="w-full min-h-[44px] rounded-xl border border-gold-deep text-gold-deep font-semibold px-3">
            {t('map.surprise')}
          </button>
        </div>
      </div>

      {notice && <p role="status" className="text-sm text-amber-800 bg-amber-50 rounded-xl px-3 py-2 mb-3">{notice}</p>}
      {asked && list.length > 0 && (
        <p className="text-xs font-semibold text-slate-600 mb-2">
          {sourceLabel}{answer.reason ? ` · ${answer.reason}` : ''}
        </p>
      )}

      <div className="h-[380px] md:h-[460px] rounded-3xl overflow-hidden border border-slate-100" role="region" aria-label={t('map.explore.label')}>
        <MapContainer center={MOROCCO_CENTER} zoom={MOROCCO_ZOOM} style={{ height: '100%', width: '100%' }} scrollWheelZoom={false}>
          <BaseTiles />
          <FitToPoints points={points} maxZoom={9} />
          {shown.filter((c) => c.coordinates).map((c) => (
            <Marker key={c.id} position={[c.coordinates!.lat, c.coordinates!.lng]} icon={cityIcon(answerIds.has(c.id))}
              title={c.name} alt={c.name} eventHandlers={{ click: () => select(c) }} />
          ))}
          {/* By id: the answer may hold city objects from before the live list loaded (MSJ-267). */}
          {answer.cities.filter((c) => c.coordinates && !shownIds.has(c.id)).map((c) => (
            <Marker key={`a-${c.id}`} position={[c.coordinates!.lat, c.coordinates!.lng]} icon={cityIcon(true)}
              title={c.name} alt={c.name} eventHandlers={{ click: () => select(c) }} />
          ))}
          {stops.length >= 2 && <DrawnRoute key={routeKey} stops={stops} />}
          {stops.length >= 1 && <StopPins stops={stops} dayWord={t('map.day')} />}
          {stops.length >= 2 && <TripFlyover stops={stops} playing={playing} onDone={() => setPlaying(false)} />}
        </MapContainer>
      </div>

      {empty && <p className="text-sm text-slate-600 mt-3">{t('map.empty')}</p>}

      {!hideCityList && <ul className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-2" aria-label={t('map.explore.label')}>
        {list.map((c) => (
          <li key={c.id}>
            <button type="button" onClick={() => select(c)}
              className={`w-full min-h-[44px] rounded-xl border px-3 text-left text-sm font-semibold ${selected?.id === c.id ? 'border-gold-deep bg-gold-soft/30' : 'border-slate-200'}`}>
              {c.name}
            </button>
          </li>
        ))}
      </ul>}

      {selected && (
        <article aria-label={selected.name} className="mt-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 className="text-xl font-serif font-bold text-slate-900">{selected.name}</h3>
              {selected.region && <p className="text-xs text-slate-500">{selected.region}</p>}
            </div>
            <button type="button" onClick={() => setSelected(null)} className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 px-3 text-sm">
              {t('map.close')}
            </button>
          </div>
          {selected.description && <p className="mt-3 text-sm text-slate-700">{teaser({ ...selected, description: ct(selected.description) }) || ct(selected.description)}</p>}
          {selected.highlights.length > 0 && (
            <p className="mt-2 text-xs text-slate-600">{selected.highlights.slice(0, 4).map((h) => ct(h)).join(' · ')}</p>
          )}
          <button
            type="button"
            disabled={isInRoadmap(selected.id)}
            onClick={() => addToRoadmap(selected.id)}
            className="mt-4 min-h-[44px] rounded-xl bg-gold-deep text-white px-5 font-semibold disabled:opacity-70"
          >
            {isInRoadmap(selected.id) ? t('map.inTrip') : t('map.addToTrip')}
          </button>
        </article>
      )}

      {stops.length >= 2 && (
        <button
          type="button"
          aria-pressed={playing}
          onClick={() => setPlaying((p) => !p)}
          className="mt-3 min-h-[44px] w-full rounded-xl bg-slate-900 text-white font-semibold px-4"
        >
          {playing ? t('map.stopTrip') : t('map.playTrip')}
        </button>
      )}

      {answer.route.length >= 2 && (
        <button
          type="button"
          onClick={() => answer.route.forEach((c) => addToRoadmap(c.id))}
          className="mt-4 min-h-[44px] w-full rounded-xl border border-gold-deep text-gold-deep font-semibold px-4"
        >
          {t('map.addRoute')}
        </button>
      )}

      <div id="trip-route" tabIndex={-1} className="mt-6 scroll-mt-24 outline-none">
        <h3 className="text-sm font-semibold text-slate-800 mb-2">{t('map.tripRoute')}</h3>
        {tripCities.length ? (
          <ol className="text-sm text-slate-700 list-decimal pl-5">
            {tripCities.map((c) => <li key={c.id}>{c.name}</li>)}
          </ol>
        ) : (
          <p className="text-sm text-slate-500">{t('map.noTrip')}</p>
        )}
      </div>
    </section>
  );
};

export default ExploreMap;
