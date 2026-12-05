import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Loader2, MessageSquareHeart, Star, X } from 'lucide-react';
import { dataService } from '../services/dataService';
import { useI18n } from '../services/i18n';

/** "Rate Morocco AI Tour": 1-5 stars and an optional comment, for guests and members (MSJ-61). */
export const FeedbackDialog: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => {
  const { t } = useI18n();
  const [rating, setRating] = useState(0);
  const [message, setMessage] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [error, setError] = useState('');
  if (!open) return null;

  const close = () => { onClose(); setTimeout(() => { setState('idle'); setRating(0); setMessage(''); setError(''); }, 200); };
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rating) { setError(t('feedback.pick')); return; }
    setState('sending');
    try { await dataService.sendFeedback(rating, message); setState('sent'); }
    catch (err) { setError(err instanceof Error ? err.message : String(err)); setState('error'); }
  };

  // On <body>, not inside the footer: the footer is its own stacking context and the assistant button would cover "Send" (MSJ-351).
  return createPortal(
    <div className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center bg-slate-900/40 p-4" onClick={close}>
      <div role="dialog" aria-modal="true" aria-labelledby="feedback-title" onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <h2 id="feedback-title" className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <MessageSquareHeart className="h-5 w-5 text-gold-deep" aria-hidden="true" /> {t('feedback.title')}
          </h2>
          <button type="button" onClick={close} aria-label={t('feedback.close')} className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"><X className="h-5 w-5" /></button>
        </div>
        {state === 'sent' ? (
          <div className="mt-4">
            <p role="status" className="text-sm text-slate-700">{t('feedback.thanks')}</p>
            <button type="button" onClick={close} className="mt-5 w-full rounded-xl bg-slate-900 py-2.5 text-sm font-bold text-white hover:bg-cedar">{t('feedback.close')}</button>
          </div>
        ) : (
          <form onSubmit={send} className="mt-4 space-y-4">
            <fieldset>
              <legend className="text-sm font-semibold text-slate-700">{t('feedback.question')}</legend>
              <div className="mt-2 flex gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <label key={n} className="cursor-pointer">
                    <input type="radio" name="rating" value={n} checked={rating === n} onChange={() => { setRating(n); setError(''); }} className="sr-only peer" />
                    <span className="sr-only">{t('feedback.stars', { n: String(n) })}</span>
                    <Star aria-hidden="true" className={`h-8 w-8 rounded peer-focus-visible:ring-2 peer-focus-visible:ring-gold ${n <= rating ? 'fill-gold text-gold' : 'text-slate-300'}`} />
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="block text-sm font-semibold text-slate-700">
              {t('feedback.comment')}
              <textarea value={message} onChange={(e) => setMessage(e.target.value)} maxLength={1000} rows={4}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-normal" />
              <span className="mt-1 block text-xs font-normal text-slate-500">{t('feedback.privacy')}</span>
            </label>
            {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
            <button type="submit" disabled={state === 'sending'} className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 py-2.5 text-sm font-bold text-white hover:bg-cedar disabled:opacity-60">
              {state === 'sending' && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />} {t('feedback.send')}
            </button>
          </form>
        )}
      </div>
    </div>,
    document.body,
  );
};
