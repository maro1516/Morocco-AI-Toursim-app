import React, { useId, useState } from 'react';
import { CheckCircle2, Send } from 'lucide-react';
import { submitLead, LeadError, type FormSenderChoice } from '../services/leads';
import { useSupportI18n, type SupportKey } from '../services/i18nSupport';
import { SUPPORT_EMAIL } from '../services/support';

const CHOICES: FormSenderChoice[] = ['traveller', 'business', 'data'];
const ERROR_KEY: Record<LeadError['code'], SupportKey> = {
  rateLimited: 'cf.err.rateLimited',
  contactNeeded: 'cf.err.contact',
  invalid: 'cf.err.invalid',
  unavailable: 'cf.err.unavailable',
  forbidden: 'cf.err.failed',
  failed: 'cf.err.failed',
};

/**
 * MSJ-332: public contact form (/faq and the "Help & support" chat tab). Calls submit_lead; routing,
 * SLA and the abuse limit (3 per contact per hour) are decided by the database, not here.
 */
export const ContactForm: React.FC<{ compact?: boolean; className?: string }> = ({ compact = false, className = '' }) => {
  const { st, lang } = useSupportI18n();
  const id = useId();
  const [sender, setSender] = useState<FormSenderChoice>('traveller');
  const [message, setMessage] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!message.trim()) { setError(st('cf.err.message')); return; }
    if (!email.trim() && !phone.trim()) { setError(st('cf.err.contact')); return; }
    setBusy(true);
    try {
      await submitLead({ sender, message, email, phone, name, lang, path: typeof window !== 'undefined' ? window.location.pathname : undefined });
      setSent(true);
      setMessage('');
    } catch (err) {
      const code = err instanceof LeadError ? err.code : 'failed';
      setError(st(ERROR_KEY[code], { email: SUPPORT_EMAIL }));
    } finally {
      setBusy(false);
    }
  };

  const field = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-transparent focus:outline-none focus:ring-2 focus:ring-slate-900';
  const label = 'mb-1 block text-xs font-bold text-slate-700';

  if (sent) {
    return (
      <div className={`rounded-2xl border border-emerald-100 bg-emerald-50 p-4 text-sm text-emerald-900 ${className}`}>
        <p role="status" className="flex items-start gap-2">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> {st('cf.sent')}
        </p>
        <button type="button" onClick={() => setSent(false)} className="mt-3 text-sm font-bold underline hover:text-emerald-700">
          {st('cf.sendAnother')}
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate aria-labelledby={`${id}-title`} className={`space-y-3 ${className}`}>
      <h2 id={`${id}-title`} className={compact ? 'text-sm font-bold text-slate-900' : 'text-xl font-bold text-slate-900'}>{st('cf.title')}</h2>
      {!compact && <p className="text-sm text-slate-600">{st('cf.intro')}</p>}

      <fieldset>
        <legend className={label}>{st('cf.senderLegend')}</legend>
        <div className={compact ? 'space-y-1' : 'flex flex-col gap-2 sm:flex-row sm:flex-wrap'}>
          {CHOICES.map((c) => (
            <label key={c} className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-sm ${sender === c ? 'border-slate-900 bg-slate-50 font-bold' : 'border-slate-200'}`}>
              <input type="radio" name={`${id}-sender`} value={c} checked={sender === c} onChange={() => setSender(c)} className="accent-slate-900" />
              {st(`cf.sender.${c}` as SupportKey)}
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor={`${id}-message`} className={label}>{st('cf.message')}</label>
        <textarea id={`${id}-message`} value={message} onChange={(e) => setMessage(e.target.value)} maxLength={2000}
          rows={compact ? 3 : 5} required className={field} />
      </div>

      <div>
        <label htmlFor={`${id}-name`} className={label}>{st('cf.name')}</label>
        <input id={`${id}-name`} type="text" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} autoComplete="name" className={field} />
      </div>

      <div className={compact ? 'space-y-3' : 'grid gap-3 sm:grid-cols-2'}>
        <div>
          <label htmlFor={`${id}-email`} className={label}>{st('cf.email')}</label>
          <input id={`${id}-email`} type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={254}
            autoComplete="email" aria-describedby={`${id}-reach`} dir="ltr" className={field} />
        </div>
        <div>
          <label htmlFor={`${id}-phone`} className={label}>{st('cf.phone')}</label>
          <input id={`${id}-phone`} type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={32}
            autoComplete="tel" aria-describedby={`${id}-reach`} dir="ltr" className={field} />
        </div>
      </div>
      <p id={`${id}-reach`} className="text-xs text-slate-500">{st('cf.contactHint')}</p>

      {error && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</p>}

      <button type="submit" disabled={busy}
        className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-bold text-white hover:bg-cedar disabled:opacity-60 sm:w-auto">
        <Send className="h-4 w-4" aria-hidden="true" /> {busy ? st('cf.sending') : st('cf.send')}
      </button>
      <p className="text-[11px] text-slate-500">{st('cf.privacy')}</p>
    </form>
  );
};
