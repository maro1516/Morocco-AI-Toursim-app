// Admin tab for car rental with a chauffeur: create a chauffeur and link the driver's account, publish it, record
// that the licence and insurance were checked, enter external ratings copied from a public page, and moderate
// traveller reviews. Every action is checked again in the database (admins only).
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useCities } from '../services/cityService';
import { useChauffeurI18n } from '../services/i18nChauffeur';
import {
  EXTERNAL_PLATFORMS, adminChauffeurs, adminCreateChauffeur, deleteExternalRating, listExternalRatings, markChecked,
  moderateReview, pendingReviews, platformLabel, saveExternalRating, setChauffeurPublished,
  type AdminChauffeur, type ExternalPlatform, type ExternalRating, type PendingReview,
} from '../services/chauffeurs';

type Notify = (m: string, type?: 'success' | 'error') => void;
const input = 'w-full min-h-[44px] px-3 rounded-xl border border-slate-300 text-sm font-normal';
const label = 'flex flex-col gap-1 text-sm font-semibold text-slate-700';
const btn = 'min-h-[44px] rounded-xl px-4 text-sm font-bold disabled:opacity-60';
const today = () => new Date().toISOString().slice(0, 10);

export const AdminChauffeurs: React.FC<{ onNotify?: Notify }> = ({ onNotify: rawNotify }) => {
  const { ct } = useChauffeurI18n();
  const ref = useRef(rawNotify);
  ref.current = rawNotify;
  const onNotify = useCallback<Notify>((m, type) => ref.current?.(m, type), []);
  const [rows, setRows] = useState<AdminChauffeur[]>([]);
  const reload = useCallback(() => adminChauffeurs().then(setRows).catch((e: Error) => onNotify(e.message, 'error')), [onNotify]);
  useEffect(() => { reload(); }, [reload]);

  return (
    <div className="space-y-8">
      <div>
        <h3 className="text-2xl font-serif font-bold text-slate-900">{ct('adm.title')}</h3>
        <p className="text-sm text-slate-600">{ct('adm.intro')}</p>
      </div>
      <CreateForm onCreated={reload} onNotify={onNotify} />
      <section className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4" aria-labelledby="adm-ch-list">
        <h4 id="adm-ch-list" className="text-lg font-bold text-slate-900">{ct('adm.list')}</h4>
        {!rows.length && <p className="text-sm text-slate-600">{ct('adm.empty')}</p>}
        <ul className="space-y-4">
          {rows.map((c) => <ChauffeurRow key={c.id} c={c} onChanged={reload} onNotify={onNotify} />)}
        </ul>
      </section>
      <Moderation onNotify={onNotify} />
    </div>
  );
};

const CreateForm: React.FC<{ onCreated: () => void; onNotify: Notify }> = ({ onCreated, onNotify }) => {
  const { ct } = useChauffeurI18n();
  const cities = useCities();
  const blank = { name: '', cityId: '', contactEmail: '', memberEmail: '' };
  const [f, setF] = useState(blank);
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try { await adminCreateChauffeur(f); onNotify(ct('adm.created'), 'success'); setF(blank); onCreated(); }
    catch (err) { onNotify((err as Error).message, 'error'); } finally { setBusy(false); }
  };
  return (
    <form onSubmit={submit} className="rounded-2xl bg-white border border-slate-200 p-5 grid gap-3 sm:grid-cols-2" aria-label={ct('adm.create')}>
      <h4 className="sm:col-span-2 text-lg font-bold text-slate-900">{ct('adm.create')}</h4>
      <label className={label}>{ct('adm.name')}
        <input required minLength={2} maxLength={120} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} className={input} />
      </label>
      <label className={label}>{ct('adm.city')}
        <select value={f.cityId} onChange={(e) => setF({ ...f, cityId: e.target.value })} className={input}>
          <option value="">—</option>
          {cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </label>
      <label className={label}>{ct('adm.contact')}
        <input type="email" required maxLength={254} value={f.contactEmail} onChange={(e) => setF({ ...f, contactEmail: e.target.value })} className={input} />
      </label>
      <label className={label}>{ct('adm.member')}
        <input type="email" required maxLength={254} value={f.memberEmail} onChange={(e) => setF({ ...f, memberEmail: e.target.value })} className={input} />
      </label>
      <button type="submit" disabled={busy} className={`${btn} sm:col-span-2 bg-cedar text-white`}>{ct('adm.createBtn')}</button>
    </form>
  );
};

const ChauffeurRow: React.FC<{ c: AdminChauffeur; onChanged: () => void; onNotify: Notify }> = ({ c, onChanged, onNotify }) => {
  const { ct } = useChauffeurI18n();
  const run = async (fn: () => Promise<void>) => {
    try { await fn(); onNotify(ct('adm.done'), 'success'); onChanged(); } catch (err) { onNotify((err as Error).message, 'error'); }
  };
  const when = (d: string | null) => (d ? d.slice(0, 10) : ct('adm.notChecked'));
  return (
    <li className="rounded-xl border border-slate-100 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-bold text-slate-900">{c.name}</p>
          <p className="text-xs text-slate-500">{ct('adm.row', { offers: c.offers, members: c.members })} · {c.published ? ct('adm.public') : ct('adm.hidden')}</p>
          <p className="text-xs text-slate-500">{ct('adm.licence')}: {when(c.licenceCheckedAt)} · {ct('adm.insurance')}: {when(c.insuranceCheckedAt)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => run(() => setChauffeurPublished(c.id, !c.published))} className={`${btn} ${c.published ? 'bg-slate-100 text-slate-700' : 'bg-emerald-600 text-white'}`}>
            {c.published ? ct('adm.unpublish') : ct('adm.publish')}
          </button>
          <button type="button" onClick={() => run(() => markChecked(c.id, 'licence'))} className={`${btn} bg-white border border-slate-300 text-slate-800`}>{ct('adm.markLicence')}</button>
          <button type="button" onClick={() => run(() => markChecked(c.id, 'insurance'))} className={`${btn} bg-white border border-slate-300 text-slate-800`}>{ct('adm.markInsurance')}</button>
        </div>
      </div>
      <ExternalRatings partnerId={c.id} onNotify={onNotify} />
    </li>
  );
};

const ExternalRatings: React.FC<{ partnerId: string; onNotify: Notify }> = ({ partnerId, onNotify }) => {
  const { ct } = useChauffeurI18n();
  const [rows, setRows] = useState<ExternalRating[]>([]);
  const blank = (): ExternalRating => ({ partnerId, platform: 'trustpilot', platformName: null, score: 0, scale: 5, reviewCount: null, sourceUrl: '', checkedOn: today() });
  const [f, setF] = useState<ExternalRating>(blank);
  const reload = useCallback(() => listExternalRatings(partnerId).then(setRows).catch((e: Error) => onNotify(e.message, 'error')), [partnerId, onNotify]);
  useEffect(() => { reload(); }, [reload]);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    try { await saveExternalRating(f); onNotify(ct('adm.extSaved'), 'success'); setF(blank()); reload(); }
    catch (err) { onNotify((err as Error).message, 'error'); }
  };
  const remove = async (id?: string) => {
    if (!id) return;
    try { await deleteExternalRating(id); reload(); } catch (err) { onNotify((err as Error).message, 'error'); }
  };
  return (
    <div className="rounded-xl bg-slate-50 p-3 space-y-2">
      <p className="text-sm font-bold text-slate-800">{ct('adm.ext')}</p>
      <p className="text-xs text-slate-600">{ct('adm.extHint')}</p>
      <ul className="space-y-1">
        {rows.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold">{platformLabel(r, ct('platform.other'))}: {r.score}/{r.scale}</span>
            {r.reviewCount !== null && <span>({r.reviewCount})</span>}
            <span>{r.checkedOn}</span>
            <a href={r.sourceUrl} target="_blank" rel="noopener noreferrer nofollow" className="underline text-cedar">{r.sourceUrl}</a>
            <button type="button" onClick={() => remove(r.id)} className="min-h-[44px] px-2 font-bold text-rose-700">{ct('adm.removeExt')}</button>
          </li>
        ))}
      </ul>
      <form onSubmit={submit} className="grid gap-2 sm:grid-cols-3 items-end">
        <label className={label}>{ct('adm.platform')}
          <select value={f.platform} onChange={(e) => setF({ ...f, platform: e.target.value as ExternalPlatform })} className={input}>
            {EXTERNAL_PLATFORMS.map((p) => <option key={p} value={p}>{platformLabel({ platform: p, platformName: null }, ct('platform.other'))}</option>)}
          </select>
        </label>
        {f.platform === 'other' && (
          <label className={label}>{ct('adm.platformName')}
            <input required minLength={2} maxLength={60} value={f.platformName ?? ''} onChange={(e) => setF({ ...f, platformName: e.target.value })} className={input} />
          </label>
        )}
        <label className={label}>{ct('adm.score')}
          <input type="number" required min={0} max={f.scale} step="0.1" value={f.score} onChange={(e) => setF({ ...f, score: Number(e.target.value) })} className={input} />
        </label>
        <label className={label}>{ct('adm.scale')}
          <select value={f.scale} onChange={(e) => setF({ ...f, scale: e.target.value === '10' ? 10 : 5 })} className={input}>
            <option value="5">5</option>
            <option value="10">10</option>
          </select>
        </label>
        <label className={label}>{ct('adm.count')}
          <input type="number" min={0} value={f.reviewCount ?? ''} onChange={(e) => setF({ ...f, reviewCount: e.target.value === '' ? null : Math.trunc(Number(e.target.value)) })} className={input} />
        </label>
        <label className={label}>{ct('adm.url')}
          <input type="url" required pattern="https://.*" maxLength={500} value={f.sourceUrl} onChange={(e) => setF({ ...f, sourceUrl: e.target.value })} className={input} />
        </label>
        <label className={label}>{ct('adm.checked')}
          <input type="date" required max={today()} value={f.checkedOn} onChange={(e) => setF({ ...f, checkedOn: e.target.value })} className={input} />
        </label>
        <button type="submit" className={`${btn} bg-cedar text-white`}>{ct('adm.saveExt')}</button>
      </form>
    </div>
  );
};

const Moderation: React.FC<{ onNotify: Notify }> = ({ onNotify }) => {
  const { ct } = useChauffeurI18n();
  const [rows, setRows] = useState<PendingReview[]>([]);
  const reload = useCallback(() => pendingReviews().then(setRows).catch((e: Error) => onNotify(e.message, 'error')), [onNotify]);
  useEffect(() => { reload(); }, [reload]);
  const decide = async (ref: string, d: 'publish' | 'hide') => {
    try { await moderateReview(ref, d); onNotify(ct('adm.done'), 'success'); reload(); } catch (err) { onNotify((err as Error).message, 'error'); }
  };
  return (
    <section className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3" aria-labelledby="adm-ch-mod">
      <h4 id="adm-ch-mod" className="text-lg font-bold text-slate-900">{ct('adm.pending')}</h4>
      {!rows.length && <p className="text-sm text-slate-600">{ct('adm.noPending')}</p>}
      <ul className="space-y-3">
        {rows.map((r) => (
          <li key={r.ref} className="rounded-xl border border-slate-100 p-3 text-sm">
            <p className="font-semibold text-slate-900">{ct('adm.pendingLine', { rating: r.rating, partner: r.partnerName, name: r.firstName })}</p>
            {r.comment && <p className="mt-1 text-slate-600">{r.comment}</p>}
            <p className="text-xs text-slate-500">{r.ref} · {r.startDate}</p>
            <div className="mt-2 flex gap-2">
              <button type="button" onClick={() => decide(r.ref, 'publish')} className={`${btn} bg-emerald-600 text-white`}>{ct('adm.publishReview')}</button>
              <button type="button" onClick={() => decide(r.ref, 'hide')} className={`${btn} bg-slate-100 text-slate-700`}>{ct('adm.hideReview')}</button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
};
