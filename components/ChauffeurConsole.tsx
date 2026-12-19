// Chauffeur (driver) console, in the management console for the `chauffeur` role: the driver's own profile,
// car-with-driver offers, requests (accept, propose other dates, decline) and published reviews.
// RLS and the RPCs limit everything to the driver's own chauffeur organisation; this screen only shows it.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from '../types';
import { useCities } from '../services/cityService';
import { useChauffeurI18n } from '../services/i18nChauffeur';
import { CANCELLATION_POLICIES, GROUP_TYPES, NO_FACTS, cancellationText, isCancellationPolicy, isGroupType, minutesFromHours, type OfferFacts } from '../services/offerTerms';
import {
  answerProblem, chauffeurRequests, deleteOffer, listOffers, loadProfile, myChauffeurPartners, parseLanguages,
  publishedReviews, respondToRequest, saveOffer, saveProfile,
  type ChauffeurAction, type ChauffeurAnswer, type ChauffeurOffer, type ChauffeurProfile, type ChauffeurRequest,
  type ConsolePartner, type PublishedReview,
} from '../services/chauffeurs';

type Notify = (m: string, type?: 'success' | 'error') => void;
const input = 'w-full min-h-[44px] px-3 rounded-xl border border-slate-300 text-sm font-normal';
const label = 'flex flex-col gap-1 text-sm font-semibold text-slate-700';
const btn = 'min-h-[44px] rounded-xl px-4 text-sm font-bold disabled:opacity-60';
/** The latest notify callback, so effects do not re-run when the parent passes a new function. */
function useNotify(onNotify?: Notify): Notify {
  const ref = useRef(onNotify);
  ref.current = onNotify;
  return useCallback<Notify>((m, type) => ref.current?.(m, type), []);
}
const intOrNull = (v: string) => (v.trim() === '' || Number.isNaN(Number(v)) ? null : Math.trunc(Number(v)));

export const ChauffeurConsole: React.FC<{ user: User | null; onNotify?: Notify }> = ({ user, onNotify }) => {
  const { ct } = useChauffeurI18n();
  const [partners, setPartners] = useState<ConsolePartner[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user?.id) return;
    myChauffeurPartners(user.id).then(setPartners).catch((e: Error) => setError(e.message));
  }, [user?.id]);

  if (error) return <p role="alert" className="rounded-2xl bg-rose-50 p-4 text-sm text-rose-700">{ct('con.loadFailed', { msg: error })}</p>;
  if (!partners) return null;
  if (!partners.length) return <p className="rounded-2xl bg-white border border-slate-100 p-6 text-slate-600">{ct('con.none')}</p>;
  return (
    <div className="space-y-10">
      {partners.map((p) => <PartnerConsole key={p.id} partner={p} onNotify={onNotify} />)}
    </div>
  );
};

const PartnerConsole: React.FC<{ partner: ConsolePartner; onNotify?: Notify }> = ({ partner, onNotify }) => {
  const { ct } = useChauffeurI18n();
  return (
    <section aria-labelledby={`ch-${partner.id}`} className="space-y-6">
      <div>
        <h3 id={`ch-${partner.id}`} className="text-2xl font-serif font-bold text-slate-900">{partner.name}</h3>
        <p className="text-sm text-slate-600">{ct('con.intro')}</p>
        {!partner.published && <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800">{ct('con.unpublished')}</p>}
      </div>
      <ProfileForm partnerId={partner.id} onNotify={onNotify} />
      <Offers partnerId={partner.id} onNotify={onNotify} />
      <Requests partnerId={partner.id} onNotify={onNotify} />
      <Reviews partnerId={partner.id} />
    </section>
  );
};

const ProfileForm: React.FC<{ partnerId: string; onNotify?: Notify }> = ({ partnerId, onNotify: rawNotify }) => {
  const { ct } = useChauffeurI18n();
  const onNotify = useNotify(rawNotify);
  const cities = useCities();
  const [p, setP] = useState<ChauffeurProfile | null>(null);
  const [langs, setLangs] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    loadProfile(partnerId).then((loaded) => {
      const base: ChauffeurProfile = loaded ?? {
        partnerId, bio: null, languages: [], serviceCityIds: [], yearsDriving: null, vehicleMake: null, vehicleModel: null,
        vehicleYear: null, vehicleSeats: null, airConditioning: true, photoUrl: null, licenceCheckedAt: null, insuranceCheckedAt: null,
      };
      setP(base);
      setLangs(base.languages.join(', '));
    }).catch((e: Error) => onNotify(e.message, 'error'));
  }, [partnerId, onNotify]);

  if (!p) return null;
  const set = <K extends keyof ChauffeurProfile>(k: K, v: ChauffeurProfile[K]) => setP({ ...p, [k]: v });
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { licenceCheckedAt: _l, insuranceCheckedAt: _i, ...rest } = p;
      await saveProfile({ ...rest, languages: parseLanguages(langs) });
      onNotify?.(ct('con.saved'), 'success');
    } catch (err) { onNotify?.((err as Error).message, 'error'); } finally { setBusy(false); }
  };
  return (
    <form onSubmit={submit} className="rounded-2xl bg-white border border-slate-200 p-5 grid gap-3 sm:grid-cols-2" aria-label={ct('con.profile')}>
      <h4 className="sm:col-span-2 text-lg font-bold text-slate-900">{ct('con.profile')}</h4>
      <label className={`${label} sm:col-span-2`}>{ct('con.bio')}
        <textarea maxLength={1000} rows={3} value={p.bio ?? ''} onChange={(e) => set('bio', e.target.value)} className={`${input} py-2`} />
      </label>
      <label className={label}>{ct('con.languages')}
        <input value={langs} onChange={(e) => setLangs(e.target.value)} className={input} />
      </label>
      <label className={label}>{ct('con.cities')}
        <select multiple value={p.serviceCityIds} className={`${input} min-h-[96px] py-1`}
          onChange={(e) => set('serviceCityIds', [...e.target.selectedOptions].map((o) => o.value).slice(0, 40))}>
          {cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </label>
      <label className={label}>{ct('con.years')}
        <input type="number" min={0} max={60} value={p.yearsDriving ?? ''} onChange={(e) => set('yearsDriving', intOrNull(e.target.value))} className={input} />
      </label>
      <label className={label}>{ct('con.seats')}
        <input type="number" min={1} max={50} value={p.vehicleSeats ?? ''} onChange={(e) => set('vehicleSeats', intOrNull(e.target.value))} className={input} />
      </label>
      <label className={label}>{ct('con.make')}
        <input maxLength={60} value={p.vehicleMake ?? ''} onChange={(e) => set('vehicleMake', e.target.value)} className={input} />
      </label>
      <label className={label}>{ct('con.model')}
        <input maxLength={60} value={p.vehicleModel ?? ''} onChange={(e) => set('vehicleModel', e.target.value)} className={input} />
      </label>
      <label className={label}>{ct('con.year')}
        <input type="number" min={1980} max={2100} value={p.vehicleYear ?? ''} onChange={(e) => set('vehicleYear', intOrNull(e.target.value))} className={input} />
      </label>
      <label className={label}>{ct('con.photo')}
        <input type="url" pattern="https://.*" maxLength={500} value={p.photoUrl ?? ''} onChange={(e) => set('photoUrl', e.target.value)} className={input} />
      </label>
      <label className="flex items-center gap-2 min-h-[44px] text-sm font-semibold text-slate-700">
        <input type="checkbox" checked={p.airConditioning} onChange={(e) => set('airConditioning', e.target.checked)} />{ct('card.ac')}
      </label>
      <button type="submit" disabled={busy} className={`${btn} sm:col-span-2 bg-cedar text-white`}>{ct('con.save')}</button>
    </form>
  );
};

const Offers: React.FC<{ partnerId: string; onNotify?: Notify }> = ({ partnerId, onNotify: rawNotify }) => {
  const { ct, lang } = useChauffeurI18n();
  const onNotify = useNotify(rawNotify);
  const [offers, setOffers] = useState<ChauffeurOffer[]>([]);
  const blank = { partnerId, name: '', capacity: 4, priceMad: null as number | null, published: true, facts: NO_FACTS };
  const [draft, setDraft] = useState(blank);
  const [draftKey, setDraftKey] = useState(0);
  const reload = useCallback(() => listOffers(partnerId).then(setOffers).catch((e: Error) => onNotify(e.message, 'error')), [partnerId, onNotify]);
  useEffect(() => { reload(); }, [reload]);

  const save = async (o: Omit<ChauffeurOffer, 'id'> & { id?: string }) => {
    try { await saveOffer(o); onNotify?.(ct('con.offerSaved'), 'success'); await reload(); return true; }
    catch (err) { onNotify?.((err as Error).message, 'error'); return false; }
  };
  const remove = async (id: string) => {
    try { await deleteOffer(id); await reload(); } catch (err) { onNotify?.((err as Error).message, 'error'); }
  };
  const row = (o: Omit<ChauffeurOffer, 'id'> & { id?: string }, onChange: (o: Omit<ChauffeurOffer, 'id'> & { id?: string }) => void) => (
    <div className="grid gap-2 sm:grid-cols-4 items-end">
      <label className={`${label} sm:col-span-2`}>{ct('con.offerName')}
        <input required minLength={2} maxLength={120} value={o.name} onChange={(e) => onChange({ ...o, name: e.target.value })} className={input} />
      </label>
      <label className={label}>{ct('con.capacity')}
        <input type="number" required min={1} max={50} value={o.capacity} onChange={(e) => onChange({ ...o, capacity: intOrNull(e.target.value) ?? 1 })} className={input} />
      </label>
      <label className={label}>{ct('con.price')}
        <input type="number" min={0} step="1" value={o.priceMad ?? ''} onChange={(e) => onChange({ ...o, priceMad: intOrNull(e.target.value) })} className={input} />
      </label>
      <label className="flex items-center gap-2 min-h-[44px] text-sm font-semibold text-slate-700">
        <input type="checkbox" checked={o.published} onChange={(e) => onChange({ ...o, published: e.target.checked })} />{ct('con.published')}
      </label>
      {offerFactsFields(o.facts ?? NO_FACTS, (facts) => onChange({ ...o, facts }))}
    </div>
  );
  // MSJ-511/512: the driver's own terms and facts; each one is optional and shown to travellers only when set.
  // Called as a function (not as a component) so the inputs keep focus while the driver types.
  function offerFactsFields(f: OfferFacts, set: (f: OfferFacts) => void) {
    return (
      <div className="grid gap-2 sm:grid-cols-3 sm:col-span-4" data-offer-facts-form>
        <label className={label}>{ct('con.cancel')}
          <select value={f.cancellation ?? ''} onChange={(e) => set({ ...f, cancellation: isCancellationPolicy(e.target.value) ? e.target.value : null })} className={input}>
            <option value="">{ct('con.cancelNone')}</option>
            {CANCELLATION_POLICIES.map((p) => <option key={p} value={p}>{cancellationText(p, lang)}</option>)}
          </select>
        </label>
        <label className={label}>{ct('con.durationHours')}
          <input type="number" min={0.25} max={336} step={0.5} defaultValue={f.durationMinutes !== null ? String(f.durationMinutes / 60) : ''}
            onChange={(e) => set({ ...f, durationMinutes: minutesFromHours(e.target.value) })} className={input} />
        </label>
        <label className={label}>{ct('con.group')}
          <select value={f.groupType ?? ''} onChange={(e) => set({ ...f, groupType: isGroupType(e.target.value) ? e.target.value : null })} className={input}>
            <option value="">{ct('con.groupNone')}</option>
            {GROUP_TYPES.map((g) => <option key={g} value={g}>{ct(`card.group.${g}`)}</option>)}
          </select>
        </label>
        <label className={label}>{ct('con.included')}
          <input maxLength={500} value={f.included ?? ''} onChange={(e) => set({ ...f, included: e.target.value || null })} className={input} />
        </label>
        <label className={label}>{ct('con.notIncluded')}
          <input maxLength={500} value={f.notIncluded ?? ''} onChange={(e) => set({ ...f, notIncluded: e.target.value || null })} className={input} />
        </label>
        <label className={label}>{ct('con.access')}
          <input maxLength={300} value={f.accessibility ?? ''} onChange={(e) => set({ ...f, accessibility: e.target.value || null })} className={input} />
        </label>
      </div>
    );
  }
  return (
    <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
      <h4 className="text-lg font-bold text-slate-900">{ct('con.offers')}</h4>
      {!offers.length && <p className="text-sm text-slate-600">{ct('con.noOffers')}</p>}
      {offers.map((o) => (
        <OfferRow key={o.id} offer={o} render={row} onSave={save} onDelete={() => remove(o.id)} />
      ))}
      <form key={draftKey} onSubmit={async (e) => { e.preventDefault(); if (await save(draft)) { setDraft(blank); setDraftKey((k) => k + 1); } }} className="space-y-2 border-t border-slate-100 pt-4">
        {row(draft, (o) => setDraft({ ...blank, ...o }))}
        <button type="submit" className={`${btn} bg-cedar text-white`}>{ct('con.addOffer')}</button>
      </form>
    </div>
  );
};

type OfferDraft = Omit<ChauffeurOffer, 'id'> & { id?: string };
const OfferRow: React.FC<{
  offer: ChauffeurOffer;
  render: (o: OfferDraft, onChange: (o: OfferDraft) => void) => React.ReactNode;
  onSave: (o: OfferDraft) => Promise<boolean>;
  onDelete: () => void;
}> = ({ offer, render, onSave, onDelete }) => {
  const { ct } = useChauffeurI18n();
  const [o, setO] = useState<OfferDraft>(offer);
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSave(o); }} className="space-y-2 rounded-xl border border-slate-100 p-3">
      {render(o, setO)}
      <div className="flex gap-2">
        <button type="submit" className={`${btn} bg-cedar text-white`}>{ct('con.saveOffer')}</button>
        <button type="button" onClick={onDelete} className={`${btn} bg-slate-100 text-slate-700`}>{ct('con.deleteOffer')}</button>
      </div>
    </form>
  );
};

const Requests: React.FC<{ partnerId: string; onNotify?: Notify }> = ({ partnerId, onNotify: rawNotify }) => {
  const { ct } = useChauffeurI18n();
  const onNotify = useNotify(rawNotify);
  const [rows, setRows] = useState<ChauffeurRequest[]>([]);
  const reload = useCallback(
    () => chauffeurRequests().then((r) => setRows(r.filter((x) => x.partnerId === partnerId))).catch((e: Error) => onNotify(e.message, 'error')),
    [partnerId, onNotify],
  );
  useEffect(() => { reload(); }, [reload]);
  return (
    <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
      <h4 className="text-lg font-bold text-slate-900">{ct('con.requests')}</h4>
      {!rows.length && <p className="text-sm text-slate-600">{ct('con.noRequests')}</p>}
      <ul className="space-y-3">
        {rows.map((r) => <RequestRow key={r.ref} r={r} onDone={reload} onNotify={onNotify} />)}
      </ul>
    </div>
  );
};

const RequestRow: React.FC<{ r: ChauffeurRequest; onDone: () => void; onNotify?: Notify }> = ({ r, onDone, onNotify }) => {
  const { ct } = useChauffeurI18n();
  const [a, setA] = useState<ChauffeurAnswer>({ meetingPoint: r.meetingPoint ?? '' });
  const [busy, setBusy] = useState(false);
  const open = r.status === 'requested' || r.status === 'time_proposed';
  const act = async (action: ChauffeurAction) => {
    const problem = answerProblem(action, a);
    if (problem) { onNotify?.(problem === 'note' ? ct('con.note') : ct('con.proposedStart'), 'error'); return; }
    setBusy(true);
    try { await respondToRequest(r.ref, action, a); onNotify?.(ct('con.answered'), 'success'); onDone(); }
    catch (err) { onNotify?.((err as Error).message, 'error'); } finally { setBusy(false); }
  };
  return (
    <li className="rounded-xl border border-slate-100 p-3 text-sm">
      <p className="font-semibold text-slate-900">
        {r.listingName ? `${r.listingName} · ` : ''}{ct('con.request', { name: r.firstName, guests: r.guests, start: r.startDate })}
        {r.endDate ? ` ${ct('con.requestEnd', { end: r.endDate })}` : ''}
      </p>
      <p className="text-xs text-slate-500">{ct('con.status', { status: r.status })} · {r.ref}</p>
      {r.notes && <p className="mt-1 text-slate-600">{ct('con.notes', { notes: r.notes })}</p>}
      {open && (
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <label className={`${label} sm:col-span-2`}>{ct('con.note')}
            <textarea rows={2} maxLength={500} value={a.note ?? ''} onChange={(e) => setA({ ...a, note: e.target.value })} className={`${input} py-2`} />
          </label>
          <label className={label}>{ct('con.meeting')}
            <input maxLength={200} value={a.meetingPoint ?? ''} onChange={(e) => setA({ ...a, meetingPoint: e.target.value })} className={input} />
          </label>
          <label className={label}>{ct('con.whatsapp')}
            <input type="tel" maxLength={20} value={a.whatsapp ?? ''} onChange={(e) => setA({ ...a, whatsapp: e.target.value })} className={input} />
          </label>
          <label className={label}>{ct('con.proposedStart')}
            <input type="date" value={a.proposedStart ?? ''} onChange={(e) => setA({ ...a, proposedStart: e.target.value })} className={input} />
          </label>
          <label className={label}>{ct('con.proposedEnd')}
            <input type="date" value={a.proposedEnd ?? ''} onChange={(e) => setA({ ...a, proposedEnd: e.target.value })} className={input} />
          </label>
          <div className="sm:col-span-2 flex flex-wrap gap-2">
            <button type="button" disabled={busy} onClick={() => act('approve')} className={`${btn} bg-emerald-600 text-white`}>{ct('con.approve')}</button>
            <button type="button" disabled={busy} onClick={() => act('propose')} className={`${btn} bg-white border border-slate-300 text-slate-800`}>{ct('con.propose')}</button>
            <button type="button" disabled={busy} onClick={() => act('decline')} className={`${btn} bg-slate-100 text-slate-700`}>{ct('con.decline')}</button>
          </div>
        </div>
      )}
    </li>
  );
};

const Reviews: React.FC<{ partnerId: string }> = ({ partnerId }) => {
  const { ct } = useChauffeurI18n();
  const [rows, setRows] = useState<PublishedReview[]>([]);
  useEffect(() => { publishedReviews(partnerId).then(setRows).catch(() => setRows([])); }, [partnerId]);
  return (
    <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-2">
      <h4 className="text-lg font-bold text-slate-900">{ct('con.reviews')}</h4>
      {!rows.length && <p className="text-sm text-slate-600">{ct('con.noPublished')}</p>}
      <ul className="space-y-2">
        {rows.map((r) => (
          <li key={r.id} className="text-sm">
            <span className="font-semibold text-slate-900">{ct('con.reviewLine', { rating: r.rating, name: r.reviewerName })}</span>
            {r.comment && <span className="text-slate-600">{' · '}{r.comment}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
};
