import React from 'react';
import { MapContainer, Marker, Popup } from 'react-leaflet';
import { BaseTiles } from './map/MapKit';

// MSJ-210: the city card's map, loaded only when the reader switches the card to its map,
// so the map library (about 160 KB) is not part of every page's first download.
const CityCardMap: React.FC<{ lat: number; lng: number; name: string }> = ({ lat, lng, name }) => (
  <MapContainer
    center={[lat, lng]}
    zoom={13}
    zoomControl
    attributionControl={false}
    className="absolute inset-0 z-0"
    style={{ height: '100%', width: '100%' }}
  >
    <BaseTiles />
    <Marker position={[lat, lng]}>
      <Popup><strong className="font-serif">{name}</strong></Popup>
    </Marker>
  </MapContainer>
);
export default CityCardMap;
