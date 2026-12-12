// MSJ-209: the Explore map page (/map). The map on one side, the same places as a list on the other
// (the list is the map's text alternative, and on a phone it sits under the map). Selecting in the list
// highlights the pin and the other way round; the list follows the visible map area; pins merge into
// numbered clusters when zoomed out. Suggestions are rules over our own data, labelled as AI only when AI is on.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { MapContainer, Marker, useMap, useMapEvents } from 'react-leaflet';
import { BaseTiles, FitToPoints } from './map/MapKit';
import { useI18n, aiKey, type Key } from '../services/i18n';
import { AI_ENABLED } from '../services/brand';
import { useCities } from '../services/cityService';
import { useContentText } from '../services/contentI18n';
import { useRoadmap } from '../hooks/useRoadmap';
import { citySlug } from '../services/slug';
import { track } from '../services/telemetry';
import {
  mapItems, filterItems, itemCounts, inBounds, clusterItems, suggestCities, seasonOf,
  ITEM_KINDS, NO_ITEM_FILTERS, type Bounds, type ItemFilters, type MapItem,
} from '../services/mapItems';

const pinIcon = (kind: MapItem['kind'], active: boolean) => {
  const size = active ? 28 : kind === 'city' ? 16 : 12;
  const fill = active ? '#8C6A1C' : kind === 'city' ? '#fff' : '#0F4C3A';
  const ring = active ? '#fff' : kind === 'city' ? '#8C6A1C' : '#fff';
  return L.divIcon({
    className: '',
    html: `<span style="display:block;width:${size}px;height:${size}px;border-radius:9999px;background:${fill};border:${active ? 3 : 2}px solid ${ring};box-shadow:0 2px 6px rgba(0,0,0,.3)"></span>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
};

const clusterIcon = (n: number) => L.divIcon({
  className: '',
  html: `<span style="display:flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:9999px;background:#0F4C3A;color:#fff;font:700 13px system-ui;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.3)">${n}</span>`,
  iconSize: [34, 34],
  iconAnchor: [17, 17],
});

/** Reports the visible area and zoom after every move. */
const ViewWatcher: React.FC<{ onView: (b: Bounds, zoom: number) => void }> = ({ onView }) => {
  const report = (m: L.Map) => {
    const b = m.getBounds();
    onView({ south: b.getSouth(), west: b.getWest(), north: b.getNorth(), east: b.getEast() }, m.getZoom());
  };
  const map = useMapEvents({ moveend: (e) => report(e.target), zoomend: (e) => report(e.target) });
  useEffect(() => { if (typeof map.getBounds === 'function') report(map); }, [map]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
};

/** Brings the map to a place picked in the list (not when the pin itself was tapped). */
const FlyTo: React.FC<{ target: MapItem | null; nonce: number }> = ({ target, nonce }) => {
  const map = useMap();
  useEffect(() => {
    if (target && typeof map.setView === 'function') map.setView([target.lat, target.lng], Math.max(map.getZoom(), 9));
  }, [nonce]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
};

export const ExploreMapPage: React.FC<{ go?: (tab: string, opts?: { city?: string }) => void }> = ({ go }) => {
  const { t } = useI18n();
  const cities = useCities();
  const ct = useContentText(); // MSJ-485
  const { addToRoadmap, isInRoadmap } = useRoadmap();
  const items = useMemo(() => mapItems(cities), [cities]);
  const regions = useMemo(() => [...new Set(items.map((i) => i.region).filter(Boolean) as string[])].sort(), [items]);

  const [filters, setFilters] = useState<ItemFilters>(NO_ITEM_FILTERS);
  const [bounds, setBounds] = useState<Bounds | null>(null);
  const [zoom, setZoom] = useState(5);
  const [followMap, setFollowMap] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [fly, setFly] = useState(0);
  const [fitKey, setFitKey] = useState(0);
  const rows = useRef(new Map<string, HTMLButtonElement>());
  const mapRef = useRef<L.Map | null>(null);

  const filtered = useMemo(() => filterItems(items, filters), [items, filters]);
  const counts = useMemo(() => itemCounts(items, filters), [items, filters]);
  const listed = followMap && bounds ? filtered.filter((i) => inBounds(i, bounds)) : filtered;
  const clusters = useMemo(() => clusterItems(filtered, zoom), [filtered, zoom]);
  const selected = items.find((i) => i.id === selectedId) ?? null;
  const suggestions = useMemo(() => suggestCities(cities, selected, seasonOf(new Date())), [cities, selected]);
  // Fit once per filter change (and on "Show all of Morocco"), never on selection: the traveller keeps their view.
  const fitPoints = useMemo<[number, number][]>(() => filtered.map((i) => [i.lat, i.lng]), [filtered]); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (i: MapItem, from: 'list' | 'map') => {
    setSelectedId(i.id);
    track('destination_opened', { city: i.cityId, source: `map_page_${from}` });
    if (from === 'list') setFly((n) => n + 1);
    else rows.current.get(i.id)?.scrollIntoView?.({ block: 'nearest' });
  };

  // A filter that hides the selected place clears the selection.
  useEffect(() => { if (selectedId && !filtered.some((i) => i.id === selectedId)) setSelectedId(null); }, [filtered, selectedId]);

  const kindLabel = (k: MapItem['kind']) => t(`mapPage.kind.${k}` as Key);
  const openCity = (cityId: string) => {
    const c = cities.find((x) => x.id === cityId);
    if (c && go) go('destinations', { city: citySlug(c) });
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 md:py-12">
      <h1 className="text-3xl md:text-4xl font-serif font-bold text-slate-900">{t('mapPage.title')}</h1>
      <p className="mt-2 max-w-2xl text-slate-600">{t('mapPage.subtitle')}</p>

      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label={t('mapPage.kindLabel')}>
        <button type="button" aria-pressed={!filters.kind} onClick={() => setFilters({ ...filters, kind: '' })}
          className={`min-h-[44px] rounded-full border px-4 text-sm font-semibold ${!filters.kind ? 'border-gold-deep bg-gold-deep text-white' : 'border-slate-200 bg-white text-slate-800'}`}>
          {t('mapPage.all')} ({counts.all})
        </button>
        {ITEM_KINDS.filter((k) => counts.kinds[k] > 0).map((k) => (
          <button key={k} type="button" aria-pressed={filters.kind === k} onClick={() => setFilters({ ...filters, kind: filters.kind === k ? '' : k })}
            className={`min-h-[44px] rounded-full border px-4 text-sm font-semibold ${filters.kind === k ? 'border-gold-deep bg-gold-deep text-white' : 'border-slate-200 bg-white text-slate-800'}`}>
            {kindLabel(k)} ({counts.kinds[k]})
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-end gap-x-3 gap-y-1">
        <label className="flex flex-col text-xs font-semibold text-slate-700 w-full sm:w-64">
          {t('map.region')}
          <select value={filters.region} onChange={(e) => setFilters({ ...filters, region: e.target.value })}
            className="mt-1 min-h-[44px] rounded-xl border border-slate-200 px-3 text-sm font-normal">
            <option value="">{t('map.any')}</option>
            {regions.map((r) => <option key={r} value={r}>{r} ({counts.regions[r] ?? 0})</option>)}
          </select>
        </label>
        <label className="inline-flex min-h-[44px] items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" checked={followMap} onChange={(e) => setFollowMap(e.target.checked)} className="h-5 w-5 accent-[#8C6A1C]" />
          {t('mapPage.follow')}
        </label>
        <button type="button" onClick={() => setFitKey((n) => n + 1)} className="btn-secondary ms-auto px-4 text-sm">
          {t('mapPage.showAll')}
        </button>
      </div>

      <div className="mt-4 grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_22rem] gap-5">
        <div className="h-[55vh] min-h-[320px] md:h-[640px] rounded-3xl overflow-hidden border border-slate-100" role="region"
          aria-label={t('mapPage.mapLabel')}>
          <MapContainer ref={mapRef} center={[31.5, -7]} zoom={5} style={{ height: '100%', width: '100%' }} scrollWheelZoom={false}>
            <BaseTiles />
            <FitToPoints key={fitKey} points={fitPoints} maxZoom={9} />
            <ViewWatcher onView={(b, z) => { setBounds(b); setZoom(z); }} />
            <FlyTo target={selected} nonce={fly} />
            {clusters.map((cl) => cl.items.length > 1 ? (
              <Marker key={cl.id} position={[cl.lat, cl.lng]} icon={clusterIcon(cl.items.length)}
                title={t('mapPage.cluster', { n: String(cl.items.length) })} alt={t('mapPage.cluster', { n: String(cl.items.length) })}
                eventHandlers={{ click: () => { mapRef.current?.fitBounds(L.latLngBounds(cl.items.map((i) => [i.lat, i.lng] as [number, number])), { padding: [40, 40], maxZoom: 10 }); } }} />
            ) : (
              <Marker key={cl.id} position={[cl.lat, cl.lng]} icon={pinIcon(cl.items[0].kind, cl.items[0].id === selectedId)}
                title={cl.items[0].name} alt={cl.items[0].name} zIndexOffset={cl.items[0].id === selectedId ? 1000 : 0}
                eventHandlers={{ click: () => pick(cl.items[0], 'map') }} />
            ))}
          </MapContainer>
        </div>

        <aside aria-labelledby="map-list-title" className="flex flex-col min-w-0">
          <h2 id="map-list-title" className="text-lg font-bold text-slate-900">
            {t(followMap ? 'mapPage.inArea' : 'mapPage.listed', { n: String(listed.length) })}
          </h2>
          {listed.length === 0 ? (
            <p className="mt-3 text-sm text-slate-600">{t('mapPage.empty')}</p>
          ) : (
            <ul className="mt-3 space-y-2 md:max-h-[588px] md:overflow-y-auto md:pe-1" aria-label={t('mapPage.listLabel')}>
              {listed.map((i) => (
                <li key={i.id}>
                  <button type="button" ref={(el) => { if (el) rows.current.set(i.id, el); else rows.current.delete(i.id); }}
                    onClick={() => pick(i, 'list')} aria-pressed={i.id === selectedId}
                    className={`w-full min-h-[44px] rounded-2xl border px-4 py-2 text-start ${i.id === selectedId ? 'border-gold-deep bg-gold-soft/30' : 'border-slate-200 bg-white hover:border-gold-deep'}`}>
                    <span className="block font-semibold text-slate-900">{i.name}</span>
                    <span className="block text-xs text-slate-600">
                      {kindLabel(i.kind)}{i.kind !== 'city' ? ` · ${i.cityName}` : ''}{i.region ? ` · ${i.region}` : ''}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>

      {selected && (
        <article aria-labelledby="map-selected-title" className="mt-5 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wide text-gold-deep">{kindLabel(selected.kind)}</p>
              <h2 id="map-selected-title" className="text-xl font-serif font-bold text-slate-900">{selected.name}</h2>
              <p className="text-xs text-slate-600">{selected.kind !== 'city' ? `${selected.cityName} · ` : ''}{selected.region}</p>
            </div>
            <button type="button" onClick={() => setSelectedId(null)} className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 px-3 text-sm">
              {t('map.close')}
            </button>
          </div>
          {selected.description && <p className="mt-3 text-sm text-slate-700">{ct(selected.description)}</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" disabled={isInRoadmap(selected.cityId)} onClick={() => addToRoadmap(selected.cityId)} className="btn-primary disabled:opacity-70">
              {isInRoadmap(selected.cityId) ? t('map.inTrip') : selected.kind === 'city' ? t('map.addToTrip') : t('mapPage.addCity', { city: selected.cityName })}
            </button>
            {go && <button type="button" onClick={() => openCity(selected.cityId)} className="btn-secondary">{t('mapPage.openCity', { city: selected.cityName })}</button>}
          </div>
        </article>
      )}

      {suggestions.length > 0 && (
        <section aria-labelledby="map-suggest-title" className="mt-8">
          <h2 id="map-suggest-title" className="text-lg font-bold text-slate-900">{t(aiKey('mapPage.suggest', AI_ENABLED))}</h2>
          <p className="text-sm text-slate-600">{t(selected ? 'mapPage.suggestNear' : 'mapPage.suggestSeason', { season: t(`map.season.${seasonOf(new Date())}` as Key).toLowerCase() })}</p>
          <ul className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-2">
            {suggestions.map((s) => {
              const item = items.find((i) => i.id === s.city.id);
              return (
                <li key={s.city.id}>
                  <button type="button" disabled={!item} onClick={() => item && pick(item, 'list')}
                    className="w-full min-h-[44px] rounded-2xl border border-slate-200 bg-white px-4 py-2 text-start hover:border-gold-deep">
                    <span className="block font-semibold text-slate-900">{s.city.name}</span>
                    <span className="block text-xs text-slate-600">
                      {s.why === 'near' ? t('mapPage.km', { km: String(s.km) }) : t('mapPage.high', { c: String(s.high) })}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
};

export default ExploreMapPage;
