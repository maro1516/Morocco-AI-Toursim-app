// MSJ-220: card charges, their match to claims, and the "pause until receipts are in" rule.
// Finance enters or imports charges and sets the rule; cardholders see their own charges and why a card is paused.
// Matching and pausing happen in the database (migration 041); this screen reports the result of each action.
import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { cardApi, isFinance, type CompanyCard, type CardTxnRow } from '../../services/businessService';
import { parseCardCsv, overdueTransactions } from '../../services/cardMatching';
import { useBizI18n, type BizKey } from '../../services/i18nBusiness';
import { reportError } from '../../services/telemetry';
import { Section, Field, SelectField, StatusLine, ReadOnlyNote, errText, type Status } from './ui';
import type { User } from '../../types';

const RULE_DAYS = [3, 7, 14, 30];
const today = () => new Date().toISOString().slice(0, 10);

export const CardSpendPanel: React.FC<{ user: User }> = ({ user }) => {
  const { t, money } = useBizI18n();
  const finance = isFinance(user.roles ?? [user.role]);
  const [cards, setCards] = useState<CompanyCard[]>([]);
  const [txns, setTxns] = useState<CardTxnRow[]>([]);
  const [days, setDays] = useState<number | null>(null);
  const [ruleDraft, setRuleDraft] = useState('');
  const [status, setStatus] = useState<Status>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ cardId: '', date: today(), amount: '', currency: 'MAD', merchant: '' });

  useEffect(() => {
    let live = true;
    Promise.all([cardApi.listCards(), cardApi.listTransactions(), user.companyId ? cardApi.getBlockDays(user.companyId) : Promise.resolve(null)])
      .then(([c, tx, d]) => {
        if (!live) return;
        setCards(c); setTxns(tx); setDays(d); setRuleDraft(d == null ? '' : String(d));
        setForm((f) => ({ ...f, cardId: c[0]?.id ?? '' }));
      })
      .catch((e) => { reportError(e, 'card spend'); if (live) setStatus({ kind: 'error', text: t('common.error', { msg: errText(e) }) }); })
      .finally(() => live && setLoading(false));
    return () => { live = false; };
  }, [user.companyId]);

  const ruleText = (d: number | null) => (d == null ? t('cards.rule.never') : t('cards.rule.days', { n: d }));
  const cardById = useMemo(() => new Map<string, CompanyCard>(cards.map((c) => [c.id, c])), [cards]);
  const overdueIds = useMemo(() => new Set(overdueTransactions(
    txns.map((x) => ({ ...x })), txns.filter((x) => x.expenseId).map((x) => ({ id: x.expenseId!, amount: x.amount, currency: x.currency, merchant: x.merchant, date: x.date, hasReceipt: x.hasReceipt })),
    days).map((x) => x.id)), [txns, days]);
  const waiting = txns.filter((x) => !x.expenseId || !x.hasReceipt);
  const paused = cards.filter((c) => c.receiptBlocked && (finance || c.holderId === user.id));

  const stateOf = (x: CardTxnRow): { key: BizKey; tone: string } => {
    if (x.expenseId && x.hasReceipt) return { key: 'cards.state.matched', tone: 'bg-emerald-50 text-emerald-800' };
    if (overdueIds.has(x.id)) return { key: 'cards.state.overdue', tone: 'bg-red-50 text-red-800' };
    return x.expenseId ? { key: 'cards.state.noReceipt', tone: 'bg-amber-50 text-amber-900' } : { key: 'cards.state.noClaim', tone: 'bg-slate-100 text-slate-700' };
  };

  const reloadCards = async () => setCards(await cardApi.listCards());

  const saveRule = async () => {
    if (!user.companyId) return;
    const next = ruleDraft === '' ? null : Number(ruleDraft);
    setBusy(true);
    try {
      await cardApi.setBlockDays(user.companyId, next);
      setDays(next);
      await reloadCards();
      setStatus({ kind: 'ok', text: t('cards.rule.saved', { rule: ruleText(next) }) });
    } catch (e) { reportError(e, 'card rule'); setStatus({ kind: 'error', text: t('common.error', { msg: errText(e) }) }); }
    finally { setBusy(false); }
  };

  const amountN = Number(form.amount);
  const formValid = !!form.cardId && amountN > 0 && /^[A-Z]{3}$/.test(form.currency) && form.merchant.trim().length > 0 && !!form.date;

  const addCharge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formValid) return;
    setBusy(true);
    try {
      const saved = await cardApi.addTransaction({ cardId: form.cardId, amount: amountN, currency: form.currency, merchant: form.merchant, date: form.date });
      setTxns((xs) => [saved, ...xs]);
      setForm((f) => ({ ...f, amount: '', merchant: '' }));
      await reloadCards();
      setStatus({ kind: 'ok', text: saved.expenseId ? t('cards.added.matched') : t('cards.added.waiting') });
    } catch (err) { reportError(err, 'card charge'); setStatus({ kind: 'error', text: t('common.error', { msg: errText(err) }) }); }
    finally { setBusy(false); }
  };

  const importCsv = async (file: File) => {
    const parsed = parseCardCsv(await file.text());
    if (parsed.refused) { setStatus({ kind: 'error', text: t('cards.import.refused') }); return; }
    const byLast4 = new Map<string, string>(cards.map((c) => [c.lastFour, c.id]));
    const problems = parsed.problems.map((p) => ({ line: p.line, reason: t(`cards.reason.${p.reason}` as BizKey) }));
    setBusy(true);
    let ok = 0;
    const added: CardTxnRow[] = [];
    for (const [i, r] of parsed.rows.entries()) {
      const cardId = byLast4.get(r.lastFour);
      if (!cardId) { problems.push({ line: i + 2, reason: t('cards.import.unknownCard') }); continue; }
      try { added.push(await cardApi.addTransaction({ cardId, amount: r.amount, currency: r.currency, merchant: r.merchant, date: r.date })); ok++; }
      catch (e) { problems.push({ line: i + 2, reason: errText(e) }); }
    }
    setTxns((xs) => [...added, ...xs]);
    await reloadCards().catch(() => undefined);
    setBusy(false);
    const total = parsed.rows.length + parsed.problems.length;
    const first = problems.sort((a, b) => a.line - b.line)[0];
    setStatus({
      kind: problems.length ? 'info' : 'ok',
      text: [t('cards.import.done', { ok, total }), first ? t('cards.import.problems', { n: problems.length, line: first.line, reason: first.reason }) : ''].filter(Boolean).join(' '),
    });
  };

  const TxnList: React.FC<{ rows: CardTxnRow[]; empty: string }> = ({ rows, empty }) => rows.length === 0
    ? <p className="text-sm text-slate-500">{empty}</p>
    : (
      <ul className="divide-y divide-slate-100">
        {rows.map((x) => {
          const st = stateOf(x);
          const card = cardById.get(x.cardId);
          return (
            <li key={x.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <div>
                <p className="font-semibold text-slate-900">{x.merchant}</p>
                <p className="text-sm text-slate-600">{x.date}{card ? ` · ${t('cards.cardOption', { last4: card.lastFour, name: card.holderName })}` : ''}</p>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-bold text-slate-900">{money(x.amount, x.currency)}</span>
                <span className={`rounded-full px-3 py-1 text-xs font-bold ${st.tone}`}>{t(st.key)}</span>
              </div>
            </li>
          );
        })}
      </ul>
    );

  if (loading) return <p className="text-slate-600" role="status">{t('common.loading')}</p>;

  return (
    <div className="space-y-6">
      {paused.map((c) => (
        <div key={c.id} role="alert" className="flex gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-900">
          <AlertTriangle aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-bold">{t('cards.paused', { last4: c.lastFour })}</p>
            <p className="text-sm">{t('cards.paused.what')}</p>
          </div>
        </div>
      ))}
      <StatusLine status={status} />

      {finance ? (
        <>
          <Section id="cards-rule" title={t('cards.rule')} help={t('cards.rule.help')}>
            <div className="flex flex-wrap items-end gap-3">
              <SelectField label={t('cards.rule.label')} value={ruleDraft} onChange={(e) => setRuleDraft(e.target.value)} disabled={busy} className="min-w-[16rem]">
                <option value="">{t('cards.rule.never')}</option>
                {RULE_DAYS.map((d) => <option key={d} value={d}>{t('cards.rule.days', { n: d })}</option>)}
              </SelectField>
              <button type="button" className="btn-primary" onClick={saveRule}
                disabled={busy || ruleDraft === (days == null ? '' : String(days))}>{busy ? t('common.saving') : t('common.save')}</button>
            </div>
          </Section>

          <Section id="cards-add" title={t('cards.add')} help={t('cards.add.help')}>
            {cards.length === 0 ? <p className="text-sm text-slate-500">{t('cards.noCards')}</p> : (
              <form onSubmit={addCharge} className="grid gap-3 sm:grid-cols-2">
                <SelectField label={t('cards.card')} value={form.cardId} onChange={(e) => setForm({ ...form, cardId: e.target.value })}>
                  {cards.map((c) => <option key={c.id} value={c.id}>{t('cards.cardOption', { last4: c.lastFour, name: c.holderName })}</option>)}
                </SelectField>
                <Field label={t('common.date')} type="date" value={form.date} max={today()} onChange={(e) => setForm({ ...form, date: e.target.value })} required />
                <Field label={t('common.merchant')} value={form.merchant} maxLength={200} onChange={(e) => setForm({ ...form, merchant: e.target.value })} required />
                <div className="grid grid-cols-[1fr_6rem] gap-3">
                  <Field label={t('common.amount')} type="number" inputMode="decimal" min={0.01} step="0.01" value={form.amount}
                    onChange={(e) => setForm({ ...form, amount: e.target.value })} aria-invalid={form.amount !== '' && !(amountN > 0)} required />
                  <Field label={t('common.currency')} value={form.currency} maxLength={3} pattern="[A-Z]{3}"
                    onChange={(e) => setForm({ ...form, currency: e.target.value.toUpperCase() })} required />
                </div>
                <div className="sm:col-span-2 flex flex-wrap items-center gap-4">
                  <button type="submit" className="btn-primary" disabled={busy || !formValid}>{busy ? t('common.saving') : t('cards.add')}</button>
                  <label className="btn-secondary cursor-pointer focus-within:outline focus-within:outline-2 focus-within:outline-gold-deep">
                    {t('cards.import')}
                    <input type="file" accept=".csv,text/csv" className="sr-only" disabled={busy}
                      onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void importCsv(f); }} />
                  </label>
                </div>
                <p className="sm:col-span-2 text-xs text-slate-500">{t('cards.import.help')}</p>
              </form>
            )}
          </Section>

          <Section id="cards-waiting" title={t('cards.waiting')} help={t('cards.waiting.help')}>
            <TxnList rows={waiting} empty={t('cards.waiting.empty')} />
          </Section>
          <Section id="cards-recent" title={t('cards.recent')}>
            <TxnList rows={txns.slice(0, 50)} empty={t('cards.none')} />
          </Section>
        </>
      ) : (
        <>
          <ReadOnlyNote text={days == null ? t('cards.rule.employee.never') : t('cards.rule.employee', { n: days })} />
          <Section id="cards-mine" title={t('cards.mine')}>
            <TxnList rows={txns} empty={t('cards.none')} />
          </Section>
        </>
      )}
    </div>
  );
};
