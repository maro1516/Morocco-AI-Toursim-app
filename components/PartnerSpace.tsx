import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Circle, Clock, Store } from 'lucide-react';

import {
  ONBOARDING_STEPS, loadMyOrganisations, loadOrganisationEvents, missingChecks, nextStep, submitForReview,
  type DomainEvent, type LifecycleStatus, type MyOrganisation,
} from '../services/lifecycle';
import { checkKey, eventKey, kindKey, usePartnerI18n, type PartnerKey } from '../services/i18nPartner';
import { isSupabaseConfigured } from '../services/supabaseClient';
import { useI18n } from '../services/i18n';
import { OrganisationQueue } from './OrganisationQueue';
import { BillingSummary } from './BillingTerms';

// MSJ-495: one screen per partner (riad, agency, experience, bazaar stall, restaurant, chauffeur) that follows the
// tenant lifecycle of MSJ-494. Everything shown comes from the database (my_organisations(), domain_events);
// no number is made up, and the only action is the one the database lets a member take: send or take back the file.

const statusKey = (s: string) => `status.${s}` as PartnerKey;

const STATUS_STYLE: Record<LifecycleStatus, string> = {
  draft: 'bg-slate-100 text-slate-700',
  submitted: 'bg-amber-100 text-amber-900',
  verified: 'bg-sky-100 text-sky-900',
  active: 'bg-emerald-100 text-emerald-900',
  suspended: 'bg-rose-100 text-rose-900',
  offboarded: 'bg-slate-200 text-slate-700',
};

function Steps({ status }: { status: LifecycleStatus }) {
  const { pt } = usePartnerI18n();
  const reached = ONBOARDING_STEPS.indexOf(status);
  return (
    <ol aria-label={pt('p.steps')} className="flex flex-wrap gap-2 text-xs font-semibold">
      {ONBOARDING_STEPS.map((s, i) => {
        const done = reached >= 0 && i <= reached;
        return (
          <li key={s} aria-current={s === status ? 'step' : undefined}
            className={`flex items-center gap-1 rounded-full px-3 py-1 ${done ? 'bg-emerald-50 text-emerald-900' : 'bg-slate-50 text-slate-500'}`}>
            {done ? <CheckCircle2 aria-hidden className="h-4 w-4" /> : <Circle aria-hidden className="h-4 w-4" />}
            {pt(statusKey(s))}
          </li>
        );
      })}
    </ol>
  );
}

function History({ orgId }: { orgId: string }) {
  const { pt, lang } = usePartnerI18n();
  const [events, setEvents] = useState<DomainEvent[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    loadOrganisationEvents(orgId).then(setEvents).catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, [orgId]);
  const label = (e: DomainEvent) => {
    const d = e.data ?? {};
    const check = typeof d.kind === 'string' ? checkKey(d.kind) : null;
    return pt(eventKey(e.event_type), {
      from: typeof d.from === 'string' ? pt(statusKey(d.from)) : '',
      to: typeof d.to === 'string' ? pt(statusKey(d.to)) : '',
      check: check ? pt(check) : String(d.kind ?? ''),
    });
  };
  if (error) return <p role="alert" className="text-sm text-rose-700">{pt('p.error', { error })}</p>;
  if (!events) return <p className="text-sm text-slate-500">{pt('p.loading')}</p>;
  if (!events.length) return <p className="text-sm text-slate-500">{pt('history.empty')}</p>;
  return (
    <ul className="space-y-2 text-sm">
      {events.map((e) => (
        <li key={e.id} className="flex flex-col gap-0.5 sm:flex-row sm:justify-between">
          <span className="text-slate-800">{label(e)}</span>
          <time dateTime={e.occurred_at} className="text-slate-500">
            {new Date(e.occurred_at).toLocaleString(lang, { dateStyle: 'medium', timeStyle: 'short' })}
          </time>
        </li>
      ))}
    </ul>
  );
}

const OrganisationCard: React.FC<{ org: MyOrganisation; onChanged: (msg: string) => void }> = ({ org, onChanged }) => {
  const { pt } = usePartnerI18n();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const step = nextStep(org);
  const missing = missingChecks(org);

  const act = async (withdraw: boolean) => {
    setBusy(true); setError('');
    try {
      await submitForReview(org.id, withdraw);
      onChanged(pt(withdraw ? 'p.withdrawn' : 'p.sent'));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <article className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm md:p-8" aria-labelledby={`org-${org.id}`}>
      <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 id={`org-${org.id}`} className="text-xl font-bold text-slate-900">{org.name}</h3>
          <p className="text-sm text-slate-600">
            {pt(kindKey(org.kind))}{org.roles.length ? ` · ${pt('p.yourRoles', { roles: org.roles.join(', ') })}` : ''}
          </p>
        </div>
        <span className={`rounded-full px-3 py-1 text-sm font-bold ${STATUS_STYLE[org.lifecycle_status] ?? STATUS_STYLE.draft}`}>
          {pt(statusKey(org.lifecycle_status))}
        </span>
      </header>

      {ONBOARDING_STEPS.includes(org.lifecycle_status) && <Steps status={org.lifecycle_status} />}

      <section className="mt-5 rounded-2xl bg-ivoire p-4" aria-label={pt('p.next')}>
        <h4 className="mb-1 text-sm font-bold text-slate-900">{pt('p.next')}</h4>
        <p className="text-sm text-slate-800">{pt(`next.${step}` as PartnerKey)}</p>
        {org.status_reason && (org.lifecycle_status === 'suspended' || org.lifecycle_status === 'offboarded' || org.lifecycle_status === 'draft') && (
          <p className="mt-2 text-sm text-slate-700">{pt('p.reason', { reason: org.status_reason })}</p>
        )}
        {(org.lifecycle_status === 'draft' || org.lifecycle_status === 'submitted') && (
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button type="button" disabled={busy} onClick={() => act(org.lifecycle_status === 'submitted')}
              className={`min-h-[44px] rounded-xl px-5 py-2 text-sm font-bold focus:outline-none focus-visible:ring-2 focus-visible:ring-cedar focus-visible:ring-offset-2 disabled:opacity-60 ${org.lifecycle_status === 'draft' ? 'bg-cedar text-white hover:bg-slate-900' : 'border border-slate-300 bg-white text-slate-900 hover:bg-slate-50'}`}>
              {busy ? pt('p.sending') : pt(org.lifecycle_status === 'draft' ? 'p.submit' : 'p.withdraw')}
            </button>
            {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
          </div>
        )}
      </section>

      <section className="mt-5">
        <h4 className="mb-2 text-sm font-bold text-slate-900">{pt('checks.title')}</h4>
        <ul className="grid gap-2 sm:grid-cols-2">
          {org.required_checks.map((c) => {
            const ck = checkKey(c);
            const expiring = org.expiring_checks.includes(c);
            const passed = !missing.includes(c);
            return (
              <li key={c} className="flex items-center gap-2 text-sm">
                {expiring ? <Clock aria-hidden className="h-4 w-4 text-amber-700" />
                  : passed ? <CheckCircle2 aria-hidden className="h-4 w-4 text-emerald-700" />
                  : <Circle aria-hidden className="h-4 w-4 text-slate-400" />}
                <span className="text-slate-800">{ck ? pt(ck) : c}</span>
                <span className="text-slate-500">· {pt(expiring ? 'checks.expiring' : passed ? 'checks.passed' : 'checks.missing')}</span>
              </li>
            );
          })}
        </ul>
      </section>

      <p className="mt-5 text-sm text-slate-700">{pt('p.offers', { n: org.offers_published })}</p>

      {org.kind !== 'client_company' && <BillingSummary orgId={org.id} />}

      <div className="mt-4">
        <button type="button" aria-expanded={showHistory} onClick={() => setShowHistory((v) => !v)}
          className="min-h-[44px] rounded-xl px-1 text-sm font-bold text-cedar underline underline-offset-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-cedar">
          {pt(showHistory ? 'history.hide' : 'history.show')}
        </button>
        {showHistory && (
          <section className="mt-3" aria-label={pt('history.title')}>
            <History orgId={org.id} />
          </section>
        )}
      </div>
    </article>
  );
};

export const PartnerSpace: React.FC<{ signedIn: boolean; isAdmin?: boolean; onSignIn?: () => void; onShowNotification?: (m: string, type?: 'success' | 'error' | 'info') => void }> = ({ signedIn, isAdmin = false, onSignIn, onShowNotification }) => {
  const { pt } = usePartnerI18n();
  const { t } = useI18n();
  const [orgs, setOrgs] = useState<MyOrganisation[] | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setError(''); setOrgs(null);
    loadMyOrganisations().then(setOrgs).catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, []);
  useEffect(() => { if (signedIn && isSupabaseConfigured) load(); }, [signedIn, load]);

  let body: React.ReactNode;
  if (!isSupabaseConfigured) body = <p className="text-slate-700">{pt('p.notConfigured')}</p>;
  else if (!signedIn) {
    body = (
      <div className="flex flex-col items-start gap-3">
        <p className="text-slate-700">{pt('p.signIn')}</p>
        {onSignIn && <button type="button" onClick={onSignIn} className="min-h-[44px] rounded-xl bg-cedar px-5 py-2 text-sm font-bold text-white">{t('nav.signIn')}</button>}
      </div>
    );
  } else if (error) {
    body = (
      <div className="flex flex-col items-start gap-3">
        <p role="alert" className="text-rose-700">{pt('p.error', { error })}</p>
        <button type="button" onClick={load} className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-5 py-2 text-sm font-bold">{pt('p.retry')}</button>
      </div>
    );
  } else if (!orgs) body = <p className="text-slate-500">{pt('p.loading')}</p>;
  else if (!orgs.length && isAdmin) body = null;
  else if (!orgs.length) {
    body = (
      <div className="rounded-3xl border border-slate-100 bg-white p-8 text-center">
        <Store aria-hidden className="mx-auto mb-4 h-10 w-10 text-slate-400" />
        <p className="font-bold text-slate-900">{pt('p.empty')}</p>
        <p className="mt-2 text-sm text-slate-600">{pt('p.emptyText')}</p>
      </div>
    );
  } else {
    body = (
      <div className="grid gap-6">
        {orgs.map((o) => (
          <OrganisationCard key={o.id} org={o} onChanged={(m) => { onShowNotification?.(m, 'success'); load(); }} />
        ))}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-6 py-12">
      <div className="mb-8">
        <h2 className="mb-2 font-serif text-3xl font-bold text-slate-900 md:text-4xl">{pt('p.title')}</h2>
        <p className="text-sm text-slate-600 md:text-base">{pt('p.intro')}</p>
      </div>
      {signedIn && isAdmin && isSupabaseConfigured && <OrganisationQueue onShowNotification={onShowNotification} />}
      {body}
    </div>
  );
};

export default PartnerSpace;
