import React from 'react';
import { Check, Lock } from 'lucide-react';
import { useI18n, type Key } from '../services/i18n';
import { RANKS, type Missing, type RankId } from '../services/explorer';
import type { ExplorerData } from '../hooks/useExplorerData';

// MSJ-355 (epic MSJ-354): Explorer rank with a progress ring, on top of the profile.
// Only the visitor's own stamps feed it (see useExplorerData). No leaderboard, no other users.

const RING = 132;
const STROKE = 9;
const R = (RING - STROKE) / 2;
const CIRC = 2 * Math.PI * R;

/** Zellige-style eight-pointed star (two squares, one turned 45°) with an inner rosette; tier = how many points are lit. */
const Badge: React.FC<{ tier: number; size?: number }> = ({ tier, size = 84 }) => {
  const fill = tier <= 0 ? '#F1EDE3' : tier >= 5 ? '#0F4C3A' : '#F6F3ED';
  const stroke = tier <= 0 ? '#94A3B8' : tier >= 5 ? '#C8A25A' : '#8C6A1C';
  const inner = tier <= 0 ? '#CBD5E1' : tier >= 5 ? '#C8A25A' : '#0F4C3A';
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <g fill={fill} stroke={stroke} strokeWidth="3" strokeLinejoin="round">
        <rect x="18" y="18" width="64" height="64" />
        <rect x="18" y="18" width="64" height="64" transform="rotate(45 50 50)" />
      </g>
      <circle cx="50" cy="50" r="19" fill="none" stroke={inner} strokeWidth="2.5" />
      {/* one petal per rank earned, so the badge grows with the rank */}
      {RANKS.map((_, i) => {
        const a = (i * 2 * Math.PI) / 5 - Math.PI / 2;
        const lit = i < tier;
        return <circle key={i} cx={50 + 11 * Math.cos(a)} cy={50 + 11 * Math.sin(a)} r="4" fill={lit ? inner : 'none'} stroke={inner} strokeWidth="1.5" />;
      })}
    </svg>
  );
};

const HINT: Record<Missing, Key> = { regions: 'explorer.hint.regions', mountain: 'explorer.hint.mountain', desert: 'explorer.hint.desert' };

export const ExplorerRank: React.FC<{ data: ExplorerData }> = ({ data }) => {
  const { t } = useI18n();
  const { rank: r, status, citiesReady } = data;
  const rankName = (id: RankId) => t(`explorer.rank.${id}` as Key);
  const tier = r.rank ? RANKS.indexOf(r.rank) + 1 : 0;
  const pct = Math.round(r.progress * 100);
  const loading = status === 'loading' || !citiesReady;
  const started = r.rank !== null;

  const nextLine = r.next
    ? (r.stampsToNext === 1 ? t('explorer.next.one', { rank: rankName(r.next) }) : t('explorer.next.many', { n: String(r.stampsToNext), rank: rankName(r.next) }))
    : t('explorer.top');
  const ringLabel = r.next ? t('explorer.progress', { rank: rankName(r.next), pct: String(pct) }) : t('explorer.progressTop');

  return (
    <section aria-labelledby="explorer-title" aria-busy={loading} className="rounded-3xl bg-white border border-slate-100 shadow-sm p-5 sm:p-6">
      <h2 id="explorer-title" className="text-xs font-bold uppercase tracking-widest text-gold-deep">{t('explorer.title')}</h2>

      {loading ? (
        <p role="status" className="mt-3 text-sm text-slate-600">{t('explorer.loading')}</p>
      ) : (
        <div className="mt-3 flex flex-col sm:flex-row sm:items-center gap-5">
          <div
            role="progressbar" aria-label={ringLabel} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-valuetext={ringLabel}
            className="relative shrink-0 self-center sm:self-auto" style={{ width: RING, height: RING }}
          >
            {/* The ring fills clockwise in LTR and counter-clockwise in RTL (rtl:-scale-x-100). */}
            <svg width={RING} height={RING} viewBox={`0 0 ${RING} ${RING}`} className="absolute inset-0 -rotate-90 rtl:-scale-x-100 rtl:rotate-90" aria-hidden="true" focusable="false">
              <circle cx={RING / 2} cy={RING / 2} r={R} fill="none" stroke="#E7E1D2" strokeWidth={STROKE} />
              <circle
                cx={RING / 2} cy={RING / 2} r={R} fill="none" stroke="#7D5E17" strokeWidth={STROKE} strokeLinecap="round"
                strokeDasharray={CIRC} strokeDashoffset={CIRC * (1 - r.progress)}
                className="motion-safe:transition-[stroke-dashoffset] motion-safe:duration-700 motion-safe:ease-out"
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center"><Badge tier={tier} /></div>
          </div>

          <div className="min-w-0">
            {started ? (
              <>
                <p className="text-sm text-slate-600">{t('explorer.state.current')}</p>
                <p className="text-2xl md:text-3xl font-serif font-bold text-cedar leading-tight">{rankName(r.rank!)}</p>
              </>
            ) : (
              <>
                <p className="text-2xl font-serif font-bold text-slate-900 leading-tight">{t('explorer.start.title')}</p>
                <p className="mt-1 text-sm text-slate-600">{t('explorer.start.body')}</p>
              </>
            )}
            <p className="mt-2 text-base font-bold text-gold-deep">
              {nextLine}
              <span className="sr-only"> ({ringLabel})</span>
            </p>
            {r.missing.length > 0 && started && (
              <ul className="mt-1 text-sm text-slate-600 list-disc ps-5">
                {r.missing.map((m) => <li key={m}>{t(HINT[m])}</li>)}
              </ul>
            )}
            {status === 'error' && <p role="status" className="mt-2 text-sm text-slate-700">{t('explorer.error')}</p>}
          </div>
        </div>
      )}

      {!loading && (
        <>
          <h3 className="mt-5 text-sm font-bold text-slate-900">{t('explorer.ladder')}</h3>
          <ol className="mt-2 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            {RANKS.map((id, i) => {
              const reached = i + 1 <= tier;
              const current = i + 1 === tier;
              const isNext = r.next === id;
              const state = current ? t('explorer.state.current') : reached ? t('explorer.state.reached') : isNext ? t('explorer.state.next') : t('explorer.state.locked');
              return (
                <li
                  key={id} aria-current={current ? 'step' : undefined}
                  className={`inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-full leading-tight last:col-span-2 sm:last:col-span-1 border text-sm font-semibold ${current ? 'bg-cedar text-white border-cedar' : reached ? 'bg-ivoire text-cedar border-gold' : isNext ? 'bg-white text-slate-800 border-slate-400 border-dashed' : 'bg-slate-50 text-slate-600 border-slate-200'}`}
                >
                  {reached ? <Check size={16} aria-hidden="true" /> : <Lock size={14} aria-hidden="true" />}
                  <span>{rankName(id)}</span>
                  <span className="sr-only">: {state}</span>
                </li>
              );
            })}
          </ol>
        </>
      )}
    </section>
  );
};
