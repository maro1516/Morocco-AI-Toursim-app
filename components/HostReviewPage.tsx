import React, { useEffect, useState } from 'react';
import { X, Link as LinkIcon } from 'lucide-react';
import { getStoredLang, LANGS, setStoredLang, RequestLang, copyLang } from '../services/bookingRequest';
import type { Lang } from '../services/experienceTaxonomy';
import { MY_BOOKINGS_COPY } from '../services/myBookings';
import { CryptoPaymentAdminPanel } from './CryptoPaymentAdminPanel';
import { CryptoQuotePanel } from './CryptoQuotePanel';
import {
  HostAction, HostAnswer, HostView, LIFECYCLE_COPY, PendingRow, hostRespond, hostReviewLink, issueHostToken, loadHostView, loadPending,
  parseHostReviewParams, validateHostAnswer,
} from '../services/bookingLifecycle';

// MSJ-421: host / concierge answer page at /partner/review.
//   ?token=…  the host's private link (one request, no account needed)
//   no token  admin console: requests waiting for an answer, copy a host link or answer directly (server checks admin).
export const HostReviewPage: React.FC = () => {
  const [params] = useState(() => parseHostReviewParams(window.location.pathname, window.location.search));
  const [lang, setLang] = useState<RequestLang>(getStoredLang);
  const [view, setView] = useState<HostView | null>(null);
  const [by, setBy] = useState<{ token?: string; ref?: string }>({ token: params.token });
  const [pending, setPending] = useState<PendingRow[] | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'bad' | 'adminOnly' | 'done'>('loading');
  const [action, setAction] = useState<HostAction>('approve');
  const [answer, setAnswer] = useState<HostAnswer>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [shownLink, setShownLink] = useState<{ ref: string; link: string } | null>(null);
  const c = LIFECYCLE_COPY[copyLang(lang)].host;
  const statusLabel = MY_BOOKINGS_COPY[copyLang(lang)].status;

  const loadOne = async (target: { token?: string; ref?: string }) => {
    setState('loading'); setError(null); setAnswer({}); setAction('approve');
    try {
      const v = await loadHostView(target);
      setBy(target); setView(v); setState(v ? 'ready' : 'bad');
    } catch { setState('bad'); }
  };
  const loadList = async () => {
    setState('loading'); setView(null); setBy({});
    try { setPending(await loadPending()); setState('ready'); } catch { setState('adminOnly'); }
  };

  useEffect(() => {
    if (!params.open) return;
    if (params.token) void loadOne({ token: params.token }); else void loadList();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!params.open) return null;
  const changeLang = (l: RequestLang) => { setLang(l); setStoredLang(l); };
  const close = () => { window.location.href = '/'; };

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const bad = validateHostAnswer(action, answer);
    if (bad) { setError(bad === 'reason' ? c.errReason : c.errDate); return; }
    setBusy(true); setError(null);
    try { await hostRespond(by, action, answer); setState('done'); }
    catch (err) { setError(err instanceof Error ? err.message : String(err)); }
    finally { setBusy(false); }
  };
  const copyHostLink = async (ref: string) => {
    try {
      const link = hostReviewLink(window.location.origin, await issueHostToken(ref));
      try { await navigator.clipboard.writeText(link); } catch { /* clipboard blocked: the link is shown below */ }
      setCopied(ref); setShownLink({ ref, link });
    } catch (err) { setError(err instanceof Error ? err.message : String(err)); }
  };

  const field = 'mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-normal text-slate-700';
  const set = (k: keyof HostAnswer, v: string) => setAnswer(a => ({ ...a, [k]: v }));

  return (
    <div className="fixed inset-0 z-[120] overflow-y-auto bg-white" dir={lang === 'ar' ? 'rtl' : 'ltr'} role="dialog" aria-modal="true" aria-label={c.title}>
      <div className="mx-auto max-w-lg p-5">
        <div className="mb-4 flex items-center justify-between gap-2">
          <h1 className="text-xl font-serif font-bold text-slate-900">{by.token || view ? c.title : c.adminTitle}</h1>
          <div className="flex items-center gap-2">
            <div role="group" className="flex rounded-full border border-slate-200 p-0.5">
              {LANGS.map(l => (
                <button key={l.id} type="button" aria-pressed={lang === l.id} onClick={() => changeLang(l.id)}
                  className={`rounded-full px-2 py-1 text-[10px] font-bold ${lang === l.id ? 'bg-gold text-white' : 'text-slate-500'}`}>{l.label}</button>
              ))}
            </div>
            <button type="button" onClick={close} aria-label={MY_BOOKINGS_COPY[copyLang(lang)].close} className="p-2 text-slate-500"><X className="w-5 h-5" /></button>
          </div>
        </div>

        {state === 'loading' && <p className="text-sm text-slate-500">{LIFECYCLE_COPY[copyLang(lang)].working}</p>}
        {state === 'bad' && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{c.badLink}</p>}
        {state === 'adminOnly' && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{c.adminOnly}</p>}
        {state === 'done' && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm font-semibold text-emerald-700">{c.done}</p>}

        {state === 'ready' && !view && pending && (
          pending.length === 0 ? <p className="text-sm text-slate-500">{c.empty}</p> : (
            <ul className="space-y-3">
              {pending.map(p => (
                <li key={p.ref} className="rounded-xl border border-slate-200 p-3 text-sm">
                  <p className="text-xs text-slate-500">{p.ref} · {statusLabel[p.status] ?? p.status}</p>
                  <p className="font-semibold text-slate-900">{p.items.map(i => i.name).join(', ')}</p>
                  <p className="text-xs text-slate-600">{p.start_date}{p.end_date ? ` → ${p.end_date}` : ''} · {p.guests} · {p.first_name}</p>
                  <div className="mt-2 flex gap-3 text-xs font-bold text-gold">
                    <button type="button" onClick={() => loadOne({ ref: p.ref })} className="hover:underline">{c.answerHere}</button>
                    <button type="button" onClick={() => copyHostLink(p.ref)} className="inline-flex items-center gap-1 hover:underline">
                      <LinkIcon className="w-3.5 h-3.5" />{copied === p.ref ? c.copied : c.copyHostLink}
                    </button>
                  </div>
                  {shownLink?.ref === p.ref && <p className="mt-1 break-all font-mono text-[11px] text-slate-700" data-testid="host-link">{shownLink.link}</p>}
                </li>
              ))}
            </ul>
          )
        )}
        {state === 'ready' && !view && pending && <CryptoPaymentAdminPanel lang={copyLang(lang)} />}

        {state === 'ready' && view && (
          <>
            <section className="rounded-2xl bg-slate-50 p-4 text-sm">
              <p className="text-xs text-slate-500">{view.ref} · {statusLabel[view.status] ?? view.status}</p>
              <p className="font-bold text-slate-900">{view.items.map(i => i.city ? `${i.name} (${i.city})` : i.name).join(', ')}</p>
              <p className="text-slate-700">{view.start_date}{view.end_date ? ` → ${view.end_date}` : ''} · {view.guests}</p>
              <p className="text-slate-700">{c.traveller}: {view.first_name}</p>
              {view.notes && <p className="mt-1 text-slate-700">{c.notes}: {view.notes}</p>}
            </section>
            {!['requested', 'time_proposed'].includes(view.status) ? (
              <>
                <p className="mt-4 rounded-lg bg-slate-100 p-3 text-sm text-slate-700">{c.alreadyAnswered.replace('{status}', statusLabel[view.status] ?? view.status)}</p>
                {['approved', 'confirmed'].includes(view.status) && <CryptoQuotePanel by={by} lang={copyLang(lang)} />}
              </>
            ) : (
              <form onSubmit={send} noValidate className="mt-4 space-y-3">
                <div role="radiogroup" className="grid grid-cols-3 gap-2">
                  {(['approve', 'propose', 'decline'] as HostAction[]).map(a => (
                    <button key={a} type="button" role="radio" aria-checked={action === a} onClick={() => { setAction(a); setError(null); }}
                      className={`rounded-xl px-2 py-2 text-xs font-bold ${action === a ? 'bg-gold text-white' : 'border border-slate-300 text-slate-700'}`}>{c[a]}</button>
                  ))}
                </div>
                {action === 'propose' && (
                  <div className="grid grid-cols-2 gap-3">
                    <label className="text-xs font-bold text-slate-500">{c.newStart}<input type="date" className={field} value={answer.proposedStart ?? ''} onChange={e => set('proposedStart', e.target.value)} /></label>
                    <label className="text-xs font-bold text-slate-500">{c.newEnd}<input type="date" className={field} min={answer.proposedStart} value={answer.proposedEnd ?? ''} onChange={e => set('proposedEnd', e.target.value)} /></label>
                  </div>
                )}
                <label className="block text-xs font-bold text-slate-500">{action === 'approve' ? c.note : c.reasonNote}
                  <textarea rows={3} maxLength={500} className={field} value={answer.note ?? ''} onChange={e => set('note', e.target.value)} />
                </label>
                {action === 'approve' && (
                  <label className="block text-xs font-bold text-slate-500">{c.meetingPoint}
                    <input type="text" maxLength={200} className={field} value={answer.meetingPoint ?? ''} onChange={e => set('meetingPoint', e.target.value)} />
                  </label>
                )}
                {action !== 'decline' && (
                  <label className="block text-xs font-bold text-slate-500">{c.whatsapp}
                    <input type="tel" className={field} value={answer.whatsapp ?? ''} onChange={e => set('whatsapp', e.target.value)} />
                  </label>
                )}
                {error && <p role="alert" className="rounded-lg bg-red-50 p-2 text-xs font-bold text-red-700">{error}</p>}
                <button type="submit" disabled={busy} className="w-full rounded-2xl bg-gold py-3 font-bold text-white disabled:opacity-60">{c.send}</button>
              </form>
            )}
            {!by.token && pending && <button type="button" onClick={loadList} className="mt-4 text-xs font-bold text-gold hover:underline">{c.back}</button>}
          </>
        )}
        {error && state !== 'ready' && <p role="alert" className="mt-3 rounded-lg bg-red-50 p-2 text-xs font-bold text-red-700">{error}</p>}
      </div>
    </div>
  );
};
