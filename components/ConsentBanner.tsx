import React from 'react';
import { setConsent, useConsent } from '../services/telemetry';
import { useI18n } from '../services/i18n';

/** First-visit choice about anonymous usage analytics. Nothing is tracked until "Accept". */
export const ConsentBanner: React.FC<{ onOpenPrivacy: () => void }> = ({ onOpenPrivacy }) => {
  const consent = useConsent();
  const { t } = useI18n();
  if (consent !== null) return null;
  return (
    <div role="dialog" aria-live="polite" aria-label={t('footer.choices')}
      className="fixed inset-x-4 bottom-4 sm:start-6 sm:end-auto sm:max-w-md z-[90] bg-white border border-slate-200 shadow-2xl rounded-2xl p-5">
      <p className="text-sm text-slate-700">
        {t('consent.text')}{' '}
        <button type="button" onClick={onOpenPrivacy} className="underline font-semibold text-cedar">{t('consent.policy')}</button>
      </p>
      <div className="mt-4 flex gap-2">
        <button type="button" onClick={() => setConsent('granted')}
          className="flex-1 py-2.5 bg-slate-900 text-white rounded-xl text-sm font-bold hover:bg-cedar">{t('consent.accept')}</button>
        <button type="button" onClick={() => setConsent('denied')}
          className="flex-1 py-2.5 bg-slate-100 text-slate-700 rounded-xl text-sm font-bold hover:bg-slate-200">{t('consent.essential')}</button>
      </div>
    </div>
  );
};
