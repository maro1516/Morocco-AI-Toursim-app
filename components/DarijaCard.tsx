import React, { useState } from 'react';
import { MessageCircle } from 'lucide-react';
import darija from '../data/darija.json';
import { useI18n } from '../services/i18n';

// MSJ-243: one useful Moroccan Arabic (Darija) phrase per page view, with pronunciation.
// Data in data/darija.json (bundled, so it works offline in Sahara mode). Draft until native
// proofreading (MSJ-207).

export interface Phrase { id: string; ar: string; latin: string; sound: string; en: string; fr: string }
export const PHRASES: Phrase[] = darija.phrases;

/** Phrase of the day: the same for everyone on a given day, changing at midnight (Morocco time). */
export function phraseIndexFor(date = new Date()): number {
  const day = date.toLocaleDateString('en-CA', { timeZone: 'Africa/Casablanca' }); // YYYY-MM-DD
  let h = 0;
  for (const ch of day) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h % PHRASES.length;
}

export const DarijaCard: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { t, lang } = useI18n();
  const [i, setI] = useState(phraseIndexFor);
  const p = PHRASES[i];
  const meaning = lang === 'fr' ? p.fr : p.en;
  return (
    <aside aria-label={t('darija.label')} className={`rounded-2xl border border-gold/30 bg-ivoire p-4 flex items-start gap-3 ${className}`}>
      <MessageCircle className="w-5 h-5 text-gold-deep shrink-0 mt-0.5" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="text-xs font-bold uppercase tracking-widest text-gold-deep">{t('darija.label')}</p>
        <p className="mt-1 text-lg font-serif font-bold text-slate-900">
          {lang === 'ar' ? <span lang="ar">{p.ar}</span> : <><span>{p.latin}</span> <span lang="ar" className="text-slate-600 font-normal">({p.ar})</span></>}
        </p>
        {lang !== 'ar' && <p className="text-sm text-slate-700">{meaning}</p>}
        {lang === 'ar' && <p className="text-sm text-slate-700" dir="ltr" lang="en">{p.latin} · {p.en}</p>}
        <p className="text-xs text-slate-600 mt-1">{t('darija.say', { sound: p.sound })}</p>
      </div>
      <button
        type="button"
        onClick={() => setI((n) => (n + 1) % PHRASES.length)}
        className="shrink-0 min-h-[44px] px-3 rounded-xl text-sm font-bold text-gold-deep hover:bg-white/60"
      >
        {t('darija.next')}
      </button>
    </aside>
  );
};
