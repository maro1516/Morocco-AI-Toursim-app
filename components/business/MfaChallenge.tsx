// MSJ-226: after a password sign-in, an account with a confirmed authenticator is asked for its 6-digit code
// (Supabase: currentLevel aal1, nextLevel aal2). "Not now" keeps an ordinary session; admin and finance rights stay
// locked by the database until the code is given, when the company requires it.
import React, { useEffect, useId, useRef, useState } from 'react';
import { mfa, codeLooksValid } from '../../services/mfa';
import { useBizI18n } from '../../services/i18nBusiness';
import { errText } from './ui';

export const MfaChallenge: React.FC<{ userId: string | null; onDone?: (msg: string) => void }> = ({ userId, onDone }) => {
  const { t } = useBizI18n();
  const [factorId, setFactorId] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const titleId = useId();

  useEffect(() => {
    let live = true;
    setFactorId(null);
    if (!userId || userId === 'guest') return;
    (async () => {
      const lvl = await mfa.level();
      if (lvl.current === 'aal1' && lvl.next === 'aal2') {
        const f = (await mfa.factors()).find((x) => x.status === 'verified');
        if (live && f) setFactorId(f.id);
      }
    })().catch(() => { /* no MFA available: nothing to ask */ });
    return () => { live = false; };
  }, [userId]);

  useEffect(() => { if (factorId) input.current?.focus(); }, [factorId]);
  if (!factorId) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!codeLooksValid(code)) { setError(t('mfa.codeInvalid')); return; }
    setBusy(true);
    try { await mfa.verify(factorId, code); setFactorId(null); onDone?.(t('mfa.challenge.ok')); }
    catch (err) { setError(errText(err)); }
    finally { setBusy(false); }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 p-4">
      <form role="dialog" aria-modal="true" aria-labelledby={titleId} onSubmit={submit}
        onKeyDown={(e) => { if (e.key === 'Escape') setFactorId(null); }}
        className="w-full max-w-sm space-y-4 rounded-3xl bg-white p-6 shadow-xl">
        <h2 id={titleId} className="font-serif text-xl font-bold text-slate-900">{t('mfa.challenge.title')}</h2>
        <p className="text-sm text-slate-600">{t('mfa.challenge.help')}</p>
        <label className="flex flex-col gap-1 text-sm font-semibold text-slate-700">
          {t('mfa.code')}
          <input ref={input} inputMode="numeric" autoComplete="one-time-code" maxLength={7} value={code} dir="ltr"
            onChange={(e) => { setCode(e.target.value); setError(''); }} aria-invalid={Boolean(error)}
            className="min-h-[48px] rounded-xl border border-slate-300 px-3 text-center font-mono text-2xl tracking-widest focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-deep" />
        </label>
        <p role="alert" className="min-h-[1.25rem] text-sm text-red-700">{error}</p>
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={() => setFactorId(null)}>{t('mfa.challenge.later')}</button>
          <button type="submit" className="btn-primary" disabled={busy}>{t('mfa.confirm')}</button>
        </div>
      </form>
    </div>
  );
};
