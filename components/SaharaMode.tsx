import React, { useMemo, useState } from 'react';
import { Compass, Download, LocateFixed, Phone, ShieldAlert, Sun, Trash2, Wifi, WifiOff } from 'lucide-react';
import { useCities } from '../services/cityService';
import { useContentText } from '../services/contentI18n';
import { getDistance } from '../services/routeUtils';
import { clearTripPack, saveTripPack, useOnline, useTripPack } from '../services/tripPack';
import { promptInstall, useInstallState } from '../services/install';
import sahara from '../data/sahara.json';
import { useI18n, type Lang } from '../services/i18n';

// Everything on this screen works without a network once the page has been opened:
// the trip pack is on the device, GPS works without data, the rest is static text.

/** Emergency numbers, desert tips and the packing list (also used by the pre-rendered /sahara page). */
export const EMERGENCY_NUMBERS = sahara.emergency as { label: string; number: string; alt?: string }[];
const DESERT_TIPS = sahara.tips;
const PACKING = sahara.packing;
const PACKING_KEY = 'mat_sahara_packing_v1';

type SaharaLists = { emergency: string[]; tips: string[]; packing: string[] };
/** MSJ-205: the safety lists in the reader's language (same order as the English source; packing state stays keyed by the English item). */
export function saharaLists(lang: Lang): SaharaLists {
  const tr = (sahara as { translations?: Record<string, SaharaLists> }).translations?.[lang];
  return {
    emergency: EMERGENCY_NUMBERS.map((e, i) => tr?.emergency[i] ?? e.label),
    tips: DESERT_TIPS.map((x, i) => tr?.tips[i] ?? x),
    packing: PACKING.map((x, i) => tr?.packing[i] ?? x),
  };
}

function usePacking() {
  const [done, setDone] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem(PACKING_KEY) ?? '[]'); } catch { return []; }
  });
  const toggle = (item: string) => setDone((prev) => {
    const next = prev.includes(item) ? prev.filter((i) => i !== item) : [...prev, item];
    try { localStorage.setItem(PACKING_KEY, JSON.stringify(next)); } catch { /* storage blocked */ }
    return next;
  });
  return { done, toggle };
}

const card = 'bg-white rounded-3xl border border-slate-100 shadow-sm p-5 md:p-6';

export const SaharaMode: React.FC<{ roadmap: string[] }> = ({ roadmap }) => {
  const online = useOnline();
  const pack = useTripPack();
  const cities = useCities();
  const ct = useContentText(); // MSJ-485
  const { done, toggle } = usePacking();
  const install = useInstallState();
  const [position, setPosition] = useState<{ lat: number; lng: number } | null>(null);
  const [geoError, setGeoError] = useState('');
  const [saveMsg, setSaveMsg] = useState('');
  const { t, lang } = useI18n();
  const lists = useMemo(() => saharaLists(lang), [lang]);

  const roadmapCities = useMemo(() => cities.filter((c) => roadmap.includes(c.id)), [cities, roadmap]);

  const nearest = useMemo(() => {
    if (!position) return [];
    return cities
      .filter((c) => c.coordinates)
      .map((c) => ({ name: c.name, km: Math.round(getDistance(position.lat, position.lng, c.coordinates!.lat, c.coordinates!.lng)) }))
      .sort((a, b) => a.km - b.km)
      .slice(0, 5);
  }, [cities, position]);

  const savePack = () => {
    const chosen = roadmapCities.length ? roadmapCities : cities.filter((c) => /merzouga|zagora|ouarzazate|errachidia|tinghir|dad/i.test(c.name));
    setSaveMsg(saveTripPack(chosen)
      ? t('sahara.saved', { n: String(chosen.length) })
      : t('sahara.saveBlocked'));
  };

  const locate = () => {
    setGeoError('');
    if (!('geolocation' in navigator)) { setGeoError(t('sahara.noGeo')); return; }
    navigator.geolocation.getCurrentPosition(
      (p) => setPosition({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => setGeoError(t('sahara.geoRefused')),
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 60000 },
    );
  };

  return (
    <div className="max-w-5xl mx-auto px-4 md:px-6 py-10 md:py-14 space-y-6">
      <header className="rounded-[32px] bg-gradient-to-br from-[#C65B39] via-[#D9A86C] to-[#E9D8B4] text-white p-6 md:p-10 shadow-xl">
        <div className="flex items-center gap-2 text-sm font-bold uppercase tracking-widest mb-3">
          {online ? <Wifi className="w-4 h-4" /> : <WifiOff className="w-4 h-4" />}
          {online ? t('sahara.online') : t('sahara.offline')}
        </div>
        <h1 className="text-3xl md:text-5xl font-serif font-black mb-3">{t('nav.sahara')}</h1>
        <p className="max-w-2xl text-white/95">
          {t('sahara.intro')}
        </p>
        {install === 'available' && (
          <button type="button" onClick={() => promptInstall()} className="mt-5 px-5 py-3 rounded-2xl bg-white text-slate-900 font-bold text-sm">
            {t('sahara.install')}
          </button>
        )}
        {install === 'ios' && (
          <p className="mt-5 text-sm bg-white/20 rounded-2xl p-3">{t('sahara.installIos')}</p>
        )}
      </header>

      <section className={card} aria-labelledby="pack-h">
        <h2 id="pack-h" className="text-xl font-bold text-slate-900 flex items-center gap-2 mb-2"><Download className="w-5 h-5 text-cedar" aria-hidden="true" /> {t('sahara.packTitle')}</h2>
        <p className="text-sm text-slate-600 mb-4">
          {roadmapCities.length
            ? t('sahara.packSome', { n: String(roadmapCities.length) })
            : t('sahara.packEmpty')}
        </p>
        <div className="flex flex-wrap gap-3 mb-3">
          <button type="button" onClick={savePack} disabled={!online && !!pack}
            className="btn-primary">
            {pack ? t('sahara.packUpdate') : t('sahara.packSave')}
          </button>
          {pack && (
            <button type="button" onClick={clearTripPack} className="px-4 py-3 rounded-2xl bg-slate-100 text-slate-700 font-bold text-sm flex items-center gap-2">
              <Trash2 className="w-4 h-4" aria-hidden="true" /> {t('requests.remove')}
            </button>
          )}
        </div>
        {saveMsg && <p role="status" className="text-sm text-emerald-700 mb-3">{saveMsg}</p>}

        {pack ? (
          <div className="space-y-4">
            <p className="text-xs text-slate-600">{t('sahara.savedAt', { date: new Date(pack.savedAt).toLocaleString(lang) })}</p>
            {pack.cities.map((c) => (
              <article key={c.id} className="rounded-2xl bg-slate-50 p-4">
                <h3 className="font-bold text-slate-900">{c.name}</h3>
                {c.description && <p className="text-sm text-slate-600 mt-1">{ct(c.description)}</p>}
                {c.highlights.length > 0 && <p className="text-sm mt-2"><span className="font-semibold">{t('sahara.see')}</span> {c.highlights.map((h) => ct(h)).join(' · ')}</p>}
                {c.climate && (
                  <p className="text-xs text-slate-500 mt-2">
                    {t('sahara.summer')} {c.climate.summer.low}–{c.climate.summer.high}°C · {t('sahara.winter')} {c.climate.winter.low}–{c.climate.winter.high}°C
                  </p>
                )}
                {c.coordinates && <p className="text-xs text-slate-500 mt-1">GPS {c.coordinates.lat.toFixed(4)}, {c.coordinates.lng.toFixed(4)}</p>}
              </article>
            ))}
            {pack.itinerary && (
              <details className="rounded-2xl bg-slate-50 p-4">
                <summary className="font-bold cursor-pointer">{t('sahara.itinerary')}</summary>
                <pre className="whitespace-pre-wrap text-sm text-slate-700 mt-3 font-sans">{pack.itinerary}</pre>
              </details>
            )}
          </div>
        ) : (
          <p className="text-sm text-slate-600">{t('sahara.nothing')}</p>
        )}
      </section>

      <section className={card} aria-labelledby="gps-h">
        <h2 id="gps-h" className="text-xl font-bold text-slate-900 flex items-center gap-2 mb-2"><Compass className="w-5 h-5 text-cedar" aria-hidden="true" /> {t('sahara.nearest')}</h2>
        <p className="text-sm text-slate-600 mb-4">{t('sahara.gpsHint')}</p>
        <button type="button" onClick={locate} className="btn-secondary">
          <LocateFixed className="w-4 h-4" aria-hidden="true" /> {t('sahara.locate')}
        </button>
        {geoError && <p role="alert" className="text-sm text-red-600 mt-3">{geoError}</p>}
        {position && (
          <div className="mt-4">
            <p className="text-xs text-slate-600 mb-2">{t('sahara.youAreAt', { pos: `${position.lat.toFixed(4)}, ${position.lng.toFixed(4)}` })}</p>
            <ol className="divide-y divide-slate-100">
              {nearest.map((n) => (
                <li key={n.name} className="flex justify-between py-2 text-sm"><span className="font-semibold">{n.name}</span><span>{n.km} km</span></li>
              ))}
            </ol>
          </div>
        )}
      </section>

      <div className="grid md:grid-cols-2 gap-6">
        <section className={card} aria-labelledby="sos-h">
          <h2 id="sos-h" className="text-xl font-bold text-slate-900 flex items-center gap-2 mb-4"><Phone className="w-5 h-5 text-red-600" aria-hidden="true" /> {t('sahara.sos')}</h2>
          <ul className="space-y-3">
            {EMERGENCY_NUMBERS.map((e, i) => (
              <li key={e.number} className="flex items-center justify-between gap-3">
                <span className="text-sm text-slate-700">{lists.emergency[i]}</span>
                <a href={`tel:${e.number}`} className="shrink-0 px-4 py-2 rounded-xl bg-red-600 text-white font-black">
                  {e.number}{'alt' in e ? <span className="font-normal text-xs"> / {e.alt}</span> : null}
                </a>
              </li>
            ))}
          </ul>
          <p className="text-xs text-slate-600 mt-4">{t('sahara.sosHint')}</p>
        </section>

        <section className={card} aria-labelledby="tips-h">
          <h2 id="tips-h" className="text-xl font-bold text-slate-900 flex items-center gap-2 mb-4"><Sun className="w-5 h-5 text-gold" aria-hidden="true" /> {t('sahara.tips')}</h2>
          <ul className="space-y-2 text-sm text-slate-700 list-disc ps-5">
            {lists.tips.map((tip) => <li key={tip}>{tip}</li>)}
          </ul>
        </section>
      </div>

      <section className={card} aria-labelledby="pack-list-h">
        <h2 id="pack-list-h" className="text-xl font-bold text-slate-900 flex items-center gap-2 mb-4"><ShieldAlert className="w-5 h-5 text-cedar" aria-hidden="true" /> {t('sahara.packing', { done: String(done.length), total: String(PACKING.length) })}</h2>
        <ul className="grid sm:grid-cols-2 gap-2">
          {PACKING.map((item, i) => (
            <li key={item}>
              <label className="flex items-center gap-3 text-sm p-2 rounded-xl hover:bg-slate-50 cursor-pointer">
                <input type="checkbox" checked={done.includes(item)} onChange={() => toggle(item)} className="w-5 h-5 accent-emerald-700" />
                <span className={done.includes(item) ? 'line-through text-slate-500' : ''}>{lists.packing[i]}</span>
              </label>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
};
