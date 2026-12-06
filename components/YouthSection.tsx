import React, { useEffect, useState } from 'react';
import { Bell } from 'lucide-react';
import MoodIcon from './atoms/MoodIcon';
import { useI18n, type Key } from '../services/i18n';
import { track } from '../services/telemetry';
import { youthMoodsFor, youthSeason } from '../config/seasons';
import { DEFAULT_DAYS, type Mood } from '../services/quickTrips';

// Youth section (epic MSJ-336). Behind the 'youth' feature flag (preprod only for now).
// One tap on a mood builds a trip with the offline guide. No invented events, venues or prices.
// "Tell me when events open" is a fake door (MSJ-347): it counts the tap, it collects nothing.

export const YouthSection: React.FC<{ onMood: (m: Mood) => void; now?: Date }> = ({ onMood, now }) => {
  const { t } = useI18n();
  const [noted, setNoted] = useState(false);
  const season = youthSeason(now);
  useEffect(() => { track('youth_section_view', { season }); }, [season]);

  return (
    <section aria-labelledby="youth-title" className="rounded-3xl bg-white border border-slate-100 shadow-xl p-5 sm:p-8">
      <h2 id="youth-title" className="text-2xl sm:text-3xl font-serif font-bold text-slate-900">{t('youth.title')}</h2>
      <p className="text-slate-600 mt-1">{t('youth.subtitle')}</p>
      <p className="mt-3 text-sm font-bold text-gold-deep">{t(`youth.season.${season}` as Key)}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {youthMoodsFor(now).map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => { track('youth_mood_pick', { mood: m.id, season }); onMood(m); }}
            aria-label={t('youth.moodAria', { n: String(DEFAULT_DAYS), mood: t(m.labelKey as Key) })}
            className="min-h-[48px] inline-flex items-center gap-2 px-4 rounded-full border border-slate-200 bg-ivoire text-slate-900 font-bold hover:border-gold hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold transition-colors"
          >
            <MoodIcon id={m.id} />
            {t(m.labelKey as Key)}
          </button>
        ))}
      </div>
      <p className="text-xs text-slate-600 mt-3">{t('youth.note')}</p>
      <button
        type="button"
        disabled={noted}
        onClick={() => { track('youth_notify', { season }); setNoted(true); }}
        className="mt-3 min-h-[44px] inline-flex items-center gap-2 px-4 rounded-xl text-gold-deep font-bold hover:bg-ivoire disabled:opacity-60"
      >
        <Bell className="w-4 h-4" aria-hidden="true" /> {noted ? t('youth.notifyDone') : t('youth.notify')}
      </button>
    </section>
  );
};
