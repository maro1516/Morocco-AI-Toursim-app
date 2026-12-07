// MSJ-223: supplier invoices. Submit with the file (private, company folder), see a duplicate warning before saving
// (never a silent block), decide invoices that wait for you, and see the company's invoices (finance).
import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { invoiceApi, invoiceFileOk, isFinance, type SupplierInvoice, type DuplicateHit, type NewInvoice } from '../../services/businessService';
import { flagDuplicates, sha256Hex } from '../../services/duplicates';
import { useBizI18n, type BizKey } from '../../services/i18nBusiness';
import { reportError } from '../../services/telemetry';
import { AI_ENABLED } from '../../services/brand';
import { aiService } from '../../services/aiService';
import { AiError } from '../../services/aiClient';
import { Section, Field, StatusLine, errText, type Status } from './ui';
import type { User } from '../../types';

const today = () => new Date().toISOString().slice(0, 10);
const empty = { supplier: '', invoiceNumber: '', amount: '', currency: 'MAD', tax: '', invoiceDate: today(), dueDate: '' };

export const InvoicesPanel: React.FC<{ user: User }> = ({ user }) => {
  const { t, money } = useBizI18n();
  const finance = isFinance(user.roles ?? [user.role]);
  const [rows, setRows] = useState<SupplierInvoice[]>([]);
  const [status, setStatus] = useState<Status>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState(empty);
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState(false);
  const [dups, setDups] = useState<{ hits: DuplicateHit[]; hash: string | null } | null>(null);
  const [aiNote, setAiNote] = useState(false);

  /** MSJ-224: pre-fills the form from the file; the person checks each field. Only offered while the AI is on. */
  const readWithAi = async () => {
    if (!file) return;
    setBusy(true);
    try {
      const r = await aiService.parseReceipt(file);
      setForm((f) => ({
        ...f, supplier: r.merchant ?? f.supplier, amount: r.total != null ? String(r.total) : f.amount, currency: r.currency ?? f.currency,
        tax: r.tax != null ? String(r.tax) : f.tax, invoiceDate: r.date ?? f.invoiceDate, invoiceNumber: r.invoiceNumber ?? f.invoiceNumber,
      }));
      setAiNote(true);
    } catch (err) {
      setStatus({ kind: err instanceof AiError ? 'info' : 'error', text: err instanceof AiError ? t('rcpt.unavailable') : t('common.error', { msg: errText(err) }) });
    } finally { setBusy(false); }
  };

  useEffect(() => {
    invoiceApi.list().then(setRows).catch((e) => { reportError(e, 'invoices'); setStatus({ kind: 'error', text: t('common.error', { msg: errText(e) }) }); });
  }, []);

  const amountN = Number(form.amount), taxN = Number(form.tax || 0);
  const taxOk = taxN >= 0 && taxN <= amountN;
  const dueOk = !form.dueDate || form.dueDate >= form.invoiceDate;
  const valid = form.supplier.trim() && amountN > 0 && taxOk && dueOk && /^[A-Z]{3}$/.test(form.currency) && !!form.invoiceDate && !fileError;

  const draft = (): NewInvoice => ({
    supplier: form.supplier, invoiceNumber: form.invoiceNumber || undefined, amount: amountN, currency: form.currency,
    taxAmount: taxN, invoiceDate: form.invoiceDate, dueDate: form.dueDate || undefined,
  });

  const send = async (hash: string | null) => {
    if (!user.companyId) return;
    const saved = await invoiceApi.submit(user.companyId, draft(), file, hash);
    setRows((xs) => [saved, ...xs]);
    setForm({ ...empty, invoiceDate: today() }); setFile(null); setDups(null); setAiNote(false);
    setStatus({ kind: 'ok', text: t('inv.sent', { supplier: saved.supplier }) });
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    setBusy(true);
    try {
      const hash = file ? await sha256Hex(await file.arrayBuffer()) : null;
      const hits = await invoiceApi.findDuplicates(draft(), hash);
      if (hits.length) { setDups({ hits, hash }); setStatus(null); }
      else await send(hash);
    } catch (err) { reportError(err, 'invoice submit'); setStatus({ kind: 'error', text: t('common.error', { msg: errText(err) }) }); }
    finally { setBusy(false); }
  };

  const sendAnyway = async () => {
    if (!dups) return;
    setBusy(true);
    try { await send(dups.hash); }
    catch (err) { reportError(err, 'invoice submit'); setStatus({ kind: 'error', text: t('common.error', { msg: errText(err) }) }); }
    finally { setBusy(false); }
  };

  const decide = async (inv: SupplierInvoice, approve: boolean) => {
    setBusy(true);
    try {
      const res = await invoiceApi.decide(inv.id, approve);
      setRows(await invoiceApi.list());
      setStatus({ kind: 'ok', text: t(res === 'pending/finance' ? 'inv.decided.next' : approve ? 'inv.decided.approved' : 'inv.decided.rejected') });
    } catch (err) { reportError(err, 'invoice decide'); setStatus({ kind: 'error', text: t('common.error', { msg: errText(err) }) }); }
    finally { setBusy(false); }
  };

  const open = async (inv: SupplierInvoice) => {
    try { window.open(await invoiceApi.fileUrl(inv.filePath!), '_blank', 'noopener'); }
    catch (err) { setStatus({ kind: 'error', text: t('common.error', { msg: errText(err) }) }); }
  };

  const statusKey = (i: SupplierInvoice): BizKey =>
    i.status === 'pending' ? (i.approvalStep === 'finance' ? 'inv.status.pending.finance' : 'inv.status.pending.manager') : (`inv.status.${i.status}` as BizKey);
  const tone = (i: SupplierInvoice) => (i.status === 'approved' ? 'bg-emerald-50 text-emerald-800' : i.status === 'rejected' ? 'bg-red-50 text-red-800' : 'bg-amber-50 text-amber-900');
  const toDecide = rows.filter((i) => i.status === 'pending' && i.submittedBy !== user.id
    && ((i.approvalStep === 'manager' && i.approverId === user.id) || (i.approvalStep === 'finance' && finance)));
  const flagged = useMemo(() => flagDuplicates(rows), [rows]);

  return (
    <div className="space-y-6">
      <StatusLine status={status} />

      {toDecide.length > 0 || finance ? (
        <Section id="inv-decide" title={t('inv.toDecide')}>
          {toDecide.length === 0 ? <p className="text-sm text-slate-500">{t('inv.toDecide.empty')}</p> : (
            <ul className="divide-y divide-slate-100">
              {toDecide.map((i) => (
                <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-bold text-slate-900">{i.supplier} · {money(i.amount, i.currency)}</p>
                    <p className="text-sm text-slate-600">{i.invoiceNumber ? `${i.invoiceNumber} · ` : ''}<span dir="ltr" className="whitespace-nowrap">{i.invoiceDate}{i.dueDate ? ` → ${i.dueDate}` : ''}</span>
                      {flagged.has(i.id) && <span className="ms-2 rounded-full bg-red-50 px-2 py-0.5 text-xs font-bold text-red-800">{t('inv.possibleDup')}</span>}</p>
                  </div>
                  <div className="flex w-full flex-wrap items-center justify-between gap-2 sm:w-auto">
                    {i.filePath && <button type="button" className="link" onClick={() => open(i)}>{t('inv.open')}</button>}
                    <span className="flex gap-2">
                      <button type="button" className="btn-secondary !min-h-[44px]" disabled={busy} onClick={() => decide(i, false)}>{t('inv.reject')}</button>
                      <button type="button" className="btn-primary !min-h-[44px]" disabled={busy} onClick={() => decide(i, true)}>{t('inv.approve')}</button>
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Section>
      ) : null}

      <Section id="inv-new" title={t('inv.new')} help={t('inv.new.help')}>
        <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
          <Field label={t('inv.supplier')} value={form.supplier} maxLength={200} onChange={(e) => setForm({ ...form, supplier: e.target.value })} required />
          <Field label={`${t('inv.number')} ${t('common.optional')}`} value={form.invoiceNumber} maxLength={60} onChange={(e) => setForm({ ...form, invoiceNumber: e.target.value })} />
          <div className="grid grid-cols-[1fr_6rem] gap-3">
            <Field label={t('common.amount')} type="number" inputMode="decimal" min={0.01} step="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} required />
            <Field label={t('common.currency')} value={form.currency} maxLength={3} pattern="[A-Z]{3}" onChange={(e) => setForm({ ...form, currency: e.target.value.toUpperCase() })} required />
          </div>
          <Field label={`${t('inv.tax')} ${t('common.optional')}`} type="number" inputMode="decimal" min={0} step="0.01" value={form.tax}
            onChange={(e) => setForm({ ...form, tax: e.target.value })} aria-invalid={!taxOk} />
          <Field label={t('inv.date')} type="date" value={form.invoiceDate} max={today()} onChange={(e) => setForm({ ...form, invoiceDate: e.target.value })} required />
          <Field label={`${t('inv.due')} ${t('common.optional')}`} type="date" value={form.dueDate} min={form.invoiceDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} aria-invalid={!dueOk} />
          <Field label={t('inv.file')} type="file" accept="application/pdf,image/png,image/jpeg,image/webp" className="sm:col-span-2"
            onChange={(e) => { const f = e.target.files?.[0] ?? null; setFileError(!!f && !invoiceFileOk(f)); setFile(f && invoiceFileOk(f) ? f : null); }} aria-invalid={fileError} />
          {fileError && <p className="text-sm text-red-700 sm:col-span-2">{t('inv.fileBad')}</p>}
          {AI_ENABLED && file && (
            <div className="sm:col-span-2"><button type="button" className="btn-secondary" disabled={busy} onClick={readWithAi}>{t('inv.ai.read')}</button></div>
          )}
          {aiNote && <p role="status" className="sm:col-span-2 rounded-xl bg-indigo-50 px-4 py-3 text-sm text-indigo-950">{t('inv.ai.note')}</p>}
          {!taxOk && <p className="text-sm text-red-700 sm:col-span-2">{t('inv.taxInvalid')}</p>}
          {!dueOk && <p className="text-sm text-red-700 sm:col-span-2">{t('inv.dueInvalid')}</p>}

          {dups ? (
            <div role="alert" className="sm:col-span-2 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950">
              <p className="flex items-center gap-2 font-bold"><AlertTriangle aria-hidden="true" className="h-5 w-5" />{t('inv.dup.title')}</p>
              <ul className="mt-2 list-disc ps-6 text-sm">
                {dups.hits.map((h) => (
                  <li key={h.id}>{t('inv.dup.line', { supplier: h.supplier, amount: money(h.amount, h.currency), date: h.date,
                    reason: t(`inv.dup.reason.${h.reason}` as BizKey), status: h.status ? t(`inv.status.${h.status === 'pending' ? 'pending.manager' : h.status}` as BizKey) : t('inv.dup.colleague') })}</li>
                ))}
              </ul>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" className="btn-secondary" onClick={() => setDups(null)}>{t('inv.dup.cancel')}</button>
                <button type="button" className="btn-primary" disabled={busy} onClick={sendAnyway}>{t('inv.dup.save')}</button>
              </div>
            </div>
          ) : (
            <div className="sm:col-span-2"><button type="submit" className="btn-primary" disabled={busy || !valid}>{busy ? t('inv.checking') : t('inv.submit')}</button></div>
          )}
        </form>
      </Section>

      <Section id="inv-list" title={t('inv.list')}>
        {rows.length === 0 ? <p className="text-sm text-slate-500">{t('common.none')}</p> : (
          <ul className="divide-y divide-slate-100">
            {rows.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="font-semibold text-slate-900">{i.supplier} · {money(i.amount, i.currency)}</p>
                  <p className="text-sm text-slate-600">{i.invoiceNumber ? `${i.invoiceNumber} · ` : ''}{i.invoiceDate}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {flagged.has(i.id) && <span className="rounded-full bg-red-50 px-3 py-1 text-xs font-bold text-red-800">{t('inv.possibleDup')}</span>}
                  <span className={`rounded-full px-3 py-1 text-xs font-bold ${tone(i)}`}>{t(statusKey(i))}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
};
