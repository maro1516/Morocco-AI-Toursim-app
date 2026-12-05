import React from 'react';
import { X, Share2 } from 'lucide-react';
import { ExplorerBadge } from './ExplorerBadge';
import { useI18n, type Key } from '../services/i18n';
import { RANKS } from '../services/explorer';
import type { ActiveMoments } from '../hooks/useMoments';

// MSJ-358 (epic MSJ-354): the rank-up banner at the top of the profile. One live region that is always mounted, so
// screen readers announce the text even when the animation is off (prefers-reduced-motion). Shown once per rank.

export const SHARE_ID = 'explorer-share';

/** Scroll to the share card and move focus there, so the next Tab lands on its controls. */
function goToShare() {
  const el = document.getElementById(SHARE_ID);
  if (!el) return;
  const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  el.scrollIntoView?.({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
  el.focus({ preventScroll: true });
}

export const ExplorerMoments: React.FC<{ moments: ActiveMoments }> = ({ moments }) => {
  const { t } = useI18n();
  const { rankUp, quests, dismissRank } = moments;
  const rankName = rankUp ? t(`explorer.rank.${rankUp}` as Key) : '';
  return (
    <div role="status" className="empty:hidden">
      {rankUp && (
        <section aria-labelledby="moment-title" className="moment-banner relative rounded-3xl border border-gold bg-ivoire shadow-sm p-5 sm:p-6">
          <button
            type="button" onClick={dismissRank} aria-label={t('explorer.moment.dismiss')}
            className="absolute top-2 end-2 inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-full text-slate-700 hover:bg-white/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-deep"
          >
            <X size={20} aria-hidden="true" />
          </button>
          <div className="flex flex-col sm:flex-row items-center sm:items-center gap-4 sm:pe-12 text-center sm:text-start">
            <div className="moment-badge shrink-0"><ExplorerBadge tier={RANKS.indexOf(rankUp) + 1} size={96} /></div>
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-widest text-gold-deep">{t('explorer.moment.eyebrow')}</p>
              <h2 id="moment-title" className="text-2xl md:text-3xl font-serif font-bold text-cedar leading-tight">{t('explorer.moment.rankUp', { rank: rankName })}</h2>
              <button
                type="button" onClick={goToShare}
                className="mt-3 btn-primary inline-flex items-center justify-center gap-2 min-h-[48px]"
              >
                <Share2 size={18} aria-hidden="true" />{t('explorer.moment.share')}
              </button>
            </div>
          </div>
        </section>
      )}
      {quests.length > 0 && (
        <p className="sr-only">{quests.map((id) => t('explorer.moment.questDone', { name: t(`explorer.quest.${id}.name` as Key) })).join(' ')}</p>
      )}
    </div>
  );
};
