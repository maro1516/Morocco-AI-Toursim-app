import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { promptInstall, useInstallState } from '../services/install';
import { useConsent } from '../services/telemetry';
import { useI18n } from '../services/i18n';

const DISMISS_KEY = 'mat_install_dismissed_v1';
const VISITS_KEY = 'mat_visits_v1';

/** Counts visits once per browser session; the banner waits for the second visit (no pop-up on a first visit, MSJ-171). */
function visitCount(): number {
  try {
    let n = Number(localStorage.getItem(VISITS_KEY) ?? '0');
    if (!sessionStorage.getItem(VISITS_KEY)) {
      n += 1;
      localStorage.setItem(VISITS_KEY, String(n));
      sessionStorage.setItem(VISITS_KEY, '1');
    }
    return n;
  } catch { return 1; }
}

/** Invites phone visitors to install the app (Android prompt, or iOS instructions). */
export const InstallAppBanner: React.FC = () => {
  const state = useInstallState();
  const consent = useConsent();
  const [dismissed, setDismissed] = useState(() => {
    try { return localStorage.getItem(DISMISS_KEY) === '1'; } catch { return false; }
  });
  const [showIosHelp, setShowIosHelp] = useState(false);
  const [visits] = useState(visitCount);
  const { t } = useI18n();

  // Wait until the privacy choice is made so two banners never stack on first visit.
  if (visits < 2 || consent === null || dismissed || state === 'installed' || state === 'unsupported') return null;

  const dismiss = () => {
    setDismissed(true);
    try { localStorage.setItem(DISMISS_KEY, '1'); } catch { /* storage blocked */ }
  };

  return (
    <div role="region" aria-label={t('install.title')}
      className="fixed top-20 md:top-24 inset-x-3 md:left-auto md:right-6 md:w-96 z-[45] bg-white border border-slate-200 shadow-xl rounded-2xl p-4">
      <div className="flex items-start gap-3">
        <img src="/icon-192.png" alt="" className="w-11 h-11 rounded-xl shrink-0" />
        <div className="flex-1 min-w-0">
          <p className="font-bold text-slate-900 text-sm">{t('install.title')}</p>
          <p className="text-xs text-slate-600 mt-0.5">{t('install.text')}</p>
          {state === 'available' && (
            <button type="button" onClick={() => promptInstall()}
              className="mt-3 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold flex items-center gap-2 hover:bg-cedar">
              <Download className="w-4 h-4" /> {t('hero.install')}
            </button>
          )}
          {state === 'ios' && (showIosHelp ? (
            <p className="mt-2 text-xs text-slate-700">
              <Share className="inline w-4 h-4 -mt-0.5 me-1" aria-hidden="true" />{t('install.ios')}
            </p>
          ) : (
            <button type="button" onClick={() => setShowIosHelp(true)}
              className="mt-3 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold">{t('install.how')}</button>
          ))}
        </div>
        <button type="button" onClick={dismiss} aria-label={t('common.close')} className="p-1 text-slate-400 hover:text-slate-700"><X className="w-4 h-4" /></button>
      </div>
    </div>
  );
};
