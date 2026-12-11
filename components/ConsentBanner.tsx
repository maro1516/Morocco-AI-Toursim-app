import React from 'react';
import { setConsent, useConsent } from '../services/telemetry';
import { useI18n } from '../services/i18n';
import { gaEnabled } from '../services/googleAnalytics';

/** First-visit choice about anonymous usage analytics. Nothing is tracked until "Accept". */
export const ConsentBanner: React.FC<{ onOpenPrivacy: () => void }> = ({ onOpenPrivacy }) => {
  const consent = useConsent();
  const { t } = useI18n();
  if (consent !== null) return null;
  // Say so when the build also sends statistics to Google Analytics (VITE_GA_MEASUREMENT_ID).
  const ga = gaEnabled();
  // MSJ-299: on phones the banner is a compact bar (short text, choices on one row) so the
  // main action under it (moods, "Build my trip now") stays visible. Same choices everywhere.
  return (
    <div role="dialog" aria-live="polite" aria-label={t('footer.choices')}
      className="fixed inset-x-2 bottom-[calc(0.5rem+env(safe-area-inset-bottom))] sm:inset-x-auto sm:bottom-4 sm:start-6 sm:max-w-md z-[90] bg-white border border-slate-200 shadow-2xl rounded-2xl p-3 sm:p-5">
      <p className="text-[13px] leading-snug sm:text-sm text-slate-700">
        <span className="sm:hidden">{t(ga ? 'consent.shortGa' : 'consent.short')}</span>
        <span className="hidden sm:inline">{t(ga ? 'consent.textGa' : 'consent.text')}</span>{' '}
        <button type="button" onClick={onOpenPrivacy} className="underline font-semibold text-cedar">{t('consent.policy')}</button>
      </p>
      <div className="mt-2 sm:mt-4 flex gap-2">
        <button type="button" onClick={() => setConsent('granted')} aria-label={t('consent.accept')}
          className="flex-1 min-h-[44px] py-2 sm:py-2.5 bg-slate-900 text-white rounded-xl text-sm font-bold hover:bg-cedar">
          <span className="sm:hidden">{t('consent.acceptShort')}</span><span className="hidden sm:inline">{t('consent.accept')}</span>
        </button>
        <button type="button" onClick={() => setConsent('denied')}
          className="flex-1 min-h-[44px] py-2 sm:py-2.5 bg-slate-100 text-slate-700 rounded-xl text-sm font-bold hover:bg-slate-200">{t('consent.essential')}</button>
      </div>
    </div>
  );
};
