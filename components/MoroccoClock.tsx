import React, { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';
import { useI18n, type Key } from '../services/i18n';
import { formatMoroccoTime, moroccoTime, periodOf } from '../services/delight';

// MSJ-247: "It's 7:40 PM in Morocco: the squares fill up…". Device clock in Morocco's time zone,
// one general line per part of the day (no weather or crowd claims). Space is reserved, so the
// line never shifts the layout; hidden when the clock is unavailable.
export const MoroccoClock: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { t, lang } = useI18n();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);
  const mt = moroccoTime(now);
  if (!mt) return null;
  return (
    <p className={`min-h-[1.5rem] flex items-center gap-2 text-sm text-slate-700 ${className}`} aria-live="off">
      <Clock className="w-4 h-4 text-gold-deep shrink-0" aria-hidden="true" />
      <span>
        <strong className="font-bold text-slate-900">{t('clock.now', { time: formatMoroccoTime(now, lang) })}</strong>
        {': '}{t(`clock.${periodOf(mt.hour)}` as Key)}
      </span>
    </p>
  );
};
