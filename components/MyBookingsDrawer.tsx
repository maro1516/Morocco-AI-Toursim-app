import React, { useEffect, useState } from 'react';
import { X, CheckCircle, Link as LinkIcon } from 'lucide-react';
import { readBookingRequests, getStoredLang, BookingRequestRecord } from '../services/bookingRequest';
import { Lang } from '../services/experienceTaxonomy';
import {
  OPEN_MY_BOOKINGS_EVENT, BOOKING_REQUESTS_CHANGED_EVENT, MY_BOOKINGS_COPY, stepsFor, estimateOnSite,
  buildMagicLink, parseMyBookingsParams, verifyToken,
} from '../services/myBookings';
import { HOST_COPY, buildHostReviewLink, unreadNoticeRequestIds, markNoticesRead } from '../services/hostReview';
import { PASS_COPY, confirmBooking, acceptProposal, declineProposal, buildIcs, icsFileName, mapUrl, whatsappUrl } from '../services/tripPass';

// Booking request tracker (MSJ-420): 3-step stepper per request, estimate paid on site, private link.
export const MyBookingsDrawer: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [records, setRecords] = useState<BookingRequestRecord[]>([]);
  const [lang, setLang] = useState<Lang>(getStoredLang);
  const [notice, setNotice] = useState<'ok' | 'bad' | 'other' | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedHostId, setCopiedHostId] = useState<string | null>(null);
  const [fresh, setFresh] = useState<string[]>([]);

  useEffect(() => {
    const reload = () => { setRecords(readBookingRequests()); setLang(getStoredLang()); };
    const openIt = () => { reload(); setFresh(unreadNoticeRequestIds()); markNoticesRead(); setNotice(null); setOpen(true); };
    reload();
    const params = parseMyBookingsParams(window.location.search);
    if (params.open) {
      const all = readBookingRequests();
      if (params.ref) {
        const found = all.some(r => r.id === params.ref);
        setNotice(!found ? 'other' : verifyToken(params.ref, params.token) ? 'ok' : 'bad');
      }
      setOpen(true);
    }
    window.addEventListener(OPEN_MY_BOOKINGS_EVENT, openIt);
    window.addEventListener(BOOKING_REQUESTS_CHANGED_EVENT, reload);
    window.addEventListener('storage', reload);
    return () => {
      window.removeEventListener(OPEN_MY_BOOKINGS_EVENT, openIt);
      window.removeEventListener(BOOKING_REQUESTS_CHANGED_EVENT, reload);
      window.removeEventListener('storage', reload);
    };
  }, []);

  if (!open) return null;
  const c = MY_BOOKINGS_COPY[lang];
  const hc = HOST_COPY[lang];
  const pc = PASS_COPY[lang];

  const copyHostLink = async (id: string) => {
    const link = buildHostReviewLink(window.location.origin, id);
    try { await navigator.clipboard.writeText(link); } catch { /* clipboard blocked: the link is still created */ }
    setCopiedHostId(id);
  };

  const downloadIcs = (r: BookingRequestRecord) => {
    const blob = new Blob([buildIcs(r)], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = icsFileName(r); a.click();
    URL.revokeObjectURL(url);
  };

  const copyLink = async (id: string) => {
    const link = buildMagicLink(window.location.origin, id);
    try { await navigator.clipboard.writeText(link); } catch { /* clipboard blocked: the link is still created */ }
    setCopiedId(id);
  };

  return (
    <div className="fixed inset-0 z-[70] flex justify-end" dir={lang === 'ar' ? 'rtl' : 'ltr'} role="dialog" aria-modal="true" aria-label={c.title}>
      <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
      <div className="relative w-full max-w-md bg-white h-full overflow-y-auto shadow-2xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold text-slate-900">{c.title}</h2>
          <button type="button" onClick={() => setOpen(false)} aria-label={c.close} className="p-2 text-slate-500 hover:text-slate-900"><X className="w-5 h-5" /></button>
        </div>

        {notice && (
          <p className={`text-xs font-semibold rounded-lg px-3 py-2 mb-4 ${notice === 'ok' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'}`}>
            {notice === 'ok' ? c.noticeOk : notice === 'bad' ? c.noticeBad : c.noticeOtherDevice}
          </p>
        )}

        {records.length === 0 && <p className="text-sm text-slate-500">{c.empty}</p>}

        <ul className="space-y-4">
          {records.map(r => {
            const estimate = estimateOnSite(r);
            return (
              <li key={r.id} className="border border-slate-200 rounded-xl p-4">
                <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
                  <span>{c.reference}: <strong className="text-slate-900">{r.id}</strong></span>
                  <span>{new Date(r.createdAt).toLocaleDateString()}</span>
                </div>

                <ol className="flex items-center gap-2 mb-3" aria-label="progress">
                  {stepsFor(r.status).map(s => (
                    <li key={s.key} className="flex-1 text-center">
                      <div className={`mx-auto mb-1 w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold ${s.state === 'done' ? 'bg-emerald-500 text-white' : s.state === 'current' ? 'bg-gold text-white' : 'bg-slate-200 text-slate-500'}`}>
                        {s.state === 'done' ? <CheckCircle className="w-4 h-4" /> : ''}
                      </div>
                      <span className={`text-[11px] ${s.state === 'todo' ? 'text-slate-400' : 'text-slate-800 font-semibold'}`}>{c.steps[s.key]}</span>
                    </li>
                  ))}
                </ol>

                <p className="text-xs text-slate-500">{c.items}</p>
                <ul className="text-sm text-slate-800 mb-2">
                  {r.items.map(i => <li key={i.id}>{i.name}{i.city ? ` · ${i.city}` : ''}</li>)}
                </ul>
                <p className="text-xs text-slate-600">{c.dates}: {r.form.startDate}{r.form.endDate ? ` → ${r.form.endDate}` : ''} · {c.guests}: {r.form.guests}</p>
                <p className="text-xs text-slate-600 mt-1">{estimate !== null ? `${c.estimate}: ${estimate} MAD` : c.quoted}</p>
                <p className="text-[11px] text-slate-500 mt-1">{c.payOnSite}</p>

                {r.hostResponse && (
                  <div className="mt-3 rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs text-slate-700">
                    <p className="font-bold text-slate-900">
                      {fresh.includes(r.id) && <span className="mr-2 rounded-full bg-gold text-white px-2 py-0.5 text-[10px]">{hc.newReply}</span>}
                      {r.hostResponse.type === 'approved' ? hc.replyApproved : hc.replyProposed}
                    </p>
                    {r.hostResponse.type === 'approved' && r.hostResponse.note && <p className="mt-1">{hc.hostNote}: {r.hostResponse.note}</p>}
                    {r.hostResponse.type === 'time_proposed' && (
                      <>
                        <p className="mt-1">{hc.proposedDates}: {r.hostResponse.startDate}{r.hostResponse.endDate ? ` → ${r.hostResponse.endDate}` : ''}</p>
                        {r.hostResponse.reason && <p>{hc.proposedReason}: {r.hostResponse.reason}</p>}
                      </>
                    )}
                  </div>
                )}

                {r.status === 'approved' && (
                  <button type="button" onClick={() => confirmBooking(r.id)} className="mt-3 w-full rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm py-3">
                    {pc.confirmCta}
                  </button>
                )}

                {r.status === 'time_proposed' && (
                  <div className="mt-3 flex flex-col gap-2">
                    <button type="button" onClick={() => acceptProposal(r.id)} className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm py-3">{pc.acceptCta}</button>
                    <button type="button" onClick={() => declineProposal(r.id)} className="w-full rounded-xl border border-slate-300 text-slate-700 font-bold text-sm py-2">{pc.declineCta}</button>
                  </div>
                )}

                {r.status === 'declined' && <p className="mt-3 text-xs font-semibold text-slate-600">{pc.declined}</p>}

                {r.status === 'confirmed' && (
                  <div className="mt-3 rounded-xl border-2 border-emerald-500 bg-emerald-50 p-3" aria-label={pc.passTitle}>
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-extrabold text-emerald-800">{pc.passTitle}</p>
                      <span className="rounded-full bg-emerald-600 text-white px-2 py-0.5 text-[10px] font-bold">{pc.confirmedBadge}</span>
                    </div>
                    <p className="text-xs text-slate-700 mt-1">{r.items.map(i => i.name).join(', ')}</p>
                    <p className="text-xs text-slate-700">{c.dates}: {r.form.startDate}{r.form.endDate ? ` → ${r.form.endDate}` : ''} · {c.guests}: {r.form.guests}</p>
                    <p className="text-[11px] text-slate-600 mt-1">{pc.payOnSite}</p>
                    <div className="mt-2 flex flex-wrap gap-3 text-xs font-bold">
                      <a href={mapUrl(r)} target="_blank" rel="noopener noreferrer" className="text-emerald-800 hover:underline">{pc.map}</a>
                      <a href={whatsappUrl(r, lang)} target="_blank" rel="noopener noreferrer" className="text-emerald-800 hover:underline">{pc.whatsapp}</a>
                      <button type="button" onClick={() => downloadIcs(r)} className="text-emerald-800 hover:underline">{pc.calendar}</button>
                    </div>
                  </div>
                )}

                {r.status === 'pending' && (
                  <div className="mt-3">
                    <button type="button" onClick={() => copyHostLink(r.id)} className="text-xs font-bold text-slate-700 hover:underline">
                      {copiedHostId === r.id ? hc.hostLinkCopied : hc.copyHostLink}
                    </button>
                    <p className="text-[11px] text-slate-500">{hc.hostLinkHint}</p>
                  </div>
                )}

                <button type="button" onClick={() => copyLink(r.id)} className="mt-3 inline-flex items-center gap-2 text-xs font-bold text-gold hover:underline">
                  <LinkIcon className="w-3.5 h-3.5" />{copiedId === r.id ? c.copied : c.copyLink}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
};
