import React from 'react';
import { Eye, X } from 'lucide-react';
import { useI18n } from '../../services/i18n';

/** Always visible while a demo profile is shown, so sample data is never mistaken for real data. */
export const DemoBanner: React.FC<{ profile: string; onExit: () => void; onSwitch: () => void }> = ({ profile, onExit, onSwitch }) => {
  const { t } = useI18n();
  return (
    <div role="status" className="sticky top-16 md:top-20 z-[45] mx-auto max-w-7xl px-4 pt-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border border-gold/30 bg-[#FBF6EA] px-4 py-2.5 text-sm text-slate-800 shadow-sm">
        <Eye className="h-4 w-4 shrink-0 text-gold-deep" aria-hidden="true" />
        <span className="flex-1 min-w-[12rem]"><strong>{t('demo.viewing', { profile })}</strong> {t('demo.sample')}</span>
        <button type="button" onClick={onSwitch} className="rounded-xl px-3 py-1.5 text-xs font-bold text-gold-deep hover:bg-gold/10">{t('demo.switch')}</button>
        <button type="button" onClick={onExit} className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-cedar">
          <X className="h-3.5 w-3.5" aria-hidden="true" />{t('demo.exit')}
        </button>
      </div>
    </div>
  );
};

/** Top of every screen that still runs on sample data (no card issuer, bank or carbon registry connected). */
export const SampleDataNote: React.FC = () => {
  const { t } = useI18n();
  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 pt-6">
      <p className="rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-600">
        <span className="me-2 rounded-md bg-slate-900 px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-white">{t('demo.badge')}</span>
        {t('demo.note')}
      </p>
    </div>
  );
};
