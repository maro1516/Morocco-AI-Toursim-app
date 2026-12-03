import React, { useEffect } from 'react';
import { Compass, MapPinned, Plane } from 'lucide-react';
import { useI18n } from '../services/i18n';
import { pageTitle } from '../services/brand';

type Go = (tab: string, opts?: { city?: string; guide?: string }) => void;

/** Shown for broken links. The host also answers these URLs with HTTP 404 (public/404.html). */
export const NotFound: React.FC<{ go: Go }> = ({ go }) => {
  const { t } = useI18n();
  useEffect(() => {
    document.title = pageTitle(t('nf.title'));
    let robots = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    if (!robots) { robots = document.createElement('meta'); robots.name = 'robots'; document.head.appendChild(robots); }
    robots.content = 'noindex';
    return () => { robots?.remove(); };
  }, [t]);
  const link = 'flex items-center gap-3 rounded-2xl border border-slate-100 bg-white p-4 font-bold text-slate-900 hover:border-gold hover:shadow-md transition-all';
  return (
    <div className="mx-auto max-w-xl px-4 py-20 text-center">
      <p className="mb-2 text-sm font-bold uppercase tracking-widest text-gold">404</p>
      <h1 className="mb-4 font-serif text-3xl font-bold text-slate-900 md:text-4xl">{t('nf.title')}</h1>
      <p className="mb-8 text-slate-600">{t('nf.text')}</p>
      <div className="grid gap-3 text-start">
        <a href="/destinations" onClick={(e) => { e.preventDefault(); go('destinations'); }} className={link}>
          <MapPinned className="h-5 w-5 text-gold" aria-hidden="true" /> {t('nf.destinations')}
        </a>
        <a href="/guides" onClick={(e) => { e.preventDefault(); go('guides'); }} className={link}>
          <Compass className="h-5 w-5 text-gold" aria-hidden="true" /> {t('nf.guides')}
        </a>
        <a href="/" onClick={(e) => { e.preventDefault(); go('planner'); }} className={link}>
          <Plane className="h-5 w-5 text-gold" aria-hidden="true" /> {t('nf.planner')}
        </a>
      </div>
    </div>
  );
};
