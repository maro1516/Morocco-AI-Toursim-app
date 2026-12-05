// MSJ-330: "Play trip" flies the map from stop to stop in travel order, then fits the whole
// route again. Runs only while `playing` is true; stopping (or unmounting) cancels every
// pending move. Under prefers-reduced-motion it jumps straight to the full route instead.
import React, { useEffect } from 'react';
import { useMap } from 'react-leaflet';
import L from 'leaflet';
import type { Stop } from './RouteAnimation';

const DWELL_MS = 1200;
const FLY_S = 1.6;
const STOP_ZOOM = 8;

export const reducedMotion = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export const TripFlyover: React.FC<{ stops: Stop[]; playing: boolean; onDone: () => void }> = ({ stops, playing, onDone }) => {
  const map = useMap();

  useEffect(() => {
    if (!playing || stops.length < 2) return undefined;
    const all = L.latLngBounds(stops.map((s) => [s.lat, s.lng] as [number, number]));
    const padding: [number, number] = [32, 32];
    let timer: ReturnType<typeof setTimeout> | undefined;
    let onMove: (() => void) | null = null;
    let cancelled = false;

    const wait = (handler: () => void) => {
      onMove = () => { onMove = null; handler(); };
      map.once('moveend', onMove);
    };
    const finish = () => { if (!cancelled) onDone(); };

    if (reducedMotion()) {
      map.fitBounds(all, { padding });
      finish();
      return undefined;
    }

    let i = 0;
    const next = () => {
      if (cancelled) return;
      if (i >= stops.length) {
        wait(finish);
        map.flyToBounds(all, { padding, duration: FLY_S });
        return;
      }
      const s = stops[i++];
      wait(() => { timer = setTimeout(next, DWELL_MS); });
      map.flyTo([s.lat, s.lng], STOP_ZOOM, { duration: FLY_S });
    };
    next();

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      if (onMove) map.off('moveend', onMove);
      map.stop();
    };
    // Restart only when the route or the play state changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, playing, stops]);

  return null;
};
