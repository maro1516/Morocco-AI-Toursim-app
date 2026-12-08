import React, { useState } from 'react';
import { Sparkles, Shuffle, ArrowRight, CalendarDays } from 'lucide-react';
import MoodIcon from './atoms/MoodIcon';
import { useI18n, type Key } from '../services/i18n';
import { useCities } from '../services/cityService';
import { DEFAULT_DAYS, MOODS, READY_TRIPS, bestSeason, pickSurprise, teaser, type Mood, type ReadyTrip } from '../services/quickTrips';
import { SmartImage } from './SmartImage';
import { senseFor } from '../services/senses';
import type { City } from '../types';

// MSJ-238/239/241 (epic MSJ-237): decide fast. One tap on a mood, a ready-made trip or
// "Build my trip now" gives a full itinerary; "Surprise me" reveals a destination.
// Same component on the home page (callbacks navigate to the planner) and on the planner
// (callbacks build the trip in place).

export interface QuickStartProps {
  onMood: (m: Mood) => void;
  onTrip: (t: ReadyTrip) => void;
  onBuildNow: () => void;
  onPlanCity: (c: City) => void;
  busy?: boolean;
  /** Home shows the title as a section heading (h2); the planner keeps its own h1. */
  headingLevel?: 'h2' | 'h3';
  showBuildNow?: boolean;
}

export const QuickStart: React.FC<QuickStartProps> = ({ onMood, onTrip, onBuildNow, onPlanCity, busy, headingLevel = 'h2', showBuildNow = true }) => {
  const { t, lang } = useI18n();
  const cities = useCities();
  const [surprise, setSurprise] = useState<City | null>(null);
  const [flip, setFlip] = useState(0);
  const H = headingLevel;
  const byName = (n: string) => cities.find((c) => c.name === n);

  const reveal = () => {
    const c = pickSurprise(cities);
    if (c) { setSurprise(c); setFlip((n) => n + 1); }
  };

  return (
    <section aria-labelledby="quick-title" className="rounded-3xl bg-white border border-slate-100 shadow-xl p-5 sm:p-8">
      <H id="quick-title" className="text-2xl sm:text-3xl font-serif font-bold text-slate-900">{t('quick.title')}</H>
      <p className="text-slate-600 mt-1">{t('quick.subtitle')}</p>

      {/* Moods: one tap builds the trip. At most 5, plus Surprise me. */}
      <p className="mt-5 text-sm font-bold text-slate-700">{t('quick.craving')}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {MOODS.map((m) => (
          <button
            key={m.id}
            type="button"
            disabled={busy}
            onClick={() => onMood(m)}
            aria-label={t('quick.moodAria', { n: String(DEFAULT_DAYS), mood: t(m.labelKey as Key) })}
            className="min-h-[48px] inline-flex items-center gap-2 px-4 rounded-full border border-slate-200 bg-ivoire text-slate-900 font-bold hover:border-gold hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold transition-colors disabled:opacity-50"
          >
            <MoodIcon id={m.id} />
            {t(m.labelKey as Key)}
          </button>
        ))}
        <button
          type="button"
          onClick={reveal}
          className="min-h-[48px] inline-flex items-center gap-2 px-4 rounded-full border border-dashed border-gold text-gold-deep font-bold hover:bg-ivoire focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold"
        >
          <Shuffle className="w-4 h-4" aria-hidden="true" /> {t('surprise.button')}
        </button>
      </div>

      {surprise && (
        <div key={flip} role="status" className="mt-4 rounded-2xl overflow-hidden border border-gold/40 bg-ivoire grid grid-cols-[96px_1fr] sm:grid-cols-[160px_1fr] motion-safe:animate-[reveal_0.4s_ease-out]">
          <SmartImage src={surprise.image} alt={surprise.name} thumbWidth={500} className="w-full h-full object-cover min-h-[120px]" />
          <div className="p-4">
            <p className="text-xs font-bold uppercase tracking-widest text-gold-deep">{t('surprise.title')}</p>
            <p className="text-xl font-serif font-bold text-slate-900">{surprise.name}</p>
            <p className="text-xs text-slate-600">{surprise.region}{bestSeason(surprise) ? ` · ${t('surprise.best', { season: t(`season.${bestSeason(surprise)}` as Key) })}` : ''}</p>
            <p className="text-sm text-slate-700 mt-1">{senseFor(surprise.name, lang) ?? teaser(surprise)}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={() => onPlanCity(surprise)} className="min-h-[44px] inline-flex items-center gap-1 px-4 rounded-xl bg-gold text-white font-bold hover:bg-cedar">
                {t('surprise.planIt')} <ArrowRight className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
              </button>
              <button type="button" onClick={reveal} className="min-h-[44px] px-4 rounded-xl text-gold-deep font-bold hover:bg-white">{t('surprise.another')}</button>
            </div>
          </div>
        </div>
      )}

      {showBuildNow && (
        <button
          type="button"
          disabled={busy}
          onClick={onBuildNow}
          className="mt-5 w-full sm:w-auto min-h-[52px] inline-flex items-center justify-center gap-2 px-8 rounded-2xl bg-gold text-white font-bold text-lg shadow-lg hover:bg-cedar disabled:opacity-50"
        >
          <Sparkles className="w-5 h-5" aria-hidden="true" /> {t('quick.buildNow')}
        </button>
      )}
      {showBuildNow && <p className="text-xs text-slate-600 mt-1">{t('quick.buildNowHint', { n: String(DEFAULT_DAYS) })}</p>}

      {/* Ready-made trips: three choices, not more. */}
      <p className="mt-6 text-sm font-bold text-slate-700">{t('quick.readyTitle')}</p>
      <ul className="mt-2 grid grid-cols-1 sm:grid-cols-3 gap-3">
        {READY_TRIPS.map((trip) => {
          const cover = byName(trip.cover);
          return (
            <li key={trip.id}>
              <button
                type="button"
                disabled={busy}
                onClick={() => onTrip(trip)}
                className="group w-full text-start rounded-2xl overflow-hidden border border-slate-200 bg-white hover:border-gold hover:shadow-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold transition-all disabled:opacity-50 grid grid-cols-[104px_1fr] sm:block"
              >
                {/* Phone: compact row (photo left) so all three trips fit on one screen; wider: photo on top. */}
                <div className="relative h-full min-h-[104px] sm:h-28 bg-gradient-to-br from-[#E9D8B4] to-[#C65B39]">
                  {cover && <SmartImage src={cover.image} alt="" thumbWidth={500} className="absolute inset-0 w-full h-full object-cover" />}
                  <span className="absolute top-2 start-2 inline-flex items-center gap-1 rounded-full bg-white/95 px-2 py-1 text-xs font-bold text-slate-900 whitespace-nowrap">
                    <CalendarDays className="w-3.5 h-3.5" aria-hidden="true" /> {t('planner.days', { n: String(trip.days) })}
                  </span>
                </div>
                <span className="block p-3">
                  <span className="block font-bold text-slate-900">{t(trip.titleKey as Key)}</span>
                  <span className="block text-sm text-slate-600 mt-0.5">{t(trip.pitchKey as Key)}</span>
                  <span className="mt-2 inline-flex items-center gap-1 text-sm font-bold text-gold-deep">
                    {t('quick.planIt')} <ArrowRight className="w-4 h-4 rtl:rotate-180 group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
};
