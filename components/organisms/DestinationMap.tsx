// Map of one destination: the place itself, its landmarks and the nearest destinations.
// Loaded on demand (see Destinations): Leaflet stays out of the page until the map is near the screen.
import React from 'react';
import L from 'leaflet';
import { MapContainer, Marker, Popup, CircleMarker, Tooltip } from 'react-leaflet';
import { BaseTiles, FitToPoints } from '../map/MapKit';
import { useI18n } from '../../services/i18n';
import { useContentText } from '../../services/contentI18n';
import type { City } from '../../types';

const destinationIcon = L.divIcon({
  className: '',
  html: '<span style="display:block;width:22px;height:22px;border-radius:9999px;background:#8C6A1C;border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35)"></span>',
  iconSize: [22, 22],
  iconAnchor: [11, 11],
  popupAnchor: [0, -12],
});

export interface DestinationMapProps {
  city: City;
  nearby: { place: City; km: number }[];
  onOpen: (city: City) => void;
}

/** MSJ-280: only places within this straight-line distance are called "nearby". */
export const NEAR_KM = 250;

const DestinationMap: React.FC<DestinationMapProps> = ({ city, nearby: all, onOpen }) => {
  const { t } = useI18n();
  const ct = useContentText(); // MSJ-485
  const isNear = (all[0]?.km ?? Infinity) <= NEAR_KM;
  const nearby = isNear ? all.filter((n) => n.km <= NEAR_KM) : all.slice(0, 3);
  if (!city.coordinates) return null;
  const here: [number, number] = [city.coordinates.lat, city.coordinates.lng];
  const landmarks = (city.places ?? []).filter((p) => p.coordinates);
  const points: [number, number][] = [
    here,
    ...landmarks.map((p) => [p.coordinates!.lat, p.coordinates!.lng] as [number, number]),
    ...nearby.map((n) => [n.place.coordinates!.lat, n.place.coordinates!.lng] as [number, number]),
  ];

  return (
    <figure className="mt-8">
      <div className="h-64 rounded-3xl overflow-hidden border border-slate-100" role="region" aria-label={t('map.label', { name: city.name })}>
        <MapContainer center={here} zoom={9} style={{ height: '100%', width: '100%' }} scrollWheelZoom={false}>
          <BaseTiles />
          <FitToPoints points={points} maxZoom={12} />
          <Marker position={here} icon={destinationIcon} zIndexOffset={1000} title={city.name} alt={city.name}>
            <Popup><strong>{city.name}</strong></Popup>
          </Marker>
          {landmarks.map((p) => (
            <Marker key={p.id} position={[p.coordinates!.lat, p.coordinates!.lng]} title={p.name} alt={p.name}>
              <Popup><strong>{ct(p.name)}</strong><br />{ct(p.description)}</Popup>
            </Marker>
          ))}
          {nearby.map(({ place, km }) => (
            <CircleMarker
              key={place.id}
              center={[place.coordinates!.lat, place.coordinates!.lng]}
              radius={7}
              pathOptions={{ color: '#1f2937', weight: 2, fillColor: '#fff', fillOpacity: 1 }}
              eventHandlers={{ click: () => onOpen(place) }}
            >
              <Tooltip>{t('map.nearbyItem', { name: place.name, km: String(km) })}</Tooltip>
            </CircleMarker>
          ))}
        </MapContainer>
      </div>
      {nearby.length > 0 && (
        <figcaption className="mt-3 text-xs text-slate-600">
          <span className="font-semibold text-slate-800">{t(isNear ? 'map.nearby' : 'map.closest')}</span>{' '}
          {nearby.map(({ place, km }, i) => (
            <React.Fragment key={place.id}>
              {i > 0 && ' · '}
              <button type="button" onClick={() => onOpen(place)} className="underline decoration-slate-300 underline-offset-2 hover:text-gold-deep">
                {t('map.nearbyItem', { name: place.name, km: String(km) })}
              </button>
            </React.Fragment>
          ))}
        </figcaption>
      )}
    </figure>
  );
};

export default DestinationMap;
