import React, { useEffect, useState } from 'react';
import { MapPinned, Plane, Sun, X } from 'lucide-react';
import { useConsent } from '../services/telemetry';
import { useI18n, type Key } from '../services/i18n';

const KEY = 'mat_onboarded_v1';
const STEPS: { icon: typeof Plane; title: Key; text: Key }[] = [
  { icon: MapPinned, title: 'tour.1.title', text: 'tour.1.text' },
  { icon: Plane, title: 'tour.2.title', text: 'tour.2.text' },
  { icon: Sun, title: 'tour.3.title', text: 'tour.3.text' },
];

const seen = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return true; } };
const isPhone = () => typeof window !== 'undefined' && window.innerWidth < 640;

/**
 * Three short tips on a first visit, after the privacy choice so two cards never stack.
 * Not modal: the page stays usable. Finishing or skipping is remembered on the device.
 */
export const OnboardingTips: React.FC<{ onStart: () => void }> = ({ onStart }) => {
  const { t } = useI18n();
  const consent = useConsent();
  const [step, setStep] = useState(0);
  const [done, setDone] = useState(seen);
  // MSJ-329: on phones the card would sit on the hero dots and the mood chips (the fastest way to a trip).
  // It waits for the first scroll or the first tap, so the first screen stays free.
  const [ready, setReady] = useState(() => !isPhone());
  useEffect(() => {
    if (ready || done) return;
    const go = () => setReady(true);
    const onScroll = () => { if (window.scrollY > 200) go(); };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pointerdown', go, { once: true });
    window.addEventListener('keydown', go, { once: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pointerdown', go);
      window.removeEventListener('keydown', go);
    };
  }, [ready, done]);

  if (done || consent === null || !ready) return null;

  const finish = () => {
    try { localStorage.setItem(KEY, '1'); } catch { /* storage blocked: shows again next visit */ }
    setDone(true);
  };
  const last = step === STEPS.length - 1;
  const { icon: Icon, title, text } = STEPS[step];

  return (
    <section
      role="dialog"
      aria-labelledby="onboarding-title"
      className="fixed inset-x-4 bottom-24 z-[85] rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl sm:inset-x-auto sm:start-6 sm:bottom-6 sm:w-96"
    >
      <div className="mb-3 flex items-center justify-between">
        <p className="text-[10px] font-bold uppercase tracking-widest text-gold">
          {t('tour.label')} · {t('tour.step', { n: String(step + 1), total: String(STEPS.length) })}
        </p>
        <button type="button" onClick={finish} aria-label={t('tour.skip')} className="-m-2 inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-700">
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <div className="flex gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gold/10 text-gold-deep">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <h2 id="onboarding-title" className="font-bold text-slate-900">{t(title)}</h2>
          <p className="mt-1 text-sm text-slate-600">{t(text)}</p>
        </div>
      </div>
      <div className="mt-4 flex items-center justify-between">
        <div className="flex gap-1.5" aria-hidden="true">
          {STEPS.map((_, i) => <span key={i} className={`h-1.5 rounded-full transition-all ${i === step ? 'w-6 bg-gold' : 'w-1.5 bg-slate-200'}`} />)}
        </div>
        <div className="flex gap-2">
          {!last && (
            <button type="button" onClick={finish} className="min-h-[44px] rounded-xl px-3 text-sm font-semibold text-slate-600 hover:bg-slate-100">{t('tour.skip')}</button>
          )}
          <button
            type="button"
            onClick={() => (last ? (finish(), onStart()) : setStep(step + 1))}
            className="btn-primary min-h-[44px] px-4 text-sm"
          >
            {last ? t('tour.start') : t('tour.next')}
          </button>
        </div>
      </div>
    </section>
  );
};
