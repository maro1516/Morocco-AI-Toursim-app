import React, { useEffect, useRef, useState } from 'react';
import { HERO_IMAGES } from '../constants';
import { SmartImage } from './SmartImage';
import { aiKey, useI18n } from '../services/i18n';
import { AI_ENABLED } from '../services/brand';
import { Download } from 'lucide-react';
import { promptInstall, useInstallState } from '../services/install';
import { useExperiment } from '../services/experiments';
import { useCities } from '../services/cityService';

interface HeroCarouselProps {
  setActiveTab?: (tab: any) => void;
}

const SLIDE_MS = 6000;

/**
 * Home banner. All slides are stacked and cross-faded with CSS, so the next photo
 * is already loaded when it appears and the banner never fades through black.
 * The background is a warm sand gradient that shows while the first photo loads.
 */
/** Scroll to the one-tap planner on the home page and put focus on its heading; elsewhere open the planner. */
function scrollToQuickStart(): boolean {
  const target = typeof document !== 'undefined' ? document.getElementById('quick-title') : null;
  if (!target) return false;
  target.scrollIntoView({ behavior: 'smooth', block: 'center' });
  if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
  (target as HTMLElement).focus({ preventScroll: true });
  return true;
}

export const HeroCarousel: React.FC<HeroCarouselProps> = ({ setActiveTab }) => {
  const cityCount = useCities().length;
  const startPlanning = () => { if (!scrollToQuickStart()) setActiveTab?.('planner'); };
  const { t } = useI18n();
  // MSJ-79: prepared A/B test on the main button; off by default, so everyone sees the control.
  const heroCta = useExperiment('home-hero-cta');
  const install = useInstallState();
  const [current, setCurrent] = useState(0);
  const changed = useRef(false);
  const first = useRef(current);
  if (current !== first.current) changed.current = true;

  useEffect(() => {
    const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;
    const timer = setInterval(() => setCurrent((prev) => (prev + 1) % HERO_IMAGES.length), SLIDE_MS);
    return () => clearInterval(timer);
  }, []);

  const slide = HERO_IMAGES[current];

  return (
    <section
      aria-roledescription="carousel"
      className="relative min-h-[60vh] sm:min-h-[70vh] md:min-h-[80vh] lg:min-h-[85vh] w-full overflow-hidden bg-gradient-to-br from-[#E9D8B4] via-[#D9A86C] to-[#C65B39] flex items-center justify-center py-24"
    >
      {HERO_IMAGES.map((img, i) => (
        <div
          key={img.url}
          aria-hidden={i !== current}
          className={`absolute inset-0 transition-opacity duration-[1200ms] ease-in-out ${i === current ? 'opacity-100' : 'opacity-0'}`}
        >
          <SmartImage src={img.url} alt={t(img.titleKey)} eager={i === 0} className="w-full h-full object-cover object-center" />
        </div>
      ))}
      <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-black/10 to-black/60 pointer-events-none" />

      <div className="relative z-10 flex flex-col items-center justify-center text-center px-4 sm:px-6 md:px-12 w-full">
        {/* MSJ-298: the heading says what the site does; the slide name is only a caption. */}
        <h1 className="max-w-4xl mx-auto text-4xl sm:text-6xl md:text-7xl font-serif font-black text-white leading-[1.05] tracking-tight drop-shadow-2xl text-balance">
          {t(aiKey('hero.h1', AI_ENABLED))}
        </h1>
        <p className="mt-4 sm:mt-6 mb-8 sm:mb-10 max-w-xl mx-auto text-base sm:text-xl text-white/95 font-normal leading-relaxed drop-shadow-lg">
          {t('hero.value')}
        </p>
        <div className="flex flex-col sm:flex-row gap-3 sm:gap-6 justify-center items-center">
          {/* MSJ-389: one primary action. "Plan my trip" leads to the one-tap planner just below (the same
              path as "Build my trip now"), and the only other choice is a quiet link to the destinations.
              The travel guide keeps its own floating button, so the hero no longer repeats it. */}
          <button
            onClick={startPlanning}
            className="btn-primary w-full sm:w-auto sm:px-10 min-h-[56px] shadow-2xl"
          >
            {heroCta === 'start-free-plan' ? t('hero.planFree') : t('hero.plan')}
          </button>
          <a
            href="/destinations"
            onClick={(e) => { if (!setActiveTab) return; e.preventDefault(); setActiveTab('destinations'); window.scrollTo(0, 0); }}
            className="inline-flex items-center justify-center min-h-[48px] px-4 text-white font-semibold underline-offset-4 hover:underline drop-shadow"
          >
            {t('hero.browse', { n: String(cityCount) })}
          </a>
        </div>
        {install === 'available' && (
          <button type="button" onClick={() => promptInstall()}
            className="mt-4 inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-white/90 underline-offset-4 hover:underline">
            <Download className="h-4 w-4" aria-hidden="true" /> {t('hero.install')}
          </button>
        )}
      </div>

      {/* MSJ-210: no fade on the first slide at load (largest paint); fade on slide changes only. */}
      <p key={current} aria-live="off"
        className={`absolute bottom-[4.25rem] sm:bottom-24 inset-x-4 sm:inset-x-auto sm:start-10 text-center sm:text-start text-sm text-white/90 drop-shadow ${changed.current ? 'animate-[fadeUp_0.8s_ease-out]' : ''}`}>
        <span className="font-semibold">{t(slide.titleKey)}</span>
        <span className="text-white/75">: {t(slide.subtitleKey)}</span>
      </p>
      <div className="absolute bottom-6 sm:bottom-10 left-1/2 -translate-x-1/2 sm:start-10 sm:translate-x-0 flex gap-0 sm:gap-1">
        {HERO_IMAGES.map((img, i) => (
          <button
            key={img.url}
            type="button"
            aria-label={t('hero.show', { title: t(img.titleKey) })}
            aria-current={current === i}
            onClick={() => setCurrent(i)}
            className="h-11 min-w-[44px] flex items-center justify-center"
          >
            <span aria-hidden="true" className={`block h-1.5 rounded-full transition-all duration-500 ${current === i ? 'w-12 bg-white' : 'w-4 bg-white/60'}`} />
          </button>
        ))}
      </div>
    </section>
  );
};
