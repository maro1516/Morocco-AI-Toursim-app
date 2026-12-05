// MSJ-307: sticky "Your trip: n cities · See route" bar. Keeps the trip in view next to the add buttons
// (Norman: mapping, feedback). Hidden while the trip is empty. Leaves room for the assistant button at the end side.
import React, { useEffect } from 'react';
import { Route } from 'lucide-react';
import { useI18n } from '../../services/i18n';

interface Props {
  count: number;
  onSeeRoute: () => void;
}

export const TripBar: React.FC<Props> = ({ count, onSeeRoute }) => {
  const { t } = useI18n();
  const visible = count > 0;
  // Tells the assistant button to stay an icon while the bar is on screen (MSJ-309).
  useEffect(() => {
    window.dispatchEvent(new CustomEvent('mat:tripbar', { detail: visible }));
    return () => { window.dispatchEvent(new CustomEvent('mat:tripbar', { detail: false })); };
  }, [visible]);
  if (!visible) return null;
  const label = count === 1 ? t('trip.barOne') : t('trip.bar', { n: String(count) });
  return (
    <div className="fixed bottom-4 start-4 end-24 sm:end-28 z-30 flex justify-center pointer-events-none" data-trip-bar>
      <button
        type="button"
        onClick={onSeeRoute}
        className="pointer-events-auto inline-flex items-center gap-3 min-h-[52px] max-w-full rounded-full bg-cedar ps-5 pe-2 text-white shadow-2xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-deep"
      >
        <span className="text-sm font-semibold truncate" aria-live="polite">{label}</span>
        <span className="inline-flex items-center gap-1.5 min-h-[40px] rounded-full bg-white px-3 text-sm font-bold text-cedar whitespace-nowrap">
          <Route className="w-4 h-4" aria-hidden="true" /> {t('trip.seeRoute')}
        </span>
      </button>
    </div>
  );
};
