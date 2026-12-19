// Shared Leaflet setup for every map: bundled marker icons (no CDN), one tile
// layer with the required attribution, and auto-fitting to the shown points.
import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { TileLayer, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';
import { useI18n } from '../../services/i18n';
import { mapLabels } from '../../services/categoryLabels';
import { tileSource } from '../../services/mapTiles';

export const markerIconDefault = L.icon({
  iconUrl: markerIcon,
  iconRetinaUrl: markerIcon2x,
  shadowUrl: markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});
L.Marker.prototype.options.icon = markerIconDefault;

/** Whole country including the southern provinces. */
export const MOROCCO_CENTER: [number, number] = [29.5, -8.5];
export const MOROCCO_ZOOM = 5;

const isTouch = () => typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;

/**
 * Keeps every map usable: redraws when its box changes size (maps inside opening
 * modals otherwise show grey gaps), and on phones leaves one-finger swipes to the
 * page so it still scrolls; two fingers move and zoom the map.
 */
const MapBehaviour: React.FC = () => {
  const map = useMap();
  const { lang } = useI18n();
  const labels = mapLabels(lang);
  // MSJ-479: Leaflet writes its zoom buttons' titles in English; set them in the reader's language.
  useEffect(() => {
    if (typeof map.getContainer !== 'function') return; // test doubles
    const el = map.getContainer();
    for (const [sel, text] of [['.leaflet-control-zoom-in', labels.zoomIn], ['.leaflet-control-zoom-out', labels.zoomOut]] as const) {
      el.querySelectorAll(sel).forEach((b) => { b.setAttribute('title', text); b.setAttribute('aria-label', text); });
    }
    el.querySelectorAll('.leaflet-touch-hint').forEach((h) => { h.textContent = labels.twoFingers; });
  }, [map, labels.zoomIn, labels.zoomOut, labels.twoFingers]);
  useEffect(() => {
    if (typeof map.getContainer !== 'function') return undefined; // test doubles
    const el = map.getContainer();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => map.invalidateSize({ pan: false })) : null;
    ro?.observe(el);
    const settle = window.setTimeout(() => map.invalidateSize({ pan: false }), 400);
    let hint: HTMLDivElement | null = null;
    // Maps that were made static on purpose (dragging: false) stay static.
    if (isTouch() && map.options.dragging !== false) {
      map.dragging.disable();
      hint = document.createElement('div');
      hint.textContent = mapLabels(lang).twoFingers;
      hint.className = 'leaflet-touch-hint';
      el.appendChild(hint);
      const onTouch = (e: TouchEvent) => {
        if (e.touches.length > 1) { map.dragging.enable(); hint?.classList.remove('show'); }
        else { map.dragging.disable(); hint?.classList.add('show'); }
      };
      const onEnd = () => { window.setTimeout(() => hint?.classList.remove('show'), 1200); };
      el.addEventListener('touchstart', onTouch, { passive: true });
      el.addEventListener('touchend', onEnd, { passive: true });
      return () => { ro?.disconnect(); window.clearTimeout(settle); el.removeEventListener('touchstart', onTouch); el.removeEventListener('touchend', onEnd); hint?.remove(); };
    }
    return () => { ro?.disconnect(); window.clearTimeout(settle); };
  }, [map]);
  return null;
};

export const BaseTiles: React.FC = () => {
  const src = tileSource();
  return (
    <>
      <TileLayer url={src.url} attribution={src.attribution} subdomains={src.subdomains} maxZoom={19} />
      <MapBehaviour />
    </>
  );
};

/** Fits the map to the given points whenever they change (single point: centres on it).
 * The first fit jumps without animation: a zoom animation still running when the page changes (a tap on
 * "Plan a trip to …" right after a destination opens) makes Leaflet read the removed map pane and throw
 * "Cannot read properties of undefined (reading '_leaflet_pos')". Later fits keep the animation. */
export const FitToPoints: React.FC<{ points: [number, number][]; maxZoom?: number }> = ({ points, maxZoom = 12 }) => {
  const map = useMap();
  const first = useRef(true);
  const key = points.map((p) => p.join(',')).join(';');
  useEffect(() => {
    const animate = !first.current;
    first.current = false;
    if (points.length === 1) map.setView(points[0], Math.min(maxZoom, 11), { animate });
    else if (points.length > 1) map.fitBounds(L.latLngBounds(points), { padding: [32, 32], maxZoom, animate });
    else map.setView(MOROCCO_CENTER, MOROCCO_ZOOM, { animate });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, map, maxZoom]);
  return null;
};
