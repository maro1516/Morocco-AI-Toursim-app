import React, { useCallback, useEffect, useId, useMemo, useState } from 'react';
import { AlertTriangle, Clock, Inbox, Mail, Phone, RefreshCw, X } from 'lucide-react';
import type { User } from '../types';
import { can } from '../services/iam';
import { dataService } from '../services/dataService';
import {
  LEAD_TEAMS, LEAD_STATES, OPEN_STATES, STAFF_CHANNELS, LeadError,
  listLeads, slaBreaches, leadContacts, assignLead, logLeadContact, moveLead, nextMoves, templatesFor, fillTemplate, listAgents,
  type Lead, type LeadContact, type LeadState, type LeadTeam, type ContactKind, type LeadChannel,
} from '../services/leads';
import { useSupportI18n, type SupportKey } from '../services/i18nSupport';

type StateFilter = 'open' | 'all' | LeadState;
type Person = { id: string; name: string };

const STATE_TONE: Record<LeadState, string> = {
  new: 'bg-sky-50 text-sky-800',
  assigned: 'bg-amber-50 text-amber-800',
  contacted: 'bg-indigo-50 text-indigo-800',
  qualified: 'bg-emerald-50 text-emerald-800',
  booked: 'bg-emerald-100 text-emerald-900',
  lost: 'bg-slate-100 text-slate-600',
};

/**
 * MSJ-332: leads inbox for admins and support agents (migration 033). Rows come from RLS (each person sees
 * the leads of their team, admins all); every change goes through assign_lead, log_lead_contact or move_lead,
 * which check again who may act. Nothing is invented: an empty list says so.
 */
export const LeadsInbox: React.FC<{ user: User | null; embedded?: boolean }> = ({ user, embedded = false }) => {
  const { st, lang } = useSupportI18n();
  const uid = useId();
  const isAdmin = can(user, 'leads.read_all');
  const [leads, setLeads] = useState<Lead[]>([]);
  const [late, setLate] = useState<Map<string, number>>(new Map());
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<LeadError | null>(null);
  const [team, setTeam] = useState<'all' | LeadTeam>('all');
  const [stateFilter, setStateFilter] = useState<StateFilter>('open');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [people, setPeople] = useState<Record<string, Person[]>>({});
  const [names, setNames] = useState<Record<string, string>>({});

  const when = useMemo(() => new Intl.DateTimeFormat(lang === 'ar' ? 'ar-MA' : lang, { dateStyle: 'medium', timeStyle: 'short' }), [lang]);
  const fmt = (iso: string) => { try { return when.format(new Date(iso)); } catch { return iso; } };

  // quiet: refresh after an action without unmounting the open lead (keeps its status message).
  const load = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    setLoadError(null);
    try {
      const [rows, breaches] = await Promise.all([listLeads(), slaBreaches()]);
      setLeads(rows);
      setLate(breaches);
    } catch (err) {
      setLoadError(err instanceof LeadError ? err : new LeadError('failed', String(err)));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  // Admins assign to anyone allowed: active agents of the lead's team, and admins (who may own any lead).
  useEffect(() => {
    if (!isAdmin) return;
    let live = true;
    Promise.all([dataService.listUsers(), listAgents()])
      .then(([users, agents]) => {
        if (!live) return;
        const nameOf = Object.fromEntries(users.map((u) => [u.id, u.name || u.email]));
        const admins = users.filter((u) => u.role === 'admin').map((u) => ({ id: u.id, name: nameOf[u.id] }));
        const byTeam = (t: string) => agents.filter((a) => a.active && a.team === t).map((a) => ({ id: a.userId, name: nameOf[a.userId] ?? st('ag.unknownUser') }));
        const uniq = (list: Person[]) => list.filter((p, i) => list.findIndex((q) => q.id === p.id) === i);
        setNames(nameOf);
        setPeople({
          commercial: uniq([...byTeam('commercial'), ...admins]),
          guide: uniq([...byTeam('guide'), ...admins]),
          privacy: admins,
          founder: admins,
        });
      })
      .catch(() => { /* the list of people is a convenience; claiming still works */ });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin]);

  const shown = leads.filter((l) => (team === 'all' || l.team === team)
    && (stateFilter === 'all' || (stateFilter === 'open' ? OPEN_STATES.includes(l.state) : l.state === stateFilter)));
  const selected = leads.find((l) => l.id === selectedId) ?? null;

  const select = 'rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900';

  return (
    <div className={embedded ? '' : 'mx-auto max-w-7xl px-4 py-10 md:px-6'}>
      <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          {embedded
            ? <h3 className="mb-1 text-xl font-bold text-slate-900">{st('li.title')}</h3>
            : <h1 className="mb-1 font-serif text-3xl font-bold text-slate-900">{st('li.title')}</h1>}
          <p className="max-w-2xl text-sm text-slate-600">{st('li.intro')}</p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor={`${uid}-team`} className="mb-1 block text-xs font-bold text-slate-600">{st('li.filterTeam')}</label>
            <select id={`${uid}-team`} value={team} onChange={(e) => setTeam(e.target.value as 'all' | LeadTeam)} className={select}>
              <option value="all">{st('li.allTeams')}</option>
              {LEAD_TEAMS.map((t) => <option key={t} value={t}>{st(`li.team.${t}` as SupportKey)}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor={`${uid}-state`} className="mb-1 block text-xs font-bold text-slate-600">{st('li.filterState')}</label>
            <select id={`${uid}-state`} value={stateFilter} onChange={(e) => setStateFilter(e.target.value as StateFilter)} className={select}>
              <option value="open">{st('li.openStates')}</option>
              <option value="all">{st('li.allStates')}</option>
              {LEAD_STATES.map((s) => <option key={s} value={s}>{st(`li.state.${s}` as SupportKey)}</option>)}
            </select>
          </div>
          <button type="button" onClick={() => void load()}
            className="flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50">
            <RefreshCw className="h-4 w-4" aria-hidden="true" /> {st('li.refresh')}
          </button>
        </div>
      </div>

      {loading && <p role="status" className="text-sm text-slate-500">{st('li.loading')}</p>}
      {!loading && loadError && (
        <p role="alert" className="rounded-2xl bg-rose-50 p-4 text-sm text-rose-800">
          {loadError.code === 'unavailable' ? st('li.unavailable') : st('li.loadError', { error: loadError.message })}
        </p>
      )}
      {!loading && !loadError && leads.length === 0 && (
        <div className="rounded-3xl border border-dashed border-slate-200 bg-white p-10 text-center">
          <Inbox className="mx-auto mb-3 h-8 w-8 text-slate-300" aria-hidden="true" />
          <p className="text-sm text-slate-600">{st('li.empty')}</p>
        </div>
      )}

      {!loading && !loadError && leads.length > 0 && (
        <div className="grid gap-6 lg:grid-cols-5">
          <section aria-label={st('li.listLabel')} className="lg:col-span-2">
            {shown.length === 0 ? (
              <p className="rounded-2xl bg-white p-6 text-sm text-slate-600">{st('li.emptyFilter')}</p>
            ) : (
              <ul className="space-y-2">
                {shown.map((l) => {
                  const hours = late.get(l.id);
                  return (
                    <li key={l.id}>
                      <button type="button" onClick={() => setSelectedId(l.id)} aria-current={selectedId === l.id ? 'true' : undefined}
                        className={`w-full rounded-2xl border bg-white p-4 text-start hover:border-slate-300 ${selectedId === l.id ? 'border-slate-900 shadow-sm' : 'border-slate-100'}`}>
                        <span className="mb-1 flex flex-wrap items-center gap-2 text-xs">
                          <span className={`rounded-full px-2 py-0.5 font-bold ${STATE_TONE[l.state]}`}>{st(`li.state.${l.state}` as SupportKey)}</span>
                          <span className="font-bold text-slate-700">{st(`li.sender.${l.sender}` as SupportKey)}</span>
                          <span className="text-slate-500">· {st(`li.team.${l.team}` as SupportKey)}</span>
                          {hours !== undefined && (
                            <span className="flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 font-bold text-rose-800">
                              <AlertTriangle className="h-3 w-3" aria-hidden="true" /> {st('li.overdue', { hours: hours.toFixed(1) })}
                            </span>
                          )}
                        </span>
                        <span className="block truncate text-sm font-bold text-slate-900">{l.name || l.email || l.phone}</span>
                        <span className="block truncate text-sm text-slate-600">{l.message}</span>
                        <span className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                          <Clock className="h-3 w-3" aria-hidden="true" />
                          {l.firstResponseAt ? st('li.replied', { time: fmt(l.firstResponseAt) }) : st('li.due', { time: fmt(l.slaDueAt) })}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <div className="lg:col-span-3">
            {selected ? (
              <LeadDetail key={selected.id} lead={selected} user={user} isAdmin={isAdmin} hoursLate={late.get(selected.id)}
                people={people[selected.team] ?? []} names={names} fmt={fmt} onClose={() => setSelectedId(null)} onChanged={() => load(true)} />
            ) : (
              <p className="rounded-3xl border border-dashed border-slate-200 bg-white p-10 text-center text-sm text-slate-500">{st('li.selectHint')}</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

const LeadDetail: React.FC<{
  lead: Lead; user: User | null; isAdmin: boolean; hoursLate?: number; people: Person[]; names: Record<string, string>;
  fmt: (iso: string) => string; onClose: () => void; onChanged: () => Promise<void>;
}> = ({ lead, user, isAdmin, hoursLate, people, names, fmt, onClose, onChanged }) => {
  const { st } = useSupportI18n();
  const uid = useId();
  const [log, setLog] = useState<LeadContact[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [assignee, setAssignee] = useState('');
  const [kind, setKind] = useState<ContactKind>('outbound');
  const [channel, setChannel] = useState<LeadChannel>(lead.email ? 'email' : 'phone');
  const [template, setTemplate] = useState('');
  const [summary, setSummary] = useState('');
  const [lostReason, setLostReason] = useState('');

  const me = user?.id;
  const isOwner = Boolean(me && lead.ownerId === me);
  const mayAct = isAdmin || isOwner;
  const closed = lead.state === 'booked' || lead.state === 'lost';
  const mayClaim = lead.state === 'new' && Boolean(me) && (isAdmin || user?.supportTeam === lead.team);
  const templateKeys = templatesFor(lead.team);

  const loadLog = useCallback(async () => {
    try { setLog(await leadContacts(lead.id)); } catch { setLog([]); }
  }, [lead.id]);
  useEffect(() => { void loadLog(); }, [loadLog]);

  /** Runs one RPC, then reloads the list and the log. True when the database accepted it. */
  const run = async (action: () => Promise<unknown>, done: string): Promise<boolean> => {
    setBusy(true); setError(null); setNotice(null);
    try {
      await action();
      setNotice(done);
      await Promise.all([onChanged(), loadLog()]);
      return true;
    } catch (err) {
      setError(st('li.actionError', { error: err instanceof Error ? err.message : String(err) }));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const pickTemplate = (key: string) => {
    setTemplate(key);
    if (!key) return;
    const filled = fillTemplate(key, lead.locale, { name: lead.name ?? '', agent: (user?.name ?? '').split(' ')[0], ref: lead.id.slice(0, 8) });
    if (filled) setSummary(`${filled.subject}\n\n${filled.body}`.slice(0, 2000));
  };

  const owner = !lead.ownerId ? st('li.owner.none') : lead.ownerId === me ? st('li.owner.you') : names[lead.ownerId] ?? st('li.owner.other');
  const label = 'mb-1 block text-xs font-bold text-slate-600';
  const field = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900';
  const outboundBlocked = kind === 'outbound' && lead.state === 'new';

  return (
    <article aria-labelledby={`${uid}-h`} className="space-y-5 rounded-3xl border border-slate-100 bg-white p-6 shadow-sm">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h2 id={`${uid}-h`} className="text-lg font-bold text-slate-900">
            {st(`li.sender.${lead.sender}` as SupportKey)} · {st(`li.team.${lead.team}` as SupportKey)}
          </h2>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-xs">
            <span className={`rounded-full px-2 py-0.5 font-bold ${STATE_TONE[lead.state]}`}>{st(`li.state.${lead.state}` as SupportKey)}</span>
            <span className="text-slate-500">{st(`li.channel.${lead.channel}` as SupportKey)} · {fmt(lead.createdAt)}</span>
            {hoursLate !== undefined && (
              <span className="rounded-full bg-rose-100 px-2 py-0.5 font-bold text-rose-800">{st('li.overdue', { hours: hoursLate.toFixed(1) })}</span>
            )}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {lead.firstResponseAt ? st('li.replied', { time: fmt(lead.firstResponseAt) }) : st('li.due', { time: fmt(lead.slaDueAt) })}
          </p>
        </div>
        <button type="button" onClick={onClose} aria-label={st('li.close')} className="rounded-full p-2 text-slate-500 hover:bg-slate-100">
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </header>

      <dl className="grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt className={label}>{st('li.detail.contact')}</dt>
          <dd className="space-y-1">
            <span className="block font-bold text-slate-900">{lead.name || st('li.detail.noName')}</span>
            {lead.email && <a href={`mailto:${lead.email}`} dir="ltr" className="flex items-center gap-1 text-slate-700 underline"><Mail className="h-3.5 w-3.5" aria-hidden="true" />{lead.email}</a>}
            {lead.phone && <a href={`tel:${lead.phone.replace(/[^+0-9]/g, '')}`} dir="ltr" className="flex items-center gap-1 text-slate-700 underline"><Phone className="h-3.5 w-3.5" aria-hidden="true" />{lead.phone}</a>}
          </dd>
        </div>
        <div>
          <dt className={label}>{st('li.detail.owner')}</dt>
          <dd className="text-slate-900">{owner}</dd>
        </div>
        <div className="sm:col-span-2">
          <dt className={label}>{st('li.detail.message')}</dt>
          <dd className="whitespace-pre-wrap rounded-2xl bg-slate-50 p-3 text-slate-800">{lead.message}</dd>
        </div>
        {lead.state === 'lost' && lead.lostReason && (
          <div className="sm:col-span-2 text-slate-600">{st('li.detail.lostReason', { reason: lead.lostReason })}</div>
        )}
      </dl>

      {notice && <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{notice}</p>}
      {error && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</p>}

      {closed ? (
        <p className="text-sm text-slate-500">{st('li.closed')}</p>
      ) : (
        <>
          {(mayClaim || (isAdmin && (lead.state === 'new' || lead.state === 'assigned'))) && (
            <div className="flex flex-wrap items-end gap-3">
              {mayClaim && (
                <button type="button" disabled={busy} onClick={() => me && run(() => assignLead(lead.id, me), st('li.done.assigned'))}
                  className="min-h-[40px] rounded-xl bg-slate-900 px-4 py-2 text-sm font-bold text-white hover:bg-cedar disabled:opacity-60">
                  {st('li.claim')}
                </button>
              )}
              {isAdmin && (lead.state === 'new' || lead.state === 'assigned') && people.length > 0 && (
                <>
                  <div>
                    <label htmlFor={`${uid}-assignee`} className={label}>{st('li.assignTo')}</label>
                    <select id={`${uid}-assignee`} value={assignee} onChange={(e) => setAssignee(e.target.value)} className={field}>
                      <option value="">{st('li.assignPick')}</option>
                      {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </select>
                  </div>
                  <button type="button" disabled={busy || !assignee} onClick={() => run(() => assignLead(lead.id, assignee), st('li.done.assigned'))}
                    className="min-h-[40px] rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-60">
                    {st('li.assign')}
                  </button>
                </>
              )}
            </div>
          )}

          {mayAct ? (
            <>
              <form aria-labelledby={`${uid}-log`} className="space-y-3 rounded-2xl border border-slate-100 p-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!summary.trim() || outboundBlocked) return;
                  void run(() => logLeadContact(lead.id, kind, summary, kind === 'note' ? null : channel, template || null), st('li.done.logged'))
                    .then((ok) => { if (ok) { setSummary(''); setTemplate(''); } });
                }}>
                <h3 id={`${uid}-log`} className="text-sm font-bold text-slate-900">{st('li.log.title')}</h3>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label htmlFor={`${uid}-kind`} className={label}>{st('li.log.kind')}</label>
                    <select id={`${uid}-kind`} value={kind} onChange={(e) => setKind(e.target.value as ContactKind)} className={field}>
                      {(['outbound', 'inbound', 'note'] as const).map((k) => <option key={k} value={k}>{st(`li.kind.${k}` as SupportKey)}</option>)}
                    </select>
                  </div>
                  {kind !== 'note' && (
                    <div>
                      <label htmlFor={`${uid}-channel`} className={label}>{st('li.log.channel')}</label>
                      <select id={`${uid}-channel`} value={channel} onChange={(e) => setChannel(e.target.value as LeadChannel)} className={field}>
                        {STAFF_CHANNELS.map((c) => <option key={c} value={c}>{st(`li.channel.${c}` as SupportKey)}</option>)}
                      </select>
                    </div>
                  )}
                  {templateKeys.length > 0 && (
                    <div>
                      <label htmlFor={`${uid}-tpl`} className={label}>{st('li.log.template')}</label>
                      <select id={`${uid}-tpl`} value={template} onChange={(e) => pickTemplate(e.target.value)} className={field}>
                        <option value="">{st('li.log.noTemplate')}</option>
                        {templateKeys.map((k) => <option key={k} value={k}>{k}</option>)}
                      </select>
                    </div>
                  )}
                </div>
                <div>
                  <label htmlFor={`${uid}-summary`} className={label}>{st('li.log.summary')}</label>
                  <textarea id={`${uid}-summary`} value={summary} onChange={(e) => setSummary(e.target.value)} rows={5} maxLength={2000} className={field} />
                </div>
                <p className="text-xs text-slate-500">{outboundBlocked ? st('li.assignFirst') : st('li.log.hint')}</p>
                <button type="submit" disabled={busy || !summary.trim() || outboundBlocked}
                  className="min-h-[40px] rounded-xl bg-slate-900 px-4 py-2 text-sm font-bold text-white hover:bg-cedar disabled:opacity-60">
                  {st('li.log.submit')}
                </button>
              </form>

              {nextMoves(lead.state).length > 0 && (
                <div className="space-y-3 rounded-2xl border border-slate-100 p-4">
                  <h3 className="text-sm font-bold text-slate-900">{st('li.move.title')}</h3>
                  {nextMoves(lead.state).includes('lost') && (
                    <div>
                      <label htmlFor={`${uid}-lost`} className={label}>{st('li.move.reason')}</label>
                      <input id={`${uid}-lost`} type="text" value={lostReason} onChange={(e) => setLostReason(e.target.value)} maxLength={300} className={field} />
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2">
                    {nextMoves(lead.state).map((s) => (
                      <button key={s} type="button" disabled={busy}
                        onClick={() => {
                          if (s === 'lost' && !lostReason.trim()) { setError(st('li.move.reasonNeeded')); return; }
                          void run(() => moveLead(lead.id, s, lostReason), st('li.done.moved', { state: st(`li.state.${s}` as SupportKey) }));
                        }}
                        className={`min-h-[40px] rounded-xl px-4 py-2 text-sm font-bold disabled:opacity-60 ${s === 'lost' ? 'border border-slate-200 text-slate-700 hover:bg-slate-50' : 'bg-cedar text-white hover:bg-slate-900'}`}>
                        {st(`li.move.${s}` as SupportKey)}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <p className="text-sm text-slate-500">{st('li.ownerOnly')}</p>
          )}
        </>
      )}

      <section aria-labelledby={`${uid}-hist`}>
        <h3 id={`${uid}-hist`} className="mb-2 text-sm font-bold text-slate-900">{st('li.history')}</h3>
        {log && log.length === 0 && <p className="text-sm text-slate-500">{st('li.history.empty')}</p>}
        {log && log.length > 0 && (
          <ol className="space-y-2">
            {log.map((c) => (
              <li key={c.id} className="rounded-2xl bg-slate-50 p-3 text-sm">
                <p className="mb-1 text-xs font-bold text-slate-600">
                  {st(`li.kind.${c.kind}` as SupportKey)}{c.channel ? ` · ${st(`li.channel.${c.channel}` as SupportKey)}` : ''} · {fmt(c.createdAt)}
                  {c.templateKey ? ` · ${c.templateKey}` : ''}
                </p>
                <p className="whitespace-pre-wrap text-slate-800">{c.summary}</p>
              </li>
            ))}
          </ol>
        )}
      </section>
    </article>
  );
};
