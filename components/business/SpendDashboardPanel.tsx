// MSJ-222: spend dashboard (figures from public.spend_dashboard, RLS by company), cost centres with ERP codes,
// and scheduled CSV reports. Every bar carries its label and value as text, and a table shows the same figures.
import React, { useEffect, useState } from 'react';
import { spendApi, withErpCodes, type SpendDashboard, type CostCentre, type ReportSchedule, type Breakdown } from '../../services/businessService';
import { dataService } from '../../services/dataService';
import { buildCsv, EXPORT_COLUMNS } from '../../services/expenseExport';
import { useBizI18n, type BizKey } from '../../services/i18nBusiness';
import { reportError } from '../../services/telemetry';
import { Section, Field, SelectField, StatusLine, ConfirmRemove, errText, type Status } from './ui';
import type { User } from '../../types';

const CODE_RE = /^[A-Za-z0-9][A-Za-z0-9._/-]{0,39}$/;
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const monthStart = () => { const d = new Date(); return new Date(Date.UTC(d.getFullYear(), d.getMonth() - 5, 1)).toISOString().slice(0, 10); };
const today = () => new Date().toISOString().slice(0, 10);

const Bars: React.FC<{ title: string; rows: Breakdown[]; money: (n: number) => string; empty: string }> = ({ title, rows, money, empty }) => {
  const max = Math.max(1, ...rows.map((r) => r.total));
  return (
    <div>
      <h5 className="mb-3 font-bold text-slate-900">{title}</h5>
      {rows.length === 0 ? <p className="text-sm text-slate-500">{empty}</p> : (
        <ul className="space-y-2">
          {rows.map((r) => (
            <li key={r.key} className="grid grid-cols-[minmax(6rem,10rem)_1fr_auto] items-center gap-3 text-sm">
              <span className="truncate text-slate-700" title={r.key}>{r.key}</span>
              <span aria-hidden="true" className="h-3 rounded-full bg-slate-100">
                <span className="block h-3 rounded-full bg-gold" style={{ width: `${Math.max(2, (r.total / max) * 100)}%` }} />
              </span>
              <span className="font-semibold tabular-nums text-slate-900">{money(r.total)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export const SpendDashboardPanel: React.FC<{ user: User }> = ({ user }) => {
  const { t, money, lang } = useBizI18n();
  const mad = (n: number) => money(n, 'MAD');
  const [from, setFrom] = useState(monthStart());
  const [to, setTo] = useState(today());
  const [dash, setDash] = useState<SpendDashboard | null>(null);
  const [centres, setCentres] = useState<CostCentre[]>([]);
  const [schedules, setSchedules] = useState<ReportSchedule[]>([]);
  const [status, setStatus] = useState<Status>(null);
  const [busy, setBusy] = useState(false);
  const [cc, setCc] = useState<{ code: string; name: string; kind: CostCentre['kind'] }>({ code: '', name: '', kind: 'cost_centre' });
  const [rep, setRep] = useState<{ frequency: ReportSchedule['frequency']; email: string }>({ frequency: 'weekly', email: '' });

  const load = async (f = from, tt = to) => {
    try { setDash(await spendApi.dashboard(f, tt)); }
    catch (e) { reportError(e, 'spend dashboard'); setStatus({ kind: 'error', text: t('common.error', { msg: errText(e) }) }); }
  };
  useEffect(() => {
    void load();
    spendApi.listCostCentres().then(setCentres).catch((e) => reportError(e, 'cost centres'));
    spendApi.listSchedules().then(setSchedules).catch((e) => reportError(e, 'report schedules'));
  }, []);

  const run = async (fn: () => Promise<string>) => {
    setBusy(true);
    try { setStatus({ kind: 'ok', text: await fn() }); }
    catch (e) { reportError(e, 'spend dashboard'); setStatus({ kind: 'error', text: t('common.error', { msg: errText(e) }) }); }
    finally { setBusy(false); }
  };

  const codeOk = CODE_RE.test(cc.code.trim());
  const addCentre = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user.companyId || !codeOk || !cc.name.trim()) return;
    void run(async () => {
      const c = await spendApi.addCostCentre(user.companyId!, cc);
      setCentres((xs) => [...xs, c].sort((a, b) => a.code.localeCompare(b.code)));
      setCc({ code: '', name: '', kind: cc.kind });
      return t('cc.added', { code: c.code });
    });
  };
  const toggleCentre = (c: CostCentre) => void run(async () => {
    await spendApi.setCostCentreActive(c.id, !c.active);
    setCentres((xs) => xs.map((x) => (x.id === c.id ? { ...x, active: !c.active } : x)));
    return t('cc.saved', { code: c.code });
  });

  const emailOk = EMAIL_RE.test(rep.email.trim());
  const addSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user.companyId || !emailOk) return;
    void run(async () => {
      const s = await spendApi.addSchedule(user.companyId!, rep.frequency, rep.email);
      setSchedules((xs) => [...xs, s]);
      setRep({ ...rep, email: '' });
      return t('rep.added', { email: s.recipientEmail });
    });
  };
  const removeSchedule = (s: ReportSchedule) => void run(async () => {
    await spendApi.removeSchedule(s.id);
    setSchedules((xs) => xs.filter((x) => x.id !== s.id));
    return t('rep.removed', { email: s.recipientEmail });
  });

  const downloadNow = () => void run(async () => {
    const rows = withErpCodes((await dataService.getExpenses()).filter((x) => x.date >= from && x.date <= to), centres);
    const csv = buildCsv(rows, EXPORT_COLUMNS.map((c) => c.id));
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url; a.download = `spend-${from}-${to}.csv`; a.click();
    URL.revokeObjectURL(url);
    return t('rep.downloaded', { n: rows.length });
  });

  const fmtDate = (iso: string) => new Date(iso).toLocaleDateString(lang === 'ar' ? 'ar-MA' : lang === 'fr' ? 'fr-FR' : 'en-GB');
  const charts: { key: BizKey; rows: Breakdown[] }[] = dash ? [
    { key: 'sp.byCategory', rows: dash.byCategory }, { key: 'sp.byCostCentre', rows: dash.byCostCentre },
    { key: 'sp.topSpenders', rows: dash.topSpenders }, { key: 'sp.byMonth', rows: dash.byMonth },
  ] : [];
  const others = dash ? Object.entries(dash.otherCurrencies) : [];

  return (
    <div className="space-y-6">
      <StatusLine status={status} />
      <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); void load(from, to); }} aria-label={t('sp.period')}>
        <Field label={t('common.from')} type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
        <Field label={t('common.to')} type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
        <button type="submit" className="btn-secondary">{t('sp.apply')}</button>
        <button type="button" className="btn-secondary" onClick={downloadNow} disabled={busy}>{t('rep.download')}</button>
      </form>

      {dash && (
        <>
          <dl className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-3xl border border-slate-200 bg-white p-5"><dt className="text-sm text-slate-600">{t('sp.total')}</dt><dd className="mt-1 text-2xl font-bold tabular-nums text-slate-900">{mad(dash.total)}</dd></div>
            <div className="rounded-3xl border border-slate-200 bg-white p-5"><dt className="text-sm text-slate-600">{t('sp.claims')}</dt><dd className="mt-1 text-2xl font-bold tabular-nums text-slate-900">{dash.claims}</dd></div>
            <div className="rounded-3xl border border-slate-200 bg-white p-5"><dt className="text-sm text-slate-600">{t('sp.compliance')}</dt>
              <dd className="mt-1 text-2xl font-bold tabular-nums text-slate-900">{dash.complianceRate == null ? t('sp.compliance.none') : `${dash.complianceRate}%`}</dd></div>
          </dl>
          {others.length > 0 && <p className="text-sm text-slate-700">{t('sp.other', { list: others.map(([c, n]) => `${n} × ${c}`).join(', ') })}</p>}
          <p className="text-xs text-slate-500">{t('sp.rejectedNote')}</p>
          <div className="grid gap-6 rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 lg:grid-cols-2">
            {charts.map((c) => <Bars key={c.key} title={t(c.key)} rows={c.rows} money={mad} empty={t('sp.empty')} />)}
          </div>
          <details className="rounded-2xl border border-slate-200 bg-white p-4">
            <summary className="min-h-[44px] cursor-pointer content-center font-semibold text-link">{t('sp.asTable')}</summary>
            {charts.map((c) => (
              <table key={c.key} className="mt-4 w-full text-sm">
                <caption className="text-start font-bold text-slate-900">{t(c.key)}</caption>
                <thead><tr><th scope="col" className="py-1 text-start">{t('sp.col.item')}</th><th scope="col" className="py-1 text-end">{t('sp.col.total')}</th></tr></thead>
                <tbody>{c.rows.map((r) => <tr key={r.key} className="border-t border-slate-100"><td className="py-1">{r.key}</td><td className="py-1 text-end tabular-nums">{mad(r.total)}</td></tr>)}</tbody>
              </table>
            ))}
          </details>
        </>
      )}

      <Section id="cc" title={t('cc.title')} help={t('cc.help')}>
        {centres.length === 0 ? <p className="text-sm text-slate-500">{t('common.none')}</p> : (
          <ul className="divide-y divide-slate-100">
            {centres.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className={`font-bold ${c.active ? 'text-slate-900' : 'text-slate-500 line-through'}`}><span className="font-mono">{c.code}</span> · {c.name}</p>
                  <p className="text-sm text-slate-600">{t(`cc.kind.${c.kind}` as BizKey)}{c.active ? '' : ` · ${t('cc.archived')}`}</p>
                </div>
                <button type="button" className="btn-secondary !min-h-[44px] !px-4 !text-sm" disabled={busy} onClick={() => toggleCentre(c)}>
                  {c.active ? t('cc.archive') : t('cc.restore')}
                </button>
              </li>
            ))}
          </ul>
        )}
        <form onSubmit={addCentre} className="grid gap-3 rounded-2xl bg-ivoire p-4 sm:grid-cols-[1fr_2fr_1fr_auto] sm:items-end">
          <Field label={t('cc.code')} hint={t('cc.codeHint')} value={cc.code} maxLength={40} onChange={(e) => setCc({ ...cc, code: e.target.value })}
            aria-invalid={cc.code !== '' && !codeOk} required />
          <Field label={t('common.name')} value={cc.name} maxLength={120} onChange={(e) => setCc({ ...cc, name: e.target.value })} required />
          <SelectField label={t('cc.kind')} value={cc.kind} onChange={(e) => setCc({ ...cc, kind: e.target.value as CostCentre['kind'] })}>
            <option value="cost_centre">{t('cc.kind.cost_centre')}</option>
            <option value="project">{t('cc.kind.project')}</option>
          </SelectField>
          <button type="submit" className="btn-primary" disabled={busy || !codeOk || !cc.name.trim()}>{t('cc.add')}</button>
          {cc.code !== '' && !codeOk && <p className="text-sm text-red-700 sm:col-span-4">{t('cc.codeInvalid')}</p>}
        </form>
      </Section>

      <Section id="rep" title={t('rep.title')} help={t('rep.help')}>
        {schedules.length === 0 ? <p className="text-sm text-slate-500">{t('common.none')}</p> : (
          <ul className="divide-y divide-slate-100">
            {schedules.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="font-bold text-slate-900">{s.recipientEmail} · {t(s.frequency === 'weekly' ? 'rep.weekly' : 'rep.monthly')}</p>
                  <p className="text-sm text-slate-600">{s.lastSentAt ? t('rep.lastSent', { date: fmtDate(s.lastSentAt) }) : t('rep.notSent')}</p>
                </div>
                <ConfirmRemove question={t('rep.removeConfirm', { email: s.recipientEmail })} confirmLabel={t('rep.stop')} label={t('rep.stop')}
                  onConfirm={() => removeSchedule(s)} disabled={busy} />
              </li>
            ))}
          </ul>
        )}
        <form onSubmit={addSchedule} className="grid gap-3 rounded-2xl bg-ivoire p-4 sm:grid-cols-[1fr_2fr_auto] sm:items-end">
          <SelectField label={t('rep.frequency')} value={rep.frequency} onChange={(e) => setRep({ ...rep, frequency: e.target.value as ReportSchedule['frequency'] })}>
            <option value="weekly">{t('rep.weekly')}</option>
            <option value="monthly">{t('rep.monthly')}</option>
          </SelectField>
          <Field label={t('rep.email')} type="email" autoComplete="email" value={rep.email} maxLength={200} onChange={(e) => setRep({ ...rep, email: e.target.value })}
            aria-invalid={rep.email !== '' && !emailOk} required />
          <button type="submit" className="btn-primary" disabled={busy || !emailOk}>{t('rep.add')}</button>
          {rep.email !== '' && !emailOk && <p className="text-sm text-red-700 sm:col-span-3">{t('rep.emailInvalid')}</p>}
        </form>
      </Section>
    </div>
  );
};
