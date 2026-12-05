// MSJ-225: duty of care. Managers see who travels where for work (declared trips: city and dates, never live location),
// everyone gets the emergency numbers (tap to call) and the governments' own travel advice, and each traveller
// decides whether their trips are shown. The database enforces who may see what (company_travellers, migration 045).
import React, { useEffect, useMemo, useState } from 'react';
import { Phone, ExternalLink } from 'lucide-react';
import sahara from '../../data/sahara.json';
import advisories from '../../data/advisories.json';
import destinations from '../../data/morocco.json';
import { project } from '../molecules/WhereToCard';
import { dutyApi, groupByCity, isPolicyManager, type TravellerTrip } from '../../services/businessService';
import { useBizI18n, type BizKey } from '../../services/i18nBusiness';
import { reportError } from '../../services/telemetry';
import { Section, Field, StatusLine, errText, type Status } from './ui';
import type { User } from '../../types';

const EMERGENCY_KEY: BizKey[] = ['duty.em.ambulance', 'duty.em.police', 'duty.em.gendarmerie', 'duty.em.mobile'];
type Dest = { name: string; coordinates?: { lat: number; lng: number } };
/** City names compared without accents or case, so "Fes" finds "Fès". */
const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
const COORDS = new Map((destinations as Dest[]).filter((d) => d.coordinates).map((d) => [fold(d.name), d.coordinates!]));
const iso = (d: Date) => d.toISOString().slice(0, 10);
const plusDays = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };

export const DutyOfCarePanel: React.FC<{ user: User }> = ({ user }) => {
  const { t } = useBizI18n();
  const manager = isPolicyManager(user.roles ?? [user.role]);
  const [from, setFrom] = useState(iso(new Date()));
  const [to, setTo] = useState(plusDays(14));
  const [trips, setTrips] = useState<TravellerTrip[] | null>(null);
  const [optOut, setOptOut] = useState<boolean | null>(null);
  const [status, setStatus] = useState<Status>(null);

  const load = async () => {
    if (!manager) return;
    try { setTrips(await dutyApi.travellers(from, to)); }
    catch (e) { reportError(e, 'duty of care'); setStatus({ kind: 'error', text: t('common.error', { msg: errText(e) }) }); }
  };
  useEffect(() => {
    void load();
    dutyApi.getOptOut(user.id).then(setOptOut).catch((e) => reportError(e, 'duty opt-out'));
  }, [user.id]);

  const toggle = async (show: boolean) => {
    try {
      await dutyApi.setOptOut(!show);
      setOptOut(!show);
      setStatus({ kind: 'ok', text: t(show ? 'duty.privacy.on' : 'duty.privacy.off') });
    } catch (e) { reportError(e, 'duty opt-out'); setStatus({ kind: 'error', text: t('common.error', { msg: errText(e) }) }); }
  };

  const groups = useMemo(() => groupByCity(trips ?? []), [trips]);
  const pins = groups.map((g) => ({ ...g, at: COORDS.get(fold(g.city)) })).filter((g) => g.at)
    .map((g) => ({ city: g.city, n: g.trips.length, ...project(g.at!.lat, g.at!.lng) }));

  return (
    <div className="space-y-6">
      <StatusLine status={status} />

      {manager && (
        <Section id="duty-who" title={t('duty.who')} help={t('duty.who.help')}>
          <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); void load(); }}>
            <Field label={t('common.from')} type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
            <Field label={t('common.to')} type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
            <button type="submit" className="btn-secondary">{t('sp.apply')}</button>
          </form>
          {trips && trips.length === 0 && <p className="text-sm text-slate-600">{t('duty.none')}</p>}
          {groups.length > 0 && (
            <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_14rem]">
              <ul className="space-y-3">
                {groups.map((g) => (
                  <li key={`${g.city}|${g.country}`} className="rounded-2xl border border-slate-200 p-4">
                    <p className="font-bold text-slate-900">{g.city}, {g.country} · <span className="font-semibold text-slate-600">{g.trips.length === 1 ? t('duty.person') : t('duty.people', { n: g.trips.length })}</span></p>
                    <ul className="mt-1 text-sm text-slate-700">
                      {g.trips.map((x) => <li key={x.tripId}>{x.traveller} · <span dir="ltr" className="whitespace-nowrap">{x.start} → {x.end}</span></li>)}
                    </ul>
                  </li>
                ))}
              </ul>
              {pins.length > 0 && (
                <svg viewBox="0 0 300 241" role="img" aria-label={t('duty.mapLabel')} className="w-full rounded-2xl bg-amber-50">
                  {pins.map((p) => (
                    <g key={p.city}>
                      <circle cx={p.x} cy={p.y} r={5 + Math.min(p.n, 5) * 1.5} className="fill-gold" opacity="0.85" />
                      <text x={p.x + 9} y={p.y + 4} className="fill-slate-900 text-[11px] font-bold">{p.city} ({p.n})</text>
                    </g>
                  ))}
                </svg>
              )}
            </div>
          )}
        </Section>
      )}

      <Section id="duty-emergency" title={t('duty.emergency')} help={t('duty.emergency.help', { source: sahara.source })}>
        <ul className="grid gap-3 sm:grid-cols-2">
          {sahara.emergency.map((e, i) => (
            <li key={e.number}>
              <a href={`tel:${e.number}`} className="flex min-h-[56px] items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 hover:border-gold-deep focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-deep">
                <Phone aria-hidden="true" className="h-5 w-5 shrink-0 text-cedar" />
                <span className="flex-1 text-sm text-slate-700">{EMERGENCY_KEY[i] ? t(EMERGENCY_KEY[i]) : e.label}</span>
                <span className="text-xl font-bold tabular-nums text-slate-900" dir="ltr">{e.number}</span>
                {'alt' in e && e.alt && <span className="text-sm text-slate-500" dir="ltr">{t('duty.em.or', { n: e.alt })}</span>}
              </a>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="duty-advice" title={t('duty.advice')} help={t('duty.advice.help', { date: advisories.checked })}>
        <ul className="space-y-1">
          {advisories.links.map((l) => (
            <li key={l.id}>
              <a href={l.url} target="_blank" rel="noopener noreferrer" className="link" lang={l.lang}>
                {l.publisher} <ExternalLink aria-hidden="true" className="h-4 w-4" />
              </a>
            </li>
          ))}
        </ul>
      </Section>

      {optOut !== null && (
        <Section id="duty-privacy" title={t('duty.privacy.section')} help={t('duty.privacy.help')}>
          <label className="flex min-h-[44px] cursor-pointer items-center gap-3 text-slate-800">
            <input type="checkbox" className="h-5 w-5 accent-cedar" checked={!optOut} onChange={(e) => void toggle(e.target.checked)} />
            {t('duty.privacy')}
          </label>
        </Section>
      )}
    </div>
  );
};
