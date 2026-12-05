// MSJ-219: policy groups (own caps and categories per group), who is in which group, and blocked places.
// The database enforces every rule (RLS, set_policy_group, policy check and booking triggers); this screen
// shows the rules and explains them in place.
import React, { useEffect, useState } from 'react';
import { policyApi, parseCategories, isPolicyManager, type PolicyGroup, type BlockedProperty, type Member } from '../../services/businessService';
import { useBizI18n } from '../../services/i18nBusiness';
import { reportError } from '../../services/telemetry';
import { Section, Field, StatusLine, ConfirmRemove, ReadOnlyNote, errText, type Status } from './ui';
import type { User } from '../../types';

export const PolicyGroupsPanel: React.FC<{ user: User }> = ({ user }) => {
  const { t, money } = useBizI18n();
  const canEdit = isPolicyManager(user.roles ?? [user.role]);
  const [groups, setGroups] = useState<PolicyGroup[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [blocked, setBlocked] = useState<BlockedProperty[]>([]);
  const [status, setStatus] = useState<Status>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  const [name, setName] = useState('');
  const [hotel, setHotel] = useState('');
  const [flight, setFlight] = useState('');
  const [cats, setCats] = useState('');
  const [blockName, setBlockName] = useState('');
  const [blockReason, setBlockReason] = useState('');

  useEffect(() => {
    let live = true;
    Promise.all([policyApi.listGroups(), canEdit ? policyApi.listMembers() : Promise.resolve([]), policyApi.listBlocked()])
      .then(([g, m, b]) => { if (live) { setGroups(g); setMembers(m); setBlocked(b); } })
      .catch((e) => { reportError(e, 'policy groups'); if (live) setStatus({ kind: 'error', text: t('common.error', { msg: errText(e) }) }); })
      .finally(() => live && setLoading(false));
    return () => { live = false; };
  }, [canEdit]);

  const run = async (fn: () => Promise<string>) => {
    setBusy(true);
    try { setStatus({ kind: 'ok', text: await fn() }); }
    catch (e) { reportError(e, 'policy groups'); setStatus({ kind: 'error', text: t('common.error', { msg: errText(e) }) }); }
    finally { setBusy(false); }
  };

  const hotelN = Number(hotel), flightN = Number(flight);
  const capsValid = hotel !== '' && flight !== '' && hotelN >= 0 && flightN >= 0;
  const canCreate = canEdit && name.trim().length > 0 && capsValid && !busy;

  const createGroup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canCreate || !user.companyId) return;
    void run(async () => {
      const g = await policyApi.createGroup(user.companyId!, {
        name: name.trim(), maxHotelPricePerNight: hotelN, maxFlightPrice: flightN, allowedCategories: parseCategories(cats),
      });
      setGroups((gs) => [...gs, g].sort((a, b) => a.name.localeCompare(b.name)));
      setName(''); setHotel(''); setFlight(''); setCats('');
      return t('policy.group.created', { name: g.name });
    });
  };

  const deleteGroup = (g: PolicyGroup) => void run(async () => {
    await policyApi.deleteGroup(g.id);
    setGroups((gs) => gs.filter((x) => x.id !== g.id));
    setMembers((ms) => ms.map((m) => (m.policyGroupId === g.id ? { ...m, policyGroupId: null } : m)));
    return t('policy.group.deleted', { name: g.name });
  });

  const assign = (m: Member, groupId: string) => void run(async () => {
    const next = groupId || null;
    await policyApi.assignGroup(m.id, next);
    setMembers((ms) => ms.map((x) => (x.id === m.id ? { ...x, policyGroupId: next } : x)));
    return t('policy.member.saved', { name: m.name, group: groups.find((g) => g.id === next)?.name ?? t('policy.member.default') });
  });

  const addBlocked = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit || blockName.trim().length < 2 || !user.companyId) return;
    void run(async () => {
      const b = await policyApi.addBlocked(user.companyId!, blockName, blockReason);
      setBlocked((bs) => [...bs, b].sort((a, c) => a.name.localeCompare(c.name)));
      setBlockName(''); setBlockReason('');
      return t('policy.blocked.added', { name: b.name });
    });
  };
  const removeBlocked = (b: BlockedProperty) => void run(async () => {
    await policyApi.removeBlocked(b.id);
    setBlocked((bs) => bs.filter((x) => x.id !== b.id));
    return t('policy.blocked.removed', { name: b.name });
  });

  if (loading) return <p className="text-slate-600" role="status">{t('common.loading')}</p>;

  return (
    <div className="space-y-6">
      {!canEdit && <ReadOnlyNote text={t('common.notAllowed')} />}
      <StatusLine status={status} />

      <Section id="policy-groups" title={t('policy.groups')} help={t('policy.groups.help')}>
        {groups.length === 0 ? <p className="text-sm text-slate-500">{t('common.none')}</p> : (
          <ul className="divide-y divide-slate-100">
            {groups.map((g) => (
              <li key={g.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="font-bold text-slate-900">{g.name}</p>
                  <p className="text-sm text-slate-600">
                    {t('policy.hotelShort')} {money(g.maxHotelPricePerNight)} · {t('policy.flightShort')} {money(g.maxFlightPrice)} · {' '}
                    {g.allowedCategories.length ? g.allowedCategories.join(', ') : t('policy.categories.any')}
                  </p>
                </div>
                {canEdit && (
                  <ConfirmRemove question={t('policy.group.deleteConfirm', { name: g.name })} confirmLabel={t('common.remove')}
                    onConfirm={() => deleteGroup(g)} disabled={busy} />
                )}
              </li>
            ))}
          </ul>
        )}
        {canEdit && (
          <form onSubmit={createGroup} className="grid gap-3 rounded-2xl bg-ivoire p-4 sm:grid-cols-2" aria-label={t('policy.group.new')}>
            <Field label={t('common.name')} placeholder={t('policy.group.name.ph')} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required />
            <Field label={t('policy.categories')} hint={t('policy.categories.help')} value={cats} onChange={(e) => setCats(e.target.value)} />
            <Field label={t('policy.hotelCap')} type="number" inputMode="decimal" min={0} step="0.01" value={hotel}
              onChange={(e) => setHotel(e.target.value)} aria-invalid={hotel !== '' && hotelN < 0} required />
            <Field label={t('policy.flightCap')} type="number" inputMode="decimal" min={0} step="0.01" value={flight}
              onChange={(e) => setFlight(e.target.value)} aria-invalid={flight !== '' && flightN < 0} required />
            {(hotel !== '' || flight !== '') && !capsValid && <p className="text-sm text-red-700 sm:col-span-2">{t('policy.capsInvalid')}</p>}
            <div className="sm:col-span-2">
              <button type="submit" className="btn-primary" disabled={!canCreate}>{busy ? t('common.saving') : t('policy.group.new')}</button>
            </div>
          </form>
        )}
      </Section>

      {canEdit && members.length > 0 && (
        <Section id="policy-members" title={t('policy.members')}>
          <ul className="divide-y divide-slate-100">
            {members.map((m) => (
              <li key={m.id} className="grid grid-cols-1 items-center gap-2 py-3 sm:grid-cols-[minmax(0,16rem)_minmax(0,18rem)]">
                {/* The person's name is the select's label, right next to it (mapping). */}
                <label htmlFor={`pg-${m.id}`} className="font-semibold text-slate-900">{m.name}</label>
                <select id={`pg-${m.id}`} value={m.policyGroupId ?? ''} disabled={busy} onChange={(e) => assign(m, e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-deep">
                  <option value="">{t('policy.member.default')}</option>
                  {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
                </select>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section id="policy-blocked" title={t('policy.blocked')} help={t('policy.blocked.help')}>
        {blocked.length === 0 ? <p className="text-sm text-slate-500">{t('policy.blocked.empty')}</p> : (
          <ul className="divide-y divide-slate-100">
            {blocked.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="font-bold text-slate-900">{b.name}</p>
                  {b.reason && <p className="text-sm text-slate-600">{b.reason}</p>}
                </div>
                {canEdit && <ConfirmRemove question={t('policy.blocked.removeConfirm', { name: b.name })} confirmLabel={t('policy.blocked.unblock')} label={t('policy.blocked.unblock')}
                  onConfirm={() => removeBlocked(b)} disabled={busy} />}
              </li>
            ))}
          </ul>
        )}
        {canEdit && (
          <form onSubmit={addBlocked} className="grid gap-3 rounded-2xl bg-ivoire p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <Field label={t('common.name')} placeholder={t('policy.blocked.name.ph')} value={blockName} onChange={(e) => setBlockName(e.target.value)} minLength={2} maxLength={200} required />
            <Field label={t('policy.blocked.reason.ph')} value={blockReason} onChange={(e) => setBlockReason(e.target.value)} maxLength={300} />
            <button type="submit" className="btn-primary" disabled={busy || blockName.trim().length < 2}>{t('common.add')}</button>
          </form>
        )}
      </Section>
    </div>
  );
};
