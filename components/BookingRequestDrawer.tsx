import React, { useEffect, useState } from 'react';
import { X, ShieldCheck, CheckCircle, Link as LinkIcon } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BookingRequestForm, BookingRequestSource, OPEN_BOOKING_REQUEST_EVENT, REQUEST_COPY, LANGS, RequestErrors,
  BookingRequestRecord, SendChannel, bookingRequestMailto, emptyForm, getStoredLang, requestItems, setStoredLang, sendBookingRequest, validateRequest, requestButtonLabel, RequestLang } from '../services/bookingRequest';
import { Lang } from '../services/experienceTaxonomy';
import { readTripDraft } from '../services/tripDraft';
import { buildMagicLink, openMyBookings } from '../services/myBookings';
import { cancellationText } from '../services/offerTerms';

// Zero-payment request slide-over (MSJ-419). Only dates, guests, notes and contact details: no account, no card.
export const BookingRequestDrawer: React.FC = () => {
  const [source, setSource] = useState<BookingRequestSource | null>(null);
  const [lang, setLang] = useState<RequestLang>(getStoredLang);
  const [form, setForm] = useState<BookingRequestForm>(emptyForm);
  const [errors, setErrors] = useState<RequestErrors>({});
  const [sent, setSent] = useState<{ record: BookingRequestRecord; channel: SendChannel } | null>(null);
  const [sending, setSending] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const open = (e: Event) => {
      const detail = (e as CustomEvent<BookingRequestSource>).detail;
      if (!detail || !detail.kind) return;
      const draft = readTripDraft();
      setForm({ ...emptyForm(), startDate: draft.startDate ?? '', endDate: draft.endDate ?? '', guests: draft.guests });
      setErrors({});
      setSent(null); setFailure(null); setCopied(false); setSending(false);
      setLang(getStoredLang());
      setSource(detail);
    };
    window.addEventListener(OPEN_BOOKING_REQUEST_EVENT, open);
    return () => window.removeEventListener(OPEN_BOOKING_REQUEST_EVENT, open);
  }, []);

  const c = REQUEST_COPY[lang];
  const close = () => setSource(null);
  const set = <K extends keyof BookingRequestForm>(k: K, v: BookingRequestForm[K]) => setForm(f => ({ ...f, [k]: v }));
  const changeLang = (l: RequestLang) => { setLang(l); setStoredLang(l); };

  // MSJ-411: the request goes to the server first; e-mail hand-off only when the server table is not live yet.
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!source || sending) return;
    const found = validateRequest(form);
    setErrors(found);
    setFailure(null);
    if (Object.keys(found).length > 0) return;
    setSending(true);
    try {
      const result = await sendBookingRequest(source, form, lang);
      setSent(result);
      if (result.channel === 'email') window.location.href = bookingRequestMailto(result.record);
    } catch (err) {
      setFailure(c.failed.replace('{msg}', err instanceof Error ? err.message : String(err)));
    } finally {
      setSending(false);
    }
  };
  const privateLink = sent?.record.token ? buildMagicLink(window.location.origin, sent.record.id, sent.record.token) : null;
  const copyPrivateLink = async () => {
    if (!privateLink) return;
    try { await navigator.clipboard.writeText(privateLink); } catch { /* clipboard blocked: the link stays visible */ }
    setCopied(true);
  };

  const items = source ? requestItems(source) : [];
  const field = 'mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-normal text-slate-700';
  const err = (k: keyof BookingRequestForm) => errors[k] ? (
    <span role="alert" className="mt-1 block text-xs font-normal text-red-600">{c.errors[errors[k]!]}</span>
  ) : null;

  return (
    <AnimatePresence>
      {source && (
        <div className="fixed inset-0 z-[110] flex justify-end" role="dialog" aria-label={c.title} dir={lang === 'ar' ? 'rtl' : 'ltr'}>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={close} className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" />
          <motion.div
            initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="relative w-full max-w-md bg-white h-full shadow-2xl flex flex-col"
          >
            <div className="flex items-center justify-between p-6 border-b border-slate-100">
              <div>
                <h3 className="text-xl font-serif font-bold text-slate-900">{c.title}</h3>
                <p className="text-xs text-slate-500">{requestButtonLabel(source.kind, lang)}</p>
              </div>
              <div className="flex items-center gap-2">
                <div role="group" aria-label={c.language} className="flex rounded-full border border-slate-200 p-0.5">
                  {LANGS.map(l => (
                    <button key={l.id} type="button" aria-pressed={lang === l.id} onClick={() => changeLang(l.id)}
                      className={`rounded-full px-2 py-1 text-[10px] font-bold ${lang === l.id ? 'bg-gold text-white' : 'text-slate-500'}`}>{l.label}</button>
                  ))}
                </div>
                <button type="button" onClick={close} aria-label={c.close} className="p-2 hover:bg-slate-100 rounded-full"><X className="w-6 h-6 text-slate-400" /></button>
              </div>
            </div>

            {sent ? (
              <div className="flex-1 p-6 flex flex-col items-center justify-center text-center gap-3">
                <CheckCircle className="w-14 h-14 text-green-500" />
                <h4 className="text-xl font-serif font-bold text-slate-900">{c.successTitle}</h4>
                <p className="text-sm text-slate-600">{sent.channel === 'server' ? c.successServer : c.successBody}</p>
                <p className="text-xs text-slate-500">{c.reference}: <span className="font-bold text-slate-900">{sent.record.id}</span></p>
                {privateLink && (
                  <div className="w-full rounded-xl bg-slate-50 p-3 text-start">
                    <p className="text-xs text-slate-600">{c.privateLink}</p>
                    <p className="mt-1 break-all text-xs font-mono text-slate-900" data-testid="private-link">{privateLink}</p>
                    <button type="button" onClick={copyPrivateLink} className="mt-2 inline-flex items-center gap-2 text-xs font-bold text-gold hover:underline">
                      <LinkIcon className="w-3.5 h-3.5" />{copied ? c.copied : c.copyLink}
                    </button>
                  </div>
                )}
                <div className="mt-4 flex gap-2">
                  {sent.channel === 'server' && (
                    <button type="button" onClick={() => { close(); openMyBookings(); }} className="rounded-2xl border border-gold px-5 py-3 font-bold text-gold">{c.openMyBookings}</button>
                  )}
                  <button type="button" onClick={close} className="rounded-2xl bg-gold px-6 py-3 font-bold text-white">{c.close}</button>
                </div>
              </div>
            ) : (
              <form onSubmit={submit} noValidate className="flex-1 flex flex-col overflow-hidden">
                <div className="flex-1 overflow-y-auto p-6 space-y-4">
                  <section className="rounded-2xl bg-slate-50 p-4">
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">{c.for}</p>
                    {source.kind === 'trip' ? (
                      <ul className="text-sm text-slate-800 list-disc ps-5">{items.map(i => <li key={i.id}>{i.name}</li>)}</ul>
                    ) : (
                      <p className="text-sm font-bold text-slate-900">{source.name}{source.city ? ` \u00b7 ${source.city}` : ''}</p>
                    )}
                    {source.cancellation !== undefined && (
                      <p className="mt-1 text-xs font-semibold text-slate-600" data-request-cancellation>{cancellationText(source.cancellation, lang)}</p>
                    )}
                  </section>

                  <div className="grid grid-cols-2 gap-3">
                    <label className="text-xs font-bold text-slate-500">{c.startDate}
                      <input type="date" value={form.startDate} onChange={e => set('startDate', e.target.value)} className={field} />{err('startDate')}
                    </label>
                    <label className="text-xs font-bold text-slate-500">{c.endDate}
                      <input type="date" min={form.startDate || undefined} value={form.endDate} onChange={e => set('endDate', e.target.value)} className={field} />{err('endDate')}
                    </label>
                  </div>
                  <label className="block text-xs font-bold text-slate-500">{c.guests}
                    <input type="number" min={1} max={20} value={form.guests} onChange={e => set('guests', Number(e.target.value))} className={field} />{err('guests')}
                  </label>
                  <label className="block text-xs font-bold text-slate-500">{c.fullName}
                    <input type="text" autoComplete="name" value={form.fullName} onChange={e => set('fullName', e.target.value)} className={field} />{err('fullName')}
                  </label>
                  <label className="block text-xs font-bold text-slate-500">{c.email}
                    <input type="email" autoComplete="email" value={form.email} onChange={e => set('email', e.target.value)} className={field} />{err('email')}
                  </label>
                  <label className="block text-xs font-bold text-slate-500">{c.phone}
                    <input type="tel" autoComplete="tel" placeholder={c.phoneHint} value={form.phone} onChange={e => set('phone', e.target.value)} className={field} />{err('phone')}
                  </label>
                  <label className="block text-xs font-bold text-slate-500">{c.notes}
                    <textarea rows={3} placeholder={c.notesHint} value={form.notes} onChange={e => set('notes', e.target.value)} className={field} />
                  </label>
                </div>

                <div className="p-6 border-t border-slate-100 space-y-3">
                  <p className="flex items-start gap-2 rounded-xl bg-green-50 p-3 text-xs font-bold text-green-800">
                    <ShieldCheck className="w-4 h-4 shrink-0" />{c.reassurance}
                  </p>
                  {/* MSJ-443: who provides the service and where the cancellation terms come from, next to the button. */}
                  <p className="text-xs text-slate-600" data-testid="request-fulfilment">{c.fulfilment}</p>
                  {failure && <p role="alert" className="rounded-xl bg-red-50 p-3 text-xs font-bold text-red-700">{failure}</p>}
                  <button type="submit" disabled={sending} aria-busy={sending} className="w-full rounded-2xl bg-gold py-3 font-bold text-white transition-all hover:opacity-90 disabled:opacity-60">{sending ? c.sending : c.submit}</button>
                </div>
              </form>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
