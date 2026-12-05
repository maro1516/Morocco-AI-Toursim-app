// MSJ-217: shared building blocks for the company tools, so every panel gives the same feedback,
// asks before destructive actions and labels every field (Norman: feedback, constraints, signifiers).
import React, { useId, useState } from 'react';
import { useBizI18n } from '../../services/i18nBusiness';

export type Status = { kind: 'ok' | 'error' | 'info'; text: string } | null;

/** Polite live region: screen readers hear the result of each action, and everyone sees it next to the form. */
export const StatusLine: React.FC<{ status: Status }> = ({ status }) => (
  <p role="status" aria-live="polite" className={`text-sm font-semibold empty:min-h-0 ${
    status?.kind === 'error' ? 'text-red-700' : status?.kind === 'ok' ? 'text-cedar' : 'text-slate-600'}`}>
    {status?.text ?? ''}
  </p>
);

export const Section: React.FC<{ title: string; help?: string; children: React.ReactNode; id?: string }> = ({ title, help, children, id }) => (
  <section aria-labelledby={id} className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm">
    <h4 id={id} className="font-serif text-lg font-bold text-slate-900">{title}</h4>
    {help && <p className="mt-1 text-sm text-slate-600">{help}</p>}
    <div className="mt-4 space-y-4">{children}</div>
  </section>
);

interface FieldProps extends React.InputHTMLAttributes<HTMLInputElement> { label: string; hint?: string }
export const Field: React.FC<FieldProps> = ({ label, hint, className, ...input }) => {
  const id = useId();
  return (
    <label htmlFor={id} className={`flex min-w-0 flex-col gap-1 text-sm font-semibold text-slate-700 ${className ?? ''}`}>
      {label}
      <input id={id} {...input} aria-describedby={hint ? `${id}-hint` : undefined}
        className="min-h-[44px] w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 text-base font-normal text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-deep aria-[invalid=true]:border-red-600" />
      {hint && <span id={`${id}-hint`} className="text-xs font-normal text-slate-500">{hint}</span>}
    </label>
  );
};

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> { label: string }
export const SelectField: React.FC<SelectProps> = ({ label, children, className, ...sel }) => {
  const id = useId();
  return (
    <label htmlFor={id} className={`flex min-w-0 flex-col gap-1 text-sm font-semibold text-slate-700 ${className ?? ''}`}>
      {label}
      <select id={id} {...sel}
        className="min-h-[44px] w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 text-base font-normal text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-deep">
        {children}
      </select>
    </label>
  );
};

/** A remove button that asks first, in place: "Delete X?" with a named confirm and a keep button. */
export const ConfirmRemove: React.FC<{ question: string; confirmLabel: string; onConfirm: () => void; disabled?: boolean; label?: string }> = ({
  question, confirmLabel, onConfirm, disabled, label,
}) => {
  const { t } = useBizI18n();
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <button type="button" disabled={disabled} onClick={() => setAsking(true)}
        className="min-h-[44px] rounded-full px-4 text-sm font-bold text-red-700 hover:bg-red-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-deep disabled:opacity-50">
        {label ?? t('common.remove')}
      </button>
    );
  }
  return (
    <span role="group" aria-label={question} className="flex flex-wrap items-center gap-2">
      <span className="text-sm text-slate-700">{question}</span>
      <button type="button" onClick={() => { setAsking(false); onConfirm(); }}
        className="min-h-[44px] rounded-full bg-red-700 px-4 text-sm font-bold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-deep">
        {confirmLabel}
      </button>
      <button type="button" onClick={() => setAsking(false)} className="btn-secondary !min-h-[44px] !px-4 !text-sm">{t('common.cancel')}</button>
    </span>
  );
};

export const ReadOnlyNote: React.FC<{ text: string }> = ({ text }) => (
  <p className="rounded-2xl bg-ivoire px-4 py-3 text-sm text-slate-700">{text}</p>
);

/** Turns any thrown value into a short, readable message. */
export const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));
