import React, { useEffect, useMemo, useRef } from 'react';
import L from 'leaflet';
import { Marker, Polyline, Popup, useMap } from 'react-leaflet';

// MSJ-242: the itinerary route draws itself city by city, and each stop's pin (with its day
// numbers) drops in as the line reaches it. CSS only (index.css: .route-draw, .marker-drop);
// under prefers-reduced-motion everything shows at once. Text never waits for the animation.

export interface Stop { location: string; lat: number; lng: number; days: number[]; tip?: string }

/** One stop per place, in travel order, with the days spent there ("1–3"). */
export function stopsFrom(items: { day: number; location: string; coordinates?: { lat: number; lng: number }; tips?: string }[]): Stop[] {
  const stops: Stop[] = [];
  for (const it of items) {
    if (!it.coordinates) continue;
    const last = stops[stops.length - 1];
    if (last && last.location === it.location) { last.days.push(it.day); continue; }
    stops.push({ location: it.location, lat: it.coordinates.lat, lng: it.coordinates.lng, days: [it.day], tip: it.tips });
  }
  return stops;
}

export const dayLabel = (days: number[]) =>
  days.length > 1 ? `${days[0]}–${days[days.length - 1]}` : String(days[0]);

const DRAW_MS = 2000;

export const DrawnRoute: React.FC<{ stops: Stop[] }> = ({ stops }) => {
  const map = useMap();
  const ref = useRef<L.Polyline>(null);
  const positions = useMemo(() => stops.map((s) => [s.lat, s.lng] as [number, number]), [stops]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let done = false;
    const start = () => {
      if (done) return;
      done = true;
      const el = ref.current?.getElement() as SVGPathElement | undefined;
      const len = el?.getTotalLength?.() ?? 0;
      if (!el || !len) return;
      el.style.setProperty('--route-len', String(len));
      el.classList.remove('route-draw');
      void el.getBoundingClientRect(); // restart the animation
      el.classList.add('route-draw');
      // After drawing, back to the dashed travel line; zooming later keeps it correct.
      timer = setTimeout(() => { el.classList.remove('route-draw'); el.style.strokeDasharray = '10 10'; }, DRAW_MS + 100);
    };
    // Start once the map has fitted the route (FitToPoints), so the length is measured at the final zoom.
    map.once('moveend', start);
    const fallback = setTimeout(start, 450);
    return () => { map.off('moveend', start); clearTimeout(fallback); if (timer) clearTimeout(timer); };
  }, [map, positions]);

  if (positions.length < 2) return null;
  return <Polyline ref={ref} positions={positions} pathOptions={{ color: '#8C6A1C', weight: 3, opacity: 0.85 }} />;
};

export const StopPins: React.FC<{ stops: Stop[]; dayWord: string }> = ({ stops, dayWord }) => (
  <>
    {stops.map((s, i) => {
      const delay = stops.length > 1 ? Math.round((i / (stops.length - 1)) * DRAW_MS) : 0;
      const label = dayLabel(s.days);
      const icon = L.divIcon({
        className: '',
        iconSize: [36, 36],
        iconAnchor: [18, 18],
        html: `<span class="marker-drop day-pin" style="animation-delay:${delay}ms" aria-hidden="true">${label}</span>`,
      });
      return (
        <Marker key={`${s.location}-${i}`} position={[s.lat, s.lng]} icon={icon} title={`${dayWord} ${label}: ${s.location}`} alt={`${dayWord} ${label}: ${s.location}`}>
          <Popup>
            <div className="p-1">
              <p className="font-bold text-slate-900 mb-1">{dayWord} {label}: {s.location}</p>
              {s.tip && <p className="text-[11px] text-slate-600">{s.tip.length > 80 ? `${s.tip.slice(0, 79)}…` : s.tip}</p>}
            </div>
          </Popup>
        </Marker>
      );
    })}
  </>
);
