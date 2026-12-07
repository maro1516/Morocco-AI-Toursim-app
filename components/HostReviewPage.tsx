import React, { useEffect, useState } from 'react';
import { CheckCircle, X } from 'lucide-react';
import { readBookingRequests, getStoredLang, setStoredLang, LANGS, BookingRequestRecord } from '../services/bookingRequest';
import { Lang } from '../services/experienceTaxonomy';
import {
  HOST_COPY, parseHostReviewParams, verifyHostToken, approveAvailability, proposeNewTime, validateProposal,
  ProposalErrors, ProposalForm, HostActionError,
} from '../services/hostReview';

type View = 'review' | 'propose' | 'done-approved' | 'done-proposed';

// Host approval page (MSJ-421), opened from /partner/review?ref=...&token=...
export const HostReviewPage: React.FC = () => {
  const [params] = useState(() =>
    typeof window === 'undefined' ? { open: false } : parseHostReviewParams(window.location.pathname, window.location.search));
  const [lang, setLang] = useState<Lang>(getStoredLang);
  const [record, setRecord] = useState<BookingRequestRecord | null>(null);
  const [problem, setProblem] = useState<HostActionError | null>(null);
  const [view, setView] = useState<View>('review');
  const [note, setNote] = useState('');
  const [form, setForm] = useState<ProposalForm>({ startDate: '', endDate: '', reason: '' });
  const [errors, setErrors] = useState<ProposalErrors>({});
  const [visible, setVisible] = useState(true);
  const ref = params.ref ?? '';
  const token = params.token;

  useEffect(() => {
    if (!params.open) return;
    if (!verifyHostToken(ref, token)) { setProblem('invalid_token'); return; }
    const found = readBookingRequests().find(r => r.id === ref);
    if (!found) { setProblem('not_found'); return; }
    if (found.status === 'confirmed') setProblem('closed');
    setRecord(found);
  }, [params, ref, token]);

  if (!params.open || !visible) return null;
  const c = HOST_COPY[lang];
  const rtl = lang === 'ar';
  const problemText = problem === 'invalid_token' ? c.invalid : problem === 'not_found' ? c.notFound : problem === 'closed' ? c.closed : null;

  const approve = () => {
    const res = approveAvailability(ref, token, note);
    if (res.ok) { setRecord(res.record); setView('done-approved'); } else setProblem(res.error);
  };
  const propose = () => {
    const e = validateProposal(form);
    setErrors(e);
    if (Object.keys(e).length > 0) return;
    const res = proposeNewTime(ref, token, form);
    if (res.ok) { setRecord(res.record); setView('done-proposed'); } else setProblem(res.error);
  };
  const err = (k: keyof ProposalForm) => errors[k] ? <p className="text-xs text-red-600 mt-1">{c.errors[errors[k]!]}</p> : null;
  const field = 'w-full border border-slate-200 rounded-lg px-3 py-2 text-sm';

  return (
    <div className="fixed inset-0 z-[100] bg-white overflow-y-auto" dir={rtl ? 'rtl' : 'ltr'}>
      <div className="max-w-xl mx-auto p-6">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-xl font-bold text-slate-900">{c.title}</h1>
          <button type="button" aria-label="close" onClick={() => setVisible(false)}><X className="w-5 h-5" /></button>
        </div>
        <div className="flex items-center gap-2 mb-4 text-xs" role="group" aria-label={c.language}>
          {LANGS.map(l => (
            <button key={l.id} type="button" onClick={() => { setLang(l.id); setStoredLang(l.id); }}
              className={`px-2 py-1 rounded-full border ${lang === l.id ? 'bg-slate-900 text-white' : 'border-slate-300 text-slate-600'}`}>{l.label}</button>
          ))}
        </div>
        <p className="text-sm text-slate-600 mb-4">{c.subtitle}</p>

        {problemText && <p className="text-sm font-semibold rounded-lg px-3 py-2 mb-4 bg-amber-50 text-amber-800">{problemText}</p>}

        {record && (view === 'review' || view === 'propose') && (
          <div className="border border-slate-200 rounded-xl p-4 mb-4 text-sm text-slate-800">
            <p className="text-xs text-slate-500 mb-1">{c.request}: <strong className="text-slate-900">{record.id}</strong></p>
            <ul className="mb-2">{record.items.map(i => <li key={i.id}>{i.name}{i.city ? ` · ${i.city}` : ''}</li>)}</ul>
            <p>{c.traveler}: {record.form.fullName}</p>
            <p>{c.dates}: {record.form.startDate}{record.form.endDate ? ` → ${record.form.endDate}` : ''}</p>
            <p>{c.guests}: {record.form.guests}</p>
            <p>{c.notes}: {record.form.notes || c.noNotes}</p>
          </div>
        )}

        {record && !problem && view === 'review' && (
          <div className="space-y-3">
            <label className="block text-sm font-semibold text-slate-800">{c.meetingNote}
              <textarea value={note} onChange={e => setNote(e.target.value)} placeholder={c.meetingHint} rows={3} className={field + ' mt-1 font-normal'} />
            </label>
            <button type="button" onClick={approve} className="w-full bg-emerald-600 text-white font-bold rounded-lg py-3">{c.approve}</button>
            <button type="button" onClick={() => setView('propose')} className="w-full border border-slate-300 text-slate-800 font-bold rounded-lg py-3">{c.propose}</button>
          </div>
        )}

        {record && !problem && view === 'propose' && (
          <div className="space-y-3">
            <h2 className="font-bold text-slate-900">{c.proposeTitle}</h2>
            <label className="block text-sm font-semibold">{c.newStart}
              <input type="date" value={form.startDate} onChange={e => setForm({ ...form, startDate: e.target.value })} className={field + ' mt-1 font-normal'} />
              {err('startDate')}
            </label>
            <label className="block text-sm font-semibold">{c.newEnd}
              <input type="date" value={form.endDate} onChange={e => setForm({ ...form, endDate: e.target.value })} className={field + ' mt-1 font-normal'} />
              {err('endDate')}
            </label>
            <label className="block text-sm font-semibold">{c.reason}
              <textarea value={form.reason} onChange={e => setForm({ ...form, reason: e.target.value })} placeholder={c.reasonHint} rows={3} className={field + ' mt-1 font-normal'} />
              {err('reason')}
            </label>
            <button type="button" onClick={propose} className="w-full bg-gold text-white font-bold rounded-lg py-3">{c.send}</button>
            <button type="button" onClick={() => setView('review')} className="w-full text-sm text-slate-600 py-2">{c.back}</button>
          </div>
        )}

        {(view === 'done-approved' || view === 'done-proposed') && (
          <div className="flex items-start gap-3 rounded-xl bg-emerald-50 text-emerald-800 p-4">
            <CheckCircle className="w-6 h-6 shrink-0" />
            <p className="text-sm font-semibold">{view === 'done-approved' ? c.doneApproved : c.doneProposed}</p>
          </div>
        )}
      </div>
    </div>
  );
};
