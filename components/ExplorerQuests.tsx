import React from 'react';
import { Check, Circle } from 'lucide-react';
import { useI18n, type Key } from '../services/i18n';
import { useCities } from '../services/cityService';
import { citySlug } from '../services/slug';
import { computeQuests, QUESTS, type QuestId, type QuestProgress } from '../services/quests';
import type { ExplorerData } from '../hooks/useExplorerData';

// MSJ-356 (epic MSJ-354): Moroccan quests on the profile, between the rank and the passport.
// Progress comes only from the visitor's own saves and Sahara pack (computeQuests). No leaderboard, nothing invented.

const EMOJI: Record<QuestId, string> = { 'blue-pearl': '🔵', imperial: '🏰', dunes: '🐪', atlantic: '🌊', 'high-atlas': '🏔️' };

/** Same in-app navigation as the map link (ExploreMap): a real href that works with a new tab, pushState otherwise. */
function go(e: React.MouseEvent<HTMLAnchorElement>, path: string) {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  window.history.pushState(null, '', path);
  window.dispatchEvent(new PopStateEvent('popstate'));
  window.scrollTo(0, 0);
}

/** `fresh` = quests finished since the visitor last looked (MSJ-358): they get the stamp press and a note. */
export const ExplorerQuests: React.FC<{ data: ExplorerData; fresh?: QuestId[] }> = ({ data, fresh = [] }) => {
  const { t } = useI18n();
  const cities = useCities();
  const { input, status, citiesReady } = data;
  const loading = status === 'loading' || !citiesReady;
  const quests = computeQuests(input);
  const doneCount = quests.filter((q) => q.complete).length;
  const cityOf = (id: string) => cities.find((c) => c.id === id);
  const saved = new Set(input.placeIds);

  const action = (q: QuestProgress): { href: string; label: string } | null => {
    if (q.complete) return null;
    if (q.id === 'dunes') return { href: '/sahara', label: t('explorer.quest.sahara') };
    const city = q.nextPlaceId ? cityOf(q.nextPlaceId) : undefined;
    return city
      ? { href: `/destinations/${citySlug(city)}`, label: t('explorer.quest.visit', { place: city.name }) }
      : { href: '/destinations', label: t('explorer.quest.open') };
  };

  return (
    <section aria-labelledby="quests-title" aria-busy={loading} className="rounded-3xl bg-white border border-slate-100 shadow-sm p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="quests-title" className="text-xs font-bold uppercase tracking-widest text-gold-deep">{t('explorer.quests.title')}</h2>
        {!loading && <p className="text-sm font-semibold text-slate-700">{t('explorer.quests.summary', { done: String(doneCount), total: String(quests.length) })}</p>}
      </div>

      {loading ? (
        <p role="status" className="mt-3 text-sm text-slate-600">{t('explorer.quests.loading')}</p>
      ) : (
        <>
          {status === 'error' && <p role="status" className="mt-3 text-sm text-slate-700">{t('explorer.error')}</p>}
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {quests.map((q) => {
              const name = t(`explorer.quest.${q.id}.name` as Key);
              const pct = Math.round((q.done / q.total) * 100);
              const label = t('explorer.quest.progressLabel', { name, done: String(q.done), total: String(q.total) });
              const act = action(q);
              const steps = q.id === 'imperial' ? QUESTS.find((d) => d.id === q.id)!.places : [];
              return (
                <li key={q.id} className={`flex flex-col rounded-2xl border p-4 ${q.complete ? 'border-gold bg-ivoire' : 'border-slate-200 bg-white'}`}>
                  <div className="flex items-start gap-3">
                    <span aria-hidden="true" className="text-2xl leading-none mt-0.5">{EMOJI[q.id]}</span>
                    <div className="min-w-0">
                      <h3 className="font-serif font-bold text-lg text-slate-900 leading-tight">{name}</h3>
                      <p className="mt-0.5 text-sm text-slate-600">{t(`explorer.quest.${q.id}.line` as Key)}</p>
                    </div>
                  </div>

                  {steps.length > 0 && (
                    <ul className="mt-3 flex flex-wrap gap-1.5">
                      {steps.map((id) => {
                        const on = saved.has(id);
                        return (
                          <li key={id} className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold ${on ? 'border-gold bg-white text-cedar' : 'border-slate-200 bg-slate-50 text-slate-700'}`}>
                            {on ? <Check size={14} aria-hidden="true" /> : <Circle size={12} aria-hidden="true" />}
                            {cityOf(id)?.name ?? id}
                            <span className="sr-only">: {on ? t('explorer.quest.step.done') : t('explorer.quest.step.todo')}</span>
                          </li>
                        );
                      })}
                    </ul>
                  )}

                  <div className="mt-3 flex items-center gap-3">
                    <div
                      role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={q.total} aria-valuenow={q.done} aria-valuetext={label}
                      className="h-2.5 flex-1 rounded-full bg-[#E7E1D2] overflow-hidden"
                    >
                      <div
                        className="h-full rounded-full bg-[#7D5E17] motion-safe:transition-[width] motion-safe:duration-500 motion-safe:ease-out rtl:float-right"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="text-sm font-bold text-slate-800 tabular-nums whitespace-nowrap">{t('explorer.quest.progress', { done: String(q.done), total: String(q.total) })}</span>
                  </div>

                  <div className="mt-auto">
                    {q.complete ? (
                      <div>
                        <p className="inline-flex items-center gap-1.5 min-h-[44px] text-sm font-bold text-cedar">
                          <Check size={18} aria-hidden="true" />{t('explorer.quest.complete')}
                        </p>
                        {fresh.includes(q.id) && <p className="stamp-press rounded-lg bg-white border border-gold px-3 py-2 text-sm font-bold text-cedar">{t('explorer.quest.justDone')}</p>}
                      </div>
                    ) : act && (
                      <a
                        href={act.href} onClick={(e) => go(e, act.href)}
                        className="mt-3 inline-flex items-center justify-center min-h-[44px] w-full text-center rounded-xl bg-cedar px-4 text-sm font-bold text-white hover:bg-cedar/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-deep"
                      >
                        {act.label}
                      </a>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
};
