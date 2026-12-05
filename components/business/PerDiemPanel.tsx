// MSJ-221: work trips with their per diem, mileage claims, and (for finance) the company's rates with their source.
// Every amount shown is days × rate or km × rate from the company's own rates; the database computes the claim itself.
import React, { useEffect, useMemo, useState } from 'react';
import destinations from '../../data/morocco.json';
import { rateApi, isFinance, type Trip } from '../../services/businessService';
import { perDiemDays, perDiemAmount, rateFor, mileageAmount, routeKm, routerConfigured, type PerDiemRate, type MileageRate } from '../../services/perDiem';
import { useBizI18n } from '../../services/i18nBusiness';
import { reportError } from '../../services/telemetry';
import { Section, Field, StatusLine, ConfirmRemove, errText, type Status } from './ui';
import type { User } from '../../types';

type Dest = { name: string; coordinates?: { lat: number; lng: number } };
const CITIES = (destinations as Dest[]).filter((d) => d.coordinates).map((d) => ({ name: d.name, at: [d.coordinates!.lat, d.coordinates!.lng] as [number, number] }));
const today = () => new Date().toISOString().slice(0, 10);

export const PerDiemPanel: React.FC<{ user: User }> = ({ user }) => {
  const { t, money } = useBizI18n();
  const finance = isFinance(user.roles ?? [user.role]);
  const [rates, setRates] = useState<PerDiemRate[]>([]);
  const [mileage, setMileage] = useState<MileageRate>({ rate: null, currency: 'MAD', source: null });
  const [trips, setTrips] = useState<Trip[]>([]);
  const [status, setStatus] = useState<Status>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  const [trip, setTrip] = useState({ country: 'Morocco', city: '', start: today(), end: today(), purpose: '' });
  const [mile, setMile] = useState({ from: '', to: '', date: today(), km: '' });
  const [rateForm, setRateForm] = useState({ country: 'Morocco', city: '', daily: '', currency: 'MAD', source: '' });
  const [mileForm, setMileForm] = useState({ rate: '', currency: 'MAD', source: '' });

  useEffect(() => {
    let live = true;
    Promise.all([rateApi.listPerDiemRates(), user.companyId ? rateApi.getMileageRate(user.companyId) : Promise.resolve(null), rateApi.listMyTrips(user.id)])
      .then(([r, m, tr]) => {
        if (!live) return;
        setRates(r); setTrips(tr);
        if (m) { setMileage(m); setMileForm({ rate: m.rate != null ? String(m.rate) : '', currency: m.currency, source: m.source ?? '' }); }
      })
      .catch((e) => { reportError(e, 'per diem'); if (live) setStatus({ kind: 'error', text: t('common.error', { msg: errText(e) }) }); })
      .finally(() => live && setLoading(false));
    return () => { live = false; };
  }, [user.id, user.companyId]);

  const run = async (fn: () => Promise<string>) => {
    setBusy(true);
    try { setStatus({ kind: 'ok', text: await fn() }); }
    catch (e) { reportError(e, 'per diem'); setStatus({ kind: 'error', text: t('common.error', { msg: errText(e) }) }); }
    finally { setBusy(false); }
  };

  const tripDatesOk = trip.end >= trip.start;
  const addTrip = (e: React.FormEvent) => {
    e.preventDefault();
    if (!trip.city.trim() || !tripDatesOk) return;
    void run(async () => {
      const saved = await rateApi.addTrip(trip);
      setTrips((ts) => [saved, ...ts]);
      setTrip((x) => ({ ...x, city: '', purpose: '' }));
      return t('pd.trip.added', { city: saved.city });
    });
  };
  const claimTrip = (tr: Trip) => void run(async () => {
    const id = await rateApi.claimPerDiem(tr.id);
    setTrips((ts) => ts.map((x) => (x.id === tr.id ? { ...x, perDiemExpenseId: id } : x)));
    return t('pd.claimDone', { city: tr.city });
  });

  const kmN = Number(mile.km);
  const kmOk = kmN > 0 && kmN <= 5000;
  const fromCity = CITIES.find((c) => c.name.toLowerCase() === mile.from.trim().toLowerCase());
  const toCity = CITIES.find((c) => c.name.toLowerCase() === mile.to.trim().toLowerCase());
  const calc = () => void run(async () => {
    if (!fromCity || !toCity) return t('pd.mileage.calcUnknown');
    const km = await routeKm(fromCity.at, toCity.at);
    if (km == null) return t('pd.mileage.calcUnknown');
    setMile((m) => ({ ...m, km: String(km) }));
    return t('pd.mileage.preview', { km, rate: money(mileage.rate ?? 0, mileage.currency), total: money(mileageAmount(km, mileage.rate ?? 0), mileage.currency) });
  });
  const claimMileage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!kmOk || !mile.from.trim() || !mile.to.trim() || mileage.rate == null) return;
    void run(async () => {
      await rateApi.claimMileage(kmN, mile.from, mile.to, mile.date);
      setMile((m) => ({ ...m, from: '', to: '', km: '' }));
      return t('pd.mileage.done');
    });
  };

  const dailyN = Number(rateForm.daily);
  const addRate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user.companyId || !(dailyN > 0) || rateForm.source.trim().length < 3 || rateForm.country.trim().length < 2) return;
    void run(async () => {
      await rateApi.addPerDiemRate(user.companyId!, { country: rateForm.country, city: rateForm.city || null, dailyRate: dailyN, currency: rateForm.currency, source: rateForm.source });
      setRates(await rateApi.listPerDiemRates());
      setRateForm((f) => ({ ...f, city: '', daily: '' }));
      return t('pd.rate.added');
    });
  };
  const removeRate = (r: PerDiemRate) => void run(async () => {
    await rateApi.removePerDiemRate(r.id);
    setRates((rs) => rs.filter((x) => x.id !== r.id));
    return t('pd.rate.removed');
  });
  const mileRateN = Number(mileForm.rate);
  const saveMileage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user.companyId || !(mileRateN > 0) || mileForm.source.trim().length < 3) return;
    void run(async () => {
      await rateApi.setMileageRate(user.companyId!, mileRateN, mileForm.currency, mileForm.source);
      setMileage({ rate: mileRateN, currency: mileForm.currency, source: mileForm.source.trim() });
      return t('pd.rate.mileageSaved');
    });
  };

  const place = (r: PerDiemRate) => (r.city ? `${r.city}, ${r.country}` : `${r.country} (${t('pd.wholeCountry')})`);
  const tripPreview = useMemo(() => (tr: { country: string; city: string; start: string; end: string }) => {
    const r = rateFor(rates, tr.country, tr.city);
    if (!r) return null;
    const days = perDiemDays(tr.start, tr.end);
    const vars = { days, rate: money(r.dailyRate, r.currency), total: money(perDiemAmount(r, tr.start, tr.end), r.currency) };
    return { text: days === 1 ? t('pd.preview.one', vars) : t('pd.preview', vars), source: r.source };
  }, [rates, t, money]);

  if (loading) return <p className="text-slate-600" role="status">{t('common.loading')}</p>;

  return (
    <div className="space-y-6">
      <StatusLine status={status} />
      <datalist id="pd-cities">{CITIES.map((c) => <option key={c.name} value={c.name} />)}</datalist>

      <Section id="pd-trips" title={t('pd.trips')} help={t('pd.trips.help')}>
        {trips.length === 0 ? <p className="text-sm text-slate-500">{t('common.none')}</p> : (
          <ul className="divide-y divide-slate-100">
            {trips.map((tr) => {
              const pv = tripPreview(tr);
              return (
                <li key={tr.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-bold text-slate-900">{tr.city}, {tr.country}</p>
                    <p className="text-sm text-slate-600"><span dir="ltr" className="whitespace-nowrap">{tr.start} → {tr.end}</span>{tr.purpose ? ` · ${tr.purpose}` : ''}</p>
                    {pv ? <p className="text-sm text-slate-700">{pv.text} <span className="text-slate-500">· {t('pd.rateSource', { source: pv.source })}</span></p>
                      : !tr.perDiemExpenseId && <p className="text-sm text-amber-900">{t('pd.noRate', { city: tr.city })}</p>}
                  </div>
                  {tr.perDiemExpenseId
                    ? <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">{t('pd.claimed')}</span>
                    : <button type="button" className="btn-primary" disabled={busy || !pv} onClick={() => claimTrip(tr)}>{t('pd.claim')}</button>}
                </li>
              );
            })}
          </ul>
        )}
        <form onSubmit={addTrip} className="grid gap-3 rounded-2xl bg-ivoire p-4 sm:grid-cols-2">
          <Field label={t('common.city')} list="pd-cities" value={trip.city} maxLength={80} onChange={(e) => setTrip({ ...trip, city: e.target.value })} required />
          <Field label={t('common.country')} value={trip.country} maxLength={80} onChange={(e) => setTrip({ ...trip, country: e.target.value })} required />
          <Field label={t('common.from')} type="date" value={trip.start} onChange={(e) => setTrip({ ...trip, start: e.target.value })} required />
          <Field label={t('common.to')} type="date" value={trip.end} min={trip.start} onChange={(e) => setTrip({ ...trip, end: e.target.value })}
            aria-invalid={!tripDatesOk} required />
          <Field label={`${t('pd.purpose')} ${t('common.optional')}`} value={trip.purpose} maxLength={300} onChange={(e) => setTrip({ ...trip, purpose: e.target.value })} className="sm:col-span-2" />
          {!tripDatesOk && <p className="text-sm text-red-700 sm:col-span-2">{t('pd.datesInvalid')}</p>}
          {trip.city.trim() && tripDatesOk && (() => {
            const pv = tripPreview(trip);
            return <p className="text-sm text-slate-700 sm:col-span-2">{pv ? pv.text : t('pd.noRate', { city: trip.city.trim() })}</p>;
          })()}
          <div className="sm:col-span-2"><button type="submit" className="btn-primary" disabled={busy || !trip.city.trim() || !tripDatesOk}>{t('pd.trip.add')}</button></div>
        </form>
      </Section>

      <Section id="pd-mileage" title={t('pd.mileage')} help={t('pd.mileage.help')}>
        {mileage.rate == null ? <p className="text-sm text-amber-900">{t('pd.mileage.noRate')}</p> : (
          <form onSubmit={claimMileage} className="grid gap-3 sm:grid-cols-2">
            <Field label={t('common.from')} list="pd-cities" value={mile.from} maxLength={80} onChange={(e) => setMile({ ...mile, from: e.target.value })} required />
            <Field label={t('common.to')} list="pd-cities" value={mile.to} maxLength={80} onChange={(e) => setMile({ ...mile, to: e.target.value })} required />
            <Field label={t('common.date')} type="date" value={mile.date} max={today()} onChange={(e) => setMile({ ...mile, date: e.target.value })} required />
            <div className="flex flex-col gap-2">
              <Field label={t('pd.mileage.km')} type="number" inputMode="decimal" min={0.1} max={5000} step="any" value={mile.km}
                onChange={(e) => setMile({ ...mile, km: e.target.value })} aria-invalid={mile.km !== '' && !kmOk} required
                hint={routerConfigured() ? t('pd.mileage.calcHint') : undefined} />
              {routerConfigured() && (
                <button type="button" className="btn-secondary" onClick={calc} disabled={busy || !fromCity || !toCity}>{t('pd.mileage.calc')}</button>
              )}
            </div>
            {mile.km !== '' && !kmOk && <p className="text-sm text-red-700 sm:col-span-2">{t('pd.mileage.kmInvalid')}</p>}
            {kmOk && (
              <p className="text-sm font-semibold text-slate-800 sm:col-span-2">
                {t('pd.mileage.preview', { km: Math.round(kmN * 10) / 10, rate: money(mileage.rate, mileage.currency), total: money(mileageAmount(kmN, mileage.rate), mileage.currency) })}
              </p>
            )}
            <div className="sm:col-span-2"><button type="submit" className="btn-primary" disabled={busy || !kmOk || !mile.from.trim() || !mile.to.trim()}>{t('pd.mileage.claim')}</button></div>
          </form>
        )}
      </Section>

      {finance && (
        <Section id="pd-rates" title={t('pd.rates')} help={t('pd.rates.help')}>
          {rates.length === 0 ? <p className="text-sm text-slate-500">{t('pd.rate.none')}</p> : (
            <ul className="divide-y divide-slate-100">
              {rates.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-bold text-slate-900">{place(r)} · {money(r.dailyRate, r.currency)} / {t('pd.rate.daily')}</p>
                    <p className="text-sm text-slate-600">{t('pd.rateSource', { source: r.source })}</p>
                  </div>
                  <ConfirmRemove question={t('pd.rate.removeConfirm', { place: place(r) })} confirmLabel={t('common.remove')} onConfirm={() => removeRate(r)} disabled={busy} />
                </li>
              ))}
            </ul>
          )}
          <form onSubmit={addRate} className="grid gap-3 rounded-2xl bg-ivoire p-4 sm:grid-cols-2" aria-label={t('pd.rate.add')}>
            <Field label={t('common.country')} value={rateForm.country} maxLength={80} onChange={(e) => setRateForm({ ...rateForm, country: e.target.value })} required />
            <Field label={`${t('common.city')} ${t('common.optional')}`} hint={t('pd.rate.cityHint')} list="pd-cities" value={rateForm.city} maxLength={80}
              onChange={(e) => setRateForm({ ...rateForm, city: e.target.value })} />
            <div className="grid grid-cols-[1fr_6rem] gap-3">
              <Field label={t('pd.rate.daily')} type="number" inputMode="decimal" min={0.01} step="0.01" value={rateForm.daily}
                onChange={(e) => setRateForm({ ...rateForm, daily: e.target.value })} required />
              <Field label={t('common.currency')} value={rateForm.currency} maxLength={3} pattern="[A-Z]{3}"
                onChange={(e) => setRateForm({ ...rateForm, currency: e.target.value.toUpperCase() })} required />
            </div>
            <Field label={t('pd.rate.source')} hint={t('pd.rate.sourceHint')} value={rateForm.source} minLength={3} maxLength={300}
              onChange={(e) => setRateForm({ ...rateForm, source: e.target.value })} required />
            <div className="sm:col-span-2"><button type="submit" className="btn-primary"
              disabled={busy || !(dailyN > 0) || rateForm.source.trim().length < 3 || rateForm.country.trim().length < 2}>{t('pd.rate.add')}</button></div>
          </form>
          <form onSubmit={saveMileage} className="grid gap-3 sm:grid-cols-[1fr_6rem_2fr_auto] sm:items-end">
            <Field label={t('pd.rate.mileage')} type="number" inputMode="decimal" min={0.001} step="0.001" value={mileForm.rate}
              onChange={(e) => setMileForm({ ...mileForm, rate: e.target.value })} required />
            <Field label={t('common.currency')} value={mileForm.currency} maxLength={3} pattern="[A-Z]{3}"
              onChange={(e) => setMileForm({ ...mileForm, currency: e.target.value.toUpperCase() })} required />
            <Field label={t('pd.rate.source')} value={mileForm.source} minLength={3} maxLength={300} onChange={(e) => setMileForm({ ...mileForm, source: e.target.value })} required />
            <button type="submit" className="btn-primary" disabled={busy || !(mileRateN > 0) || mileForm.source.trim().length < 3}>{t('common.save')}</button>
          </form>
        </Section>
      )}
    </div>
  );
};
