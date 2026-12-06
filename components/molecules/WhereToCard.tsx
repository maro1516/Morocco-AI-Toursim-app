// MSJ-258: home "Where to?" card. A light SVG of our destinations as pins (no Leaflet, no tiles, no
// country outline drawn by us); one tap opens the interactive map on /destinations.
import React, { useMemo } from 'react';
import { useI18n } from '../../services/i18n';
import { useCities } from '../../services/cityService';

// Bounds that hold every destination (Dakhla to Tangier, Atlantic to Oujda), with a margin.
const BOX = { west: -17.6, east: -1.4, south: 23.2, north: 36.2 };
const W = 300;
const H = Math.round(W * (BOX.north - BOX.south) / (BOX.east - BOX.west));

export const project = (lat: number, lng: number) => ({
  x: Math.round(((lng - BOX.west) / (BOX.east - BOX.west)) * W * 10) / 10,
  y: Math.round(((BOX.north - lat) / (BOX.north - BOX.south)) * H * 10) / 10,
});

export const WhereToCard: React.FC<{ onOpen: () => void }> = ({ onOpen }) => {
  const { t } = useI18n();
  const cities = useCities();
  const pins = useMemo(() => cities.filter((c) => c.coordinates).map((c) => ({ id: c.id, ...project(c.coordinates!.lat, c.coordinates!.lng) })), [cities]);

  return (
    <button type="button" onClick={onOpen} data-where-to
      className="group w-full text-start rounded-2xl border border-slate-100 bg-white p-4 grid grid-cols-[1fr_auto] gap-4 items-center hover:border-gold-deep transition-colors">
      <span>
        <span className="block text-lg font-serif font-bold text-slate-900">{t('whereTo.title')}</span>
        <span className="block text-sm text-slate-600 mt-1">{t('whereTo.text', { n: String(pins.length) })}</span>
        <span className="inline-flex items-center min-h-[44px] mt-2 text-sm font-semibold text-gold-deep group-hover:underline">{t('whereTo.cta')} <span aria-hidden="true" className="rtl-flip ms-1">→</span></span>
      </span>
      <svg viewBox={`0 0 ${W} ${H}`} width="120" height={Math.round((120 * H) / W)} aria-hidden="true" className="rounded-xl bg-amber-50">
        {pins.map((p) => <circle key={p.id} cx={p.x} cy={p.y} r="5" fill="#8C6A1C" stroke="#fff" strokeWidth="2" />)}
      </svg>
    </button>
  );
};
