import React, { useState } from 'react';
import { CalendarPlus, MapPin, MessageCircle, Star, BadgeCheck } from 'lucide-react';
import type { BookingRequestRecord } from '../services/bookingRequest';
import type { Lang } from '../services/experienceTaxonomy';
import {
  LIFECYCLE_COPY, TravelerAction, buildIcs, canRate, crossSells, mapUrl, rateBooking, travelerActions, travelerRespond, whatsappUrl,
} from '../services/bookingLifecycle';
import { slugify } from '../services/slug';
import { requestCancellation } from '../services/bookingRequest';
import { cancellationText } from '../services/offerTerms';

// MSJ-412: traveller answers (confirm, accept new dates, cancel), Digital Trip Pass, cross-sells and post-trip rating,
// shown inside a My Bookings card. Every action goes to the server; onChanged reloads the statuses.
export const BookingLifecycleCard: React.FC<{ record: BookingRequestRecord; lang: Lang; onChanged: () => void }> = ({ record: r, lang, onChanged }) => {
  const c = LIFECYCLE_COPY[lang];
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState('');
  const [rated, setRated] = useState(false);

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true); setError(null);
    try { await fn(); onChanged(); } catch (e) { setError(c.failed.replace('{msg}', e instanceof Error ? e.message : String(e))); } finally { setBusy(false); }
  };
  const act = (a: TravelerAction) => run(() => travelerRespond(r.token!, a));
  const label: Record<TravelerAction, string> = { confirm: c.confirm, accept_time: c.acceptTime, decline_time: c.declineTime, cancel: c.cancel };
  const actions = travelerActions(r);

  const downloadIcs = () => {
    const url = URL.createObjectURL(new Blob([buildIcs(r)], { type: 'text/calendar' }));
    const a = document.createElement('a');
    a.href = url; a.download = `trip-pass-${r.id}.ics`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const sells = r.status === 'confirmed' ? crossSells(r) : [];
  const city = r.items.find(i => i.city)?.city;
  const terms = requestCancellation(r.items);

  return (
    <div className="mt-3 space-y-3">
      {actions.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {actions.map(a => (
            <button key={a} type="button" disabled={busy} onClick={() => act(a)}
              className={`rounded-xl px-3 py-2 text-xs font-bold disabled:opacity-60 ${a === 'confirm' || a === 'accept_time' ? 'bg-gold text-white' : 'border border-slate-300 text-slate-700'}`}>
              {busy ? c.working : label[a]}
            </button>
          ))}
        </div>
      )}

      {r.status === 'confirmed' && (
        <section className="rounded-xl border-2 border-emerald-500 p-3" data-testid="trip-pass">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">{c.passTitle}</h3>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500 px-2 py-0.5 text-[11px] font-bold text-white"><BadgeCheck className="w-3.5 h-3.5" />{c.confirmedBadge}</span>
          </div>
          {r.meetingPoint && <p className="mt-1 text-xs text-slate-800">{c.meetingPoint}: {r.meetingPoint}</p>}
          {terms.known && <p className="mt-1 text-xs text-slate-800" data-pass-cancellation>{cancellationText(terms.policy, lang)}</p>}
          <p className="mt-1 text-[11px] text-slate-500">{c.payOnSite}</p>
          <div className="mt-2 flex flex-wrap gap-3 text-xs font-bold text-gold">
            <a href={mapUrl(r)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:underline"><MapPin className="w-3.5 h-3.5" />{c.map}</a>
            <a href={whatsappUrl(r, c.whatsappMessage)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:underline"><MessageCircle className="w-3.5 h-3.5" />{c.whatsapp}</a>
            <button type="button" onClick={downloadIcs} className="inline-flex items-center gap-1 hover:underline"><CalendarPlus className="w-3.5 h-3.5" />{c.calendar}</button>
          </div>
        </section>
      )}

      {sells.length > 0 && city && (
        <section>
          <p className="text-xs font-bold text-slate-500">{c.alsoInCity.replace('{city}', city)}</p>
          <ul className="mt-1 grid grid-cols-2 gap-2">
            {sells.map(s => (
              <li key={s.id} className="rounded-lg border border-slate-200 p-2 text-xs">
                <p className="font-semibold text-slate-800 line-clamp-2">{s.title}</p>
                <a href={`/experiences?city=${slugify(city)}`} className="mt-1 inline-block font-bold text-gold hover:underline">{c.see}</a>
              </li>
            ))}
          </ul>
        </section>
      )}

      {(canRate(r) && !rated) && (
        <section className="rounded-xl bg-slate-50 p-3" data-testid="rate-card">
          <h3 className="text-sm font-bold text-slate-900">{c.rateTitle}</h3>
          <p className="text-xs text-slate-600">{c.rateBody}</p>
          <div className="mt-2 flex gap-1" role="radiogroup" aria-label={c.rateTitle}>
            {[1, 2, 3, 4, 5].map(n => (
              <button key={n} type="button" role="radio" aria-checked={stars === n} aria-label={c.stars.replace('{n}', String(n))} onClick={() => setStars(n)}>
                <Star className={`w-6 h-6 ${n <= stars ? 'fill-gold text-gold' : 'text-slate-300'}`} />
              </button>
            ))}
          </div>
          <textarea rows={2} maxLength={1000} value={comment} onChange={e => setComment(e.target.value)} placeholder={c.rateComment}
            className="mt-2 w-full rounded-lg border border-slate-200 px-2 py-1 text-xs" />
          <button type="button" disabled={busy || stars === 0} onClick={() => run(async () => { await rateBooking(r.token!, stars, comment); setRated(true); })}
            className="mt-2 rounded-xl bg-gold px-3 py-2 text-xs font-bold text-white disabled:opacity-60">{busy ? c.working : c.rateSend}</button>
        </section>
      )}
      {(rated || r.rated) && r.status === 'confirmed' && <p className="text-xs font-semibold text-emerald-700">{c.rateThanks}</p>}

      {error && <p role="alert" className="rounded-lg bg-red-50 p-2 text-xs font-bold text-red-700">{error}</p>}
    </div>
  );
};
