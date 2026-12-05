// MSJ-226: two-step sign-in. Set up an authenticator app (QR code or key), confirm with a code, remove a device,
// and (admins) require the second step for admin and finance work. The database enforces the rule (migration 046).
import React, { useEffect, useState } from 'react';
import { mfa, codeLooksValid, type Factor, type Enrolment, type MfaStatus } from '../../services/mfa';
import { useBizI18n } from '../../services/i18nBusiness';
import { reportError } from '../../services/telemetry';
import { Section, Field, StatusLine, ConfirmRemove, errText, type Status } from './ui';
import type { User } from '../../types';

export const SecurityPanel: React.FC<{ user: User }> = ({ user }) => {
  const { t } = useBizI18n();
  const isAdmin = (user.roles ?? [user.role]).some((r) => r === 'admin' || r === 'super_admin');
  const [factors, setFactors] = useState<Factor[]>([]);
  const [st, setSt] = useState<MfaStatus>({ required: false, aal2: false, privileged: false });
  const [enrol, setEnrol] = useState<Enrolment | null>(null);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [status, setStatus] = useState<Status>(null);
  const [busy, setBusy] = useState(false);

  const reload = async () => { setFactors(await mfa.factors()); setSt(await mfa.status()); };
  useEffect(() => { reload().catch((e) => { reportError(e, 'mfa'); setStatus({ kind: 'error', text: t('common.error', { msg: errText(e) }) }); }); }, []);

  const run = async (fn: () => Promise<string>) => {
    setBusy(true);
    try { setStatus({ kind: 'ok', text: await fn() }); }
    catch (e) { reportError(e, 'mfa'); setStatus({ kind: 'error', text: t('common.error', { msg: errText(e) }) }); }
    finally { setBusy(false); }
  };

  const verified = factors.filter((f) => f.status === 'verified');
  const start = (e: React.FormEvent) => { e.preventDefault(); void run(async () => { setEnrol(await mfa.enroll(name)); setCode(''); return t('mfa.scan'); }); };
  const confirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!enrol || !codeLooksValid(code)) return;
    void run(async () => { await mfa.verify(enrol.factorId, code); setEnrol(null); setName(''); setCode(''); await reload(); return t('mfa.done'); });
  };
  const remove = (f: Factor) => void run(async () => { await mfa.remove(f.id); await reload(); return t('mfa.removed', { name: f.name }); });
  const setRequired = (on: boolean) => void run(async () => { await mfa.setEnforcement(on); await reload(); return t(on ? 'mfa.admin.on' : 'mfa.admin.off'); });

  return (
    <div className="space-y-6">
      <p className={`rounded-2xl px-4 py-3 text-sm font-semibold ${verified.length ? 'bg-emerald-50 text-emerald-900' : 'bg-ivoire text-slate-800'}`}>
        {verified.length ? t('mfa.state.on') : t('mfa.state.off')}
      </p>
      {st.required && st.privileged && !st.aal2 && <p role="alert" className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-950">{t('mfa.state.needed')}</p>}
      <StatusLine status={status} />

      {verified.length > 0 && (
        <Section id="mfa-factors" title={t('mfa.factors')}>
          <ul className="divide-y divide-slate-100">
            {factors.map((f) => (
              <li key={f.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <span className="font-semibold text-slate-900">{f.name}{f.status !== 'verified' ? ` (${t('mfa.unverified')})` : ''}</span>
                <ConfirmRemove question={t('mfa.removeConfirm', { name: f.name })} confirmLabel={t('common.remove')} onConfirm={() => remove(f)} disabled={busy} />
              </li>
            ))}
          </ul>
          <p className="text-sm text-slate-600">{t('mfa.backup')}</p>
        </Section>
      )}

      <Section id="mfa-add" title={verified.length ? t('mfa.addAnother') : t('mfa.add')} help={t('mfa.add.help')}>
        {!enrol ? (
          <form onSubmit={start} className="flex flex-wrap items-end gap-3">
            <Field label={t('mfa.name')} placeholder={t('mfa.name.ph')} value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
            <button type="submit" className="btn-primary" disabled={busy}>{t('mfa.start')}</button>
          </form>
        ) : (
          <form onSubmit={confirm} className="grid gap-4 sm:grid-cols-[auto_1fr] sm:items-start">
            <img src={enrol.qrCode} alt={t('mfa.qrAlt')} width={176} height={176} className="rounded-xl border border-slate-200 bg-white p-2" />
            <div className="space-y-3">
              <p className="font-semibold text-slate-900">{t('mfa.scan')}</p>
              <p className="text-sm text-slate-700">{t('mfa.secret')} <code dir="ltr" className="break-all rounded bg-slate-100 px-2 py-1 font-mono">{enrol.secret}</code></p>
              <Field label={t('mfa.code')} inputMode="numeric" autoComplete="one-time-code" maxLength={7} value={code}
                onChange={(e) => setCode(e.target.value)} aria-invalid={code !== '' && !codeLooksValid(code)} required />
              {code !== '' && !codeLooksValid(code) && <p className="text-sm text-red-700">{t('mfa.codeInvalid')}</p>}
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn-secondary" onClick={() => setEnrol(null)}>{t('common.cancel')}</button>
                <button type="submit" className="btn-primary" disabled={busy || !codeLooksValid(code)}>{t('mfa.confirm')}</button>
              </div>
            </div>
          </form>
        )}
      </Section>

      {isAdmin && (
        <Section id="mfa-admin" title={t('mfa.admin')} help={t('mfa.admin.help')}>
          <p className="font-semibold text-slate-900">{st.required ? t('mfa.admin.on') : t('mfa.admin.off')}</p>
          <button type="button" className={st.required ? 'btn-secondary' : 'btn-primary'} onClick={() => setRequired(!st.required)}
            disabled={busy || (!st.required && !st.aal2)}>
            {st.required ? t('mfa.admin.turnOff') : t('mfa.admin.turnOn')}
          </button>
          {!st.required && !st.aal2 && <p className="text-sm text-slate-600">{t('mfa.state.needed')}</p>}
        </Section>
      )}
    </div>
  );
};
