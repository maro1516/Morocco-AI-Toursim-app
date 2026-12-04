// MSJ-258: "When and who" in two taps. Kept on this device (services/tripWhen); no availability is implied.
import React, { useState } from 'react';
import { useI18n } from '../../services/i18n';
import { MAX_TRAVELLERS, MIN_TRAVELLERS, nextWeek, nights, thisWeekend, todayIso, useTripWhen } from '../../services/tripWhen';

const chip = (on: boolean) =>
  `min-h-[44px] rounded-full border px-4 text-sm font-semibold ${on ? 'border-gold-deep bg-gold-soft/30 text-slate-900' : 'border-slate-200 text-slate-700'}`;

export const WhenWho: React.FC = () => {
  const { t, lang } = useI18n();
  const { when, update } = useTripWhen();
  const [picking, setPicking] = useState(false);
  const today = new Date();
  const wk = thisWeekend(today);
  const nw = nextWeek(today);
  const isWeekend = when.start === wk.start && when.end === wk.end;
  const isNextWeek = when.start === nw.start && when.end === nw.end;
  const fmt = (s: string) => new Date(`${s}T12:00:00`).toLocaleDateString(lang, { day: 'numeric', month: 'short' });
  const n = nights(when);
  const minDate = todayIso(today);

  return (
    <fieldset className="rounded-2xl border border-slate-100 bg-white p-3 mb-4">
      <legend className="px-1 text-xs font-semibold text-slate-700">{t('when.title')}</legend>
      <div className="flex flex-wrap gap-2">
        <button type="button" aria-pressed={isWeekend} className={chip(isWeekend)} onClick={() => { setPicking(false); update(isWeekend ? { start: '', end: '' } : wk); }}>
          {t('when.weekend')}
        </button>
        <button type="button" aria-pressed={isNextWeek} className={chip(isNextWeek)} onClick={() => { setPicking(false); update(isNextWeek ? { start: '', end: '' } : nw); }}>
          {t('when.nextWeek')}
        </button>
        <button type="button" aria-expanded={picking} className={chip(picking || (!!when.start && !isWeekend && !isNextWeek))} onClick={() => setPicking((p) => !p)}>
          {t('when.pick')}
        </button>
        <div className="flex items-center gap-1 ms-auto" role="group" aria-label={t('when.travellers')}>
          <button type="button" className="min-h-[44px] min-w-[44px] rounded-full border border-slate-200 text-lg font-bold disabled:opacity-40"
            aria-label={t('when.fewer')} disabled={when.travellers <= MIN_TRAVELLERS} onClick={() => update({ travellers: when.travellers - 1 })}>−</button>
          <span className="min-w-[5.5rem] text-center text-sm font-semibold text-slate-800" aria-live="polite">
            {t(when.travellers === 1 ? 'when.traveller' : 'when.travellersN', { n: String(when.travellers) })}
          </span>
          <button type="button" className="min-h-[44px] min-w-[44px] rounded-full border border-slate-200 text-lg font-bold disabled:opacity-40"
            aria-label={t('when.more')} disabled={when.travellers >= MAX_TRAVELLERS} onClick={() => update({ travellers: when.travellers + 1 })}>+</button>
        </div>
      </div>
      {picking && (
        <div className="grid grid-cols-2 gap-2 mt-3">
          <label className="flex flex-col text-xs font-semibold text-slate-700">
            {t('when.from')}
            <input type="date" className="mt-1 min-h-[44px] rounded-xl border border-slate-200 px-3 text-sm font-normal"
              min={minDate} value={when.start}
              onChange={(e) => update({ start: e.target.value, end: when.end && when.end >= e.target.value ? when.end : e.target.value })} />
          </label>
          <label className="flex flex-col text-xs font-semibold text-slate-700">
            {t('when.to')}
            <input type="date" className="mt-1 min-h-[44px] rounded-xl border border-slate-200 px-3 text-sm font-normal"
              min={when.start || minDate} value={when.end} disabled={!when.start}
              onChange={(e) => update({ end: e.target.value })} />
          </label>
        </div>
      )}
      <p className="mt-2 text-xs text-slate-600" aria-live="polite">
        {when.start
          ? t(n ? 'when.summary' : 'when.summaryDay', { from: fmt(when.start), to: fmt(when.end), n: String(n) })
          : t('when.none')}
        {' · '}{t('when.saved')}
      </p>
    </fieldset>
  );
};
