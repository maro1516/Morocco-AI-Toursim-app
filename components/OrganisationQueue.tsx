import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Circle, Clock, XCircle } from 'lucide-react';

import {
  adminMoves, loadChecks, loadOrganisationQueue, needsReason, recordCheck, requiredChecks, setOrganisationStatus,
  type LifecycleStatus, type OrganisationCheck, type QueueOrganisation,
} from '../services/lifecycle';
import { checkKey, kindKey, usePartnerI18n, type PartnerKey } from '../services/i18nPartner';
import { BillingEditor } from './BillingTerms';

// MSJ-496: the admin's review queue. Each document check and each status move goes through an RPC that the
// database checks again (admins only, allowed moves only, verification only with every required check in date).

const FILTERS: LifecycleStatus[] = ['submitted', 'verified', 'suspended', 'draft', 'active'];
const statusKey = (s: string) => `status.${s}` as PartnerKey;
const today = () => new Date().toISOString().slice(0, 10);
const in30 = () => new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);

type Notify = (m: string, type?: 'success' | 'error' | 'info') => void;

const CheckRow: React.FC<{ org: QueueOrganisation; kind: string; check?: OrganisationCheck; onDone: (m: string) => void }> = ({ org, kind, check, onDone }) => {
  const { pt } = usePartnerI18n();
  const [endsOn, setEndsOn] = useState(check?.expires_on ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const ck = checkKey(kind);
  const label = ck ? pt(ck) : kind;
  const expired = check?.status === 'passed' && !!check.expires_on && check.expires_on < today();
  const expiring = check?.status === 'passed' && !!check.expires_on && !expired && check.expires_on <= in30();
  const state: PartnerKey = !check || check.status === 'pending' || expired ? 'checks.missing'
    : check.status === 'failed' ? 'checks.failed' : expiring ? 'checks.expiring' : 'checks.passed';
  const save = async (status: 'passed' | 'failed') => {
    setBusy(true); setError('');
    try { await recordCheck(org.id, kind, status, status === 'passed' ? endsOn || null : null); onDone(pt('q.recorded', { check: label })); }
    catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  };
  const Icon = state === 'checks.passed' ? CheckCircle2 : state === 'checks.failed' ? XCircle : state === 'checks.expiring' ? Clock : Circle;
  return (
    <li className="flex flex-col gap-2 border-b border-slate-100 py-3 last:border-0 md:flex-row md:items-center md:justify-between">
      <div className="flex items-center gap-2 text-sm">
        <Icon aria-hidden className="h-4 w-4 text-slate-500" />
        <span className="font-semibold text-slate-900">{label}</span>
        <span className="text-slate-600">· {pt(state)}{check?.expires_on ? ` (${check.expires_on})` : ''}</span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 text-xs text-slate-700">
          {pt('q.endsOn')}
          <input type="date" value={endsOn} min={today()} onChange={(e) => setEndsOn(e.target.value)}
            className="min-h-[44px] rounded-lg border border-slate-300 px-2 text-sm" />
        </label>
        <button type="button" disabled={busy} onClick={() => save('passed')}
          className="min-h-[44px] rounded-lg bg-cedar px-3 text-sm font-bold text-white disabled:opacity-60">{pt('q.checkPass')}</button>
        <button type="button" disabled={busy} onClick={() => save('failed')}
          className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 text-sm font-bold text-slate-900 disabled:opacity-60">{pt('q.checkFail')}</button>
      </div>
      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
    </li>
  );
};

const QueueRow: React.FC<{ org: QueueOrganisation; checks: OrganisationCheck[]; onChanged: (m: string) => void }> = ({ org, checks, onChanged }) => {
  const { pt, lang } = usePartnerI18n();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [confirmClose, setConfirmClose] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const move = async (to: LifecycleStatus) => {
    if (needsReason(to) && !reason.trim()) { setError(pt('q.reasonNeeded')); return; }
    if (to === 'offboarded' && !confirmClose) { setConfirmClose(true); return; }
    setBusy(true); setError('');
    try {
      await setOrganisationStatus(org.id, to, needsReason(to) ? reason : null);
      onChanged(pt('q.moved', { name: org.name, status: pt(statusKey(to)) }));
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  };

  return (
    <li className="rounded-2xl border border-slate-100 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-bold text-slate-900">{org.name}</p>
          <p className="text-sm text-slate-600">
            {pt(kindKey(org.kind))} · {pt(statusKey(org.lifecycle_status))}
            {org.status_changed_at ? ` · ${pt('q.since', { date: new Date(org.status_changed_at).toLocaleDateString(lang) })}` : ''}
          </p>
        </div>
        <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)}
          className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-900">
          {pt(open ? 'q.hide' : 'q.review')}
        </button>
      </div>
      {open && (
        <div className="mt-4">
          <h4 className="mb-1 text-sm font-bold text-slate-900">{pt('checks.title')}</h4>
          <ul>
            {requiredChecks(org.kind).map((k) => (
              <CheckRow key={k} org={org} kind={k} check={checks.find((c) => c.kind === k)} onDone={onChanged} />
            ))}
          </ul>
          {org.status_reason && <p className="mt-3 text-sm text-slate-700">{pt('p.reason', { reason: org.status_reason })}</p>}
          {adminMoves(org.lifecycle_status).some(needsReason) && (
            <label className="mt-4 block text-sm text-slate-800">
              {pt('q.reason')}
              <textarea value={reason} maxLength={280} rows={2} onChange={(e) => setReason(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-slate-300 p-2 text-sm" />
            </label>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            {adminMoves(org.lifecycle_status).map((to) => (
              <button key={to} type="button" disabled={busy} onClick={() => move(to)}
                className={`min-h-[44px] rounded-xl px-4 text-sm font-bold disabled:opacity-60 ${to === 'offboarded' || to === 'suspended' ? 'border border-rose-300 bg-white text-rose-800' : 'bg-cedar text-white'}`}>
                {to === 'offboarded' && confirmClose ? pt('q.confirmClose', { name: org.name }) : pt('q.moveTo', { status: pt(statusKey(to)) })}
              </button>
            ))}
          </div>
          {error && <p role="alert" className="mt-2 text-sm text-rose-700">{error}</p>}
          <BillingEditor orgId={org.id} orgName={org.name} kind={org.kind} onDone={onChanged} />
        </div>
      )}
    </li>
  );
};

export const OrganisationQueue: React.FC<{ onShowNotification?: Notify }> = ({ onShowNotification }) => {
  const { pt } = usePartnerI18n();
  const [status, setStatus] = useState<LifecycleStatus>('submitted');
  const [orgs, setOrgs] = useState<QueueOrganisation[] | null>(null);
  const [checks, setChecks] = useState<OrganisationCheck[]>([]);
  const [error, setError] = useState('');

  // A refresh after an action keeps the list (and the open row) on screen; a new filter starts from empty.
  const load = useCallback(async () => {
    setError('');
    try {
      const list = await loadOrganisationQueue(status);
      setChecks(await loadChecks(list.map((o) => o.id)));
      setOrgs(list);
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
  }, [status]);
  useEffect(() => { setOrgs(null); load(); }, [load]);

  return (
    <section aria-labelledby="org-queue" className="mb-10">
      <h3 id="org-queue" className="mb-1 text-2xl font-bold text-slate-900">{pt('q.title')}</h3>
      <p className="mb-4 text-sm text-slate-600">{pt('q.intro')}</p>
      <div role="group" aria-label={pt('q.show')} className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map((s) => (
          <button key={s} type="button" aria-pressed={s === status} onClick={() => setStatus(s)}
            className={`min-h-[44px] rounded-full px-4 text-sm font-bold ${s === status ? 'bg-cedar text-white' : 'border border-slate-300 bg-white text-slate-800'}`}>
            {pt(statusKey(s))}
          </button>
        ))}
      </div>
      {error ? (
        <div className="flex flex-col items-start gap-2">
          <p role="alert" className="text-rose-700">{pt('p.error', { error })}</p>
          <button type="button" onClick={load} className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold">{pt('p.retry')}</button>
        </div>
      ) : !orgs ? <p className="text-slate-500">{pt('p.loading')}</p>
        : !orgs.length ? <p className="text-slate-600">{pt('q.empty')}</p>
        : (
          <ul className="grid gap-3">
            {orgs.map((o) => (
              <QueueRow key={o.id} org={o} checks={checks.filter((c) => c.organisation_id === o.id)}
                onChanged={(m) => { onShowNotification?.(m, 'success'); load(); }} />
            ))}
          </ul>
        )}
    </section>
  );
};

export default OrganisationQueue;
