import React, { useEffect, useRef, useState } from 'react';
import { X, CheckCircle, Link as LinkIcon } from 'lucide-react';
import { readBookingRequests, getStoredLang, copyLang, RequestLang, BookingRequestRecord, writeBookingRecords } from '../services/bookingRequest';
import { Lang } from '../services/experienceTaxonomy';
import { BookingLifecycleCard } from './BookingLifecycleCard';
import { CryptoPayButton } from './CryptoPayButton';
import {
  OPEN_MY_BOOKINGS_EVENT, BOOKING_REQUESTS_CHANGED_EVENT, MY_BOOKINGS_COPY, stepsFor, estimateOnSite,
  buildMagicLink, parseMyBookingsParams, verifyToken, fetchServerStatuses,
} from '../services/myBookings';

// Booking request tracker (MSJ-420): 3-step stepper per request, estimate paid on site, private link.
export const MyBookingsDrawer: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [records, setRecords] = useState<BookingRequestRecord[]>([]);
  const [lang, setLang] = useState<RequestLang>(getStoredLang);
  const [notice, setNotice] = useState<'ok' | 'bad' | 'other' | 'offline' | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const refreshRef = useRef<() => void>(() => {});

  useEffect(() => {
    const reload = () => { setRecords(readBookingRequests()); setLang(getStoredLang()); };
    // MSJ-411: refresh statuses from the server; requests opened from a private link are saved on this device too.
    const refresh = async (linkToken?: string) => {
      const local = readBookingRequests();
      const hasServer = !!linkToken || local.some(r => r.token);
      if (!hasServer) return;
      const result = await fetchServerStatuses(local, linkToken, copyLang(getStoredLang()));
      if (!result) { setNotice(n => n ?? 'offline'); return; }
      writeBookingRecords(result.records);
      setRecords(readBookingRequests());
      if (linkToken) setNotice(result.linkFound ? 'ok' : 'bad');
    };
    const openIt = () => { reload(); setNotice(null); setOpen(true); void refresh(); };
    refreshRef.current = () => { void refresh(); };
    reload();
    const params = parseMyBookingsParams(window.location.search, window.location.pathname);
    if (params.open) {
      const all = readBookingRequests();
      if (params.server) {
        if (params.token) void refresh(params.token); else setNotice('bad');
      } else {
        if (params.ref) {
          const found = all.some(r => r.id === params.ref);
          setNotice(!found ? 'other' : verifyToken(params.ref, params.token) ? 'ok' : 'bad');
        }
        void refresh();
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
  const c = MY_BOOKINGS_COPY[copyLang(lang)];

  const copyLink = async (id: string, token?: string) => {
    const link = buildMagicLink(window.location.origin, id, token);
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
            {notice === 'ok' ? c.noticeOk : notice === 'bad' ? c.noticeBad : notice === 'offline' ? c.noticeOffline : c.noticeOtherDevice}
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

                <p className="text-xs font-bold text-slate-800 mb-2" data-testid="booking-status">{c.status[r.status] ?? r.status}</p>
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
                {r.proposedStart && (
                  <p className="text-xs text-slate-800 mt-1">{c.proposedDates}: {r.proposedStart}{r.proposedEnd ? ` → ${r.proposedEnd}` : ''}</p>
                )}
                {r.hostNote && <p className="text-xs text-slate-800 mt-1 rounded-lg bg-slate-50 p-2">{c.hostNote}: {r.hostNote}</p>}
                <p className="text-xs text-slate-600 mt-1">{estimate !== null ? `${c.estimate}: ${estimate} MAD` : c.quoted}</p>
                <p className="text-[11px] text-slate-500 mt-1">{c.payOnSite}</p>

                {r.token && <BookingLifecycleCard record={r} lang={copyLang(lang)} onChanged={() => refreshRef.current()} />}
                {r.token && <CryptoPayButton token={r.token} refId={r.id} lang={copyLang(lang)} />}

                <button type="button" onClick={() => copyLink(r.id, r.token)} className="mt-3 inline-flex items-center gap-2 text-xs font-bold text-gold hover:underline">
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
