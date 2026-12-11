import React, { useEffect, useState } from 'react';
import { useI18n, type Key } from '../services/i18n';
import { newlyUnlocked, type Stamp } from '../services/delight';
import { useExplorerData, type ExplorerData } from '../hooks/useExplorerData';

// MSJ-245: "My Morocco passport". A stamp per region the visitor saved (roadmap on this device,
// trips saved to their account) and for first steps (first plan, trip saved, Sahara pack).
// Only the visitor's own data: the roadmap and pack live on the device; saved trips come
// through RLS (each user reads only their own rows). No counts of other users, no leaderboard.
// MSJ-358: a new stamp is pressed onto the page (.stamp-press; still under prefers-reduced-motion, the text line stays).
// MSJ-355: the data comes from useExplorerData, shared with ExplorerRank (pass `data` to avoid a second read).

export const PassportStamps: React.FC<{ compact?: boolean; data?: ExplorerData }> = (props) => {
  // The hook always runs (rules of hooks) but only reads when the parent did not pass the data.
  const own = useExplorerData(!props.data);
  const { stamps, citiesReady, status } = props.data ?? own;
  const compact = props.compact;
  const { t, lang } = useI18n();
  const [fresh, setFresh] = useState<string[]>([]);

  const label = (s: Stamp) => (s.kind === 'special' ? t(s.label as Key) : s.label);

  const unlockedKey = stamps.filter((s) => s.unlocked).map((s) => s.id).join('|');
  useEffect(() => {
    // MSJ-358: wait for the account read (no burst of "new" stamps that were only not loaded yet) and stay quiet on a first visit.
    if (!citiesReady || status !== 'ready') return;
    const f = newlyUnlocked(stamps, { silentFirst: true });
    setFresh((prev) => (prev.join('|') === f.join('|') ? prev : f));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unlockedKey, citiesReady, status]);

  const got = stamps.filter((s) => s.unlocked).length;
  if (compact) {
    // MSJ-310: "0 of 15 stamps" reads like a failure; the line appears with the first stamp.
    if (got === 0) return null;
    return (
      <p className="text-sm text-slate-700">
        <span aria-hidden="true">🛂 </span><strong>{t('stamps.title')}</strong>{lang === 'fr' ? '\u00a0: ' : ': '}{t('stamps.count', { n: String(got), total: String(stamps.length) })}
      </p>
    );
  }
  return (
    <section aria-labelledby="stamps-title" className="rounded-3xl bg-white border border-slate-100 shadow-sm p-5 sm:p-6">
      <h2 id="stamps-title" className="text-xl font-serif font-bold text-slate-900">{t('stamps.title')}</h2>
      <p className="text-sm text-slate-600 mt-1">{t('stamps.intro')}</p>
      <p className="text-sm font-bold text-gold-deep mt-2">{t('stamps.count', { n: String(got), total: String(stamps.length) })}</p>
      {fresh.length > 0 && (
        <p role="status" className="mt-2 text-sm font-bold text-cedar">
          {t('stamps.new', { name: stamps.filter((s) => fresh.includes(s.id)).map(label).join(', ') })}
        </p>
      )}
      <ul className="mt-4 grid grid-cols-3 sm:grid-cols-5 gap-3">
        {stamps.map((s) => (
          <li key={s.id} className="flex flex-col items-center text-center">
            <span
              className={`w-16 h-16 rounded-full border-2 border-dashed flex items-center justify-center text-2xl ${s.unlocked ? 'border-gold bg-ivoire' : 'border-slate-300 bg-slate-50 grayscale opacity-60'} ${fresh.includes(s.id) ? 'stamp-press' : ''}`}
              aria-hidden="true"
            >
              {s.emoji}
            </span>
            <span className="mt-1 text-xs font-bold text-slate-800 leading-tight">{label(s)}</span>
            <span className="sr-only">{s.unlocked ? '' : t('stamps.locked')}</span>
          </li>
        ))}
      </ul>
      {got === 0 && <p className="mt-3 text-sm text-slate-600">{t('stamps.howTo')}</p>}
    </section>
  );
};
