import React, { useEffect, useState } from 'react';
import { X, ShieldCheck, CheckCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BookingRequestForm, BookingRequestSource, OPEN_BOOKING_REQUEST_EVENT, REQUEST_COPY, LANGS, RequestErrors,
  bookingRequestMailto, emptyForm, getStoredLang, requestItems, setStoredLang, submitBookingRequest, validateRequest, requestButtonLabel,
} from '../services/bookingRequest';
import { Lang } from '../services/experienceTaxonomy';
import { readTripDraft } from '../services/tripDraft';

// Zero-payment request slide-over (MSJ-419). Only dates, guests, notes and contact details: no account, no card.
export const BookingRequestDrawer: React.FC = () => {
  const [source, setSource] = useState<BookingRequestSource | null>(null);
  const [lang, setLang] = useState<Lang>(getStoredLang);
  const [form, setForm] = useState<BookingRequestForm>(emptyForm);
  const [errors, setErrors] = useState<RequestErrors>({});
  const [reference, setReference] = useState<string | null>(null);

  useEffect(() => {
    const open = (e: Event) => {
      const detail = (e as CustomEvent<BookingRequestSource>).detail;
      if (!detail || !detail.kind) return;
      const draft = readTripDraft();
      setForm({ ...emptyForm(), startDate: draft.startDate ?? '', endDate: draft.endDate ?? '', guests: draft.guests });
      setErrors({});
      setReference(null);
      setLang(getStoredLang());
      setSource(detail);
    };
    window.addEventListener(OPEN_BOOKING_REQUEST_EVENT, open);
    return () => window.removeEventListener(OPEN_BOOKING_REQUEST_EVENT, open);
  }, []);

  const c = REQUEST_COPY[lang];
  const close = () => setSource(null);
  const set = <K extends keyof BookingRequestForm>(k: K, v: BookingRequestForm[K]) => setForm(f => ({ ...f, [k]: v }));
  const changeLang = (l: Lang) => { setLang(l); setStoredLang(l); };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!source) return;
    const found = validateRequest(form);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    const record = submitBookingRequest(source, form, lang);
    setReference(record.id);
    window.location.href = bookingRequestMailto(record);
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

            {reference ? (
              <div className="flex-1 p-6 flex flex-col items-center justify-center text-center gap-3">
                <CheckCircle className="w-14 h-14 text-green-500" />
                <h4 className="text-xl font-serif font-bold text-slate-900">{c.successTitle}</h4>
                <p className="text-sm text-slate-600">{c.successBody}</p>
                <p className="text-xs text-slate-500">{c.reference}: <span className="font-bold text-slate-900">{reference}</span></p>
                <button type="button" onClick={close} className="mt-4 rounded-2xl bg-gold px-6 py-3 font-bold text-white">{c.close}</button>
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
                  <button type="submit" className="w-full rounded-2xl bg-gold py-3 font-bold text-white transition-all hover:opacity-90">{c.submit}</button>
                </div>
              </form>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
