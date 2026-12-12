import React, { useCallback, useEffect, useId, useMemo, useState } from 'react';
import { Trash2, UserPlus } from 'lucide-react';
import type { User } from '../types';
import { dataService } from '../services/dataService';
import { listAgents, addAgent, removeAgent, LeadError, type SupportAgent, type AgentTeam } from '../services/leads';
import { useSupportI18n, type SupportKey } from '../services/i18nSupport';

const TEAMS: AgentTeam[] = ['commercial', 'guide'];

/**
 * MSJ-332: Admin → support agents. Writes public.support_agents directly, as migration 033 intends
 * (policy support_agents_write: admins only). Agents are support assignments, not app roles.
 */
export const AdminSupportAgents: React.FC = () => {
  const { st, lang } = useSupportI18n();
  const uid = useId();
  const [agents, setAgents] = useState<SupportAgent[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<LeadError | null>(null);
  const [userId, setUserId] = useState('');
  const [team, setTeam] = useState<AgentTeam>('guide');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const day = useMemo(() => new Intl.DateTimeFormat(lang === 'ar' ? 'ar-MA' : lang, { dateStyle: 'medium' }), [lang]);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      const [a, u] = await Promise.all([listAgents(), dataService.listUsers()]);
      setAgents(a);
      setUsers(u);
    } catch (err) {
      setLoadError(err instanceof LeadError ? err : new LeadError('failed', err instanceof Error ? err.message : String(err)));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const nameOf = (id: string) => {
    const u = users.find((x) => x.id === id);
    return u ? `${u.name}${u.email ? ` (${u.email})` : ''}` : st('ag.unknownUser');
  };

  const act = async (action: () => Promise<void>, done: string) => {
    setBusy(true); setError(null); setNotice(null);
    try {
      await action();
      setNotice(done);
      await load();
    } catch (err) {
      setError(st('li.actionError', { error: err instanceof Error ? err.message : String(err) }));
    } finally {
      setBusy(false);
    }
  };

  const field = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900';
  const label = 'mb-1 block text-xs font-bold text-slate-600';

  return (
    <section aria-labelledby={`${uid}-h`} className="space-y-6 rounded-[32px] border border-slate-100 bg-white p-6 shadow-sm md:p-8">
      <div>
        <h3 id={`${uid}-h`} className="text-xl font-bold text-slate-900">{st('ag.title')}</h3>
        <p className="mt-1 max-w-3xl text-sm text-slate-600">{st('ag.intro')}</p>
      </div>

      {loading && <p role="status" className="text-sm text-slate-500">{st('ag.loading')}</p>}
      {!loading && loadError && (
        <p role="alert" className="rounded-2xl bg-rose-50 p-4 text-sm text-rose-800">
          {loadError.code === 'unavailable' ? st('li.unavailable') : st('ag.loadError', { error: loadError.message })}
        </p>
      )}

      {!loading && !loadError && (
        <>
          <form className="flex flex-col gap-3 md:flex-row md:items-end"
            onSubmit={(e) => { e.preventDefault(); if (userId) void act(() => addAgent(userId, team), st('ag.added')).then(() => setUserId('')); }}>
            <div className="md:w-80">
              <label htmlFor={`${uid}-user`} className={label}>{st('ag.user')}</label>
              <select id={`${uid}-user`} value={userId} onChange={(e) => setUserId(e.target.value)} className={field}>
                <option value="">{st('ag.pick')}</option>
                {users.map((u) => <option key={u.id} value={u.id}>{u.name}{u.email ? ` (${u.email})` : ''}</option>)}
              </select>
            </div>
            <div className="md:w-48">
              <label htmlFor={`${uid}-team`} className={label}>{st('ag.team')}</label>
              <select id={`${uid}-team`} value={team} onChange={(e) => setTeam(e.target.value as AgentTeam)} className={field}>
                {TEAMS.map((t) => <option key={t} value={t}>{st(`li.team.${t}` as SupportKey)}</option>)}
              </select>
            </div>
            <button type="submit" disabled={busy || !userId}
              className="flex min-h-[40px] items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-bold text-white hover:bg-cedar disabled:opacity-60">
              <UserPlus className="h-4 w-4" aria-hidden="true" /> {st('ag.add')}
            </button>
          </form>

          {notice && <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{notice}</p>}
          {error && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</p>}

          {agents.length === 0 ? (
            <p className="text-sm text-slate-500">{st('ag.empty')}</p>
          ) : (
            <ul aria-label={st('ag.listLabel')} className="divide-y divide-slate-100">
              {agents.map((a) => (
                <li key={a.userId} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <p className="text-sm font-bold text-slate-900">{nameOf(a.userId)}</p>
                    <p className="text-xs text-slate-500">
                      {st(`li.team.${a.team}` as SupportKey)} · {st('ag.since', { date: day.format(new Date(a.addedAt)) })}
                      {!a.active && ` · ${st('ag.inactive')}`}
                    </p>
                  </div>
                  <button type="button" disabled={busy} onClick={() => void act(() => removeAgent(a.userId), st('ag.removed'))}
                    aria-label={st('ag.remove', { name: nameOf(a.userId) })}
                    className="flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-60">
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> {st('ag.removeShort')}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
};
