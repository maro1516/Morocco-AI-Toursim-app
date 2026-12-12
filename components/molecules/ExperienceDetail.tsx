import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { MapPin, Plus, Check, X, ArrowRight } from 'lucide-react';
import { SmartImage } from '../SmartImage';
import { useI18n } from '../../services/i18n';
import { useContentText } from '../../services/contentI18n';
import { findCity, useCities } from '../../services/cityService';
import { citySlug } from '../../services/slug';
import { useRoadmap } from '../../hooks/useRoadmap';

/** What a riad, trek, event or food card shows once opened (MSJ-377). Only real catalogue fields: no price, rating or availability. */
export interface ExperienceDetailItem {
  title: string;
  subtitle?: string;
  image: string;
  description: string;
  city?: string;
  tags?: string[];
  facts?: { label: string; value: string }[];
  itinerary?: { day: number; title: string; description: string }[];
}

interface Props {
  item: ExperienceDetailItem | null;
  onClose: () => void;
  /** Opens the city guide (/destinations/<slug>). Hidden when not given or the city is not in the catalogue. */
  onOpenCity?: (slug: string) => void;
}

export const ExperienceDetail: React.FC<Props> = ({ item, onClose, onOpenCity }) => {
  const { t } = useI18n();
  const ct = useContentText(); // MSJ-485: French and Spanish catalogue text
  useCities();
  const { isInRoadmap, addToRoadmap } = useRoadmap();
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!item) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [item, onClose]);

  if (!item) return null;
  const city = item.city ? findCity(item.city) : undefined;
  const inTrip = city ? isInRoadmap(city.id) : false;

  return createPortal(
    <div className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center bg-slate-900/50 p-0 sm:p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="experience-detail-title" onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl">
        <div className="relative h-56 sm:h-72">
          <SmartImage src={item.image} alt={item.title} className="h-full w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent pointer-events-none" />
          <button ref={closeRef} type="button" onClick={onClose} aria-label={t('common.close')}
            className="absolute top-4 end-4 rounded-full bg-white/90 p-2 text-slate-700 hover:bg-white">
            <X className="h-5 w-5" />
          </button>
          <div className="absolute bottom-5 start-6 end-6 text-white">
            {item.subtitle && <p className="text-[11px] font-bold uppercase tracking-widest text-white/80">{ct(item.subtitle)}</p>}
            <h2 id="experience-detail-title" className="text-2xl sm:text-3xl font-serif font-bold">{ct(item.title)}</h2>
          </div>
        </div>

        <div className="space-y-6 p-6">
          <p className="text-slate-700 leading-relaxed">{ct(item.description)}</p>

          {item.facts && item.facts.length > 0 && (
            <dl className="grid grid-cols-2 gap-3">
              {item.facts.map((f) => (
                <div key={f.label} className="rounded-2xl bg-slate-50 p-3">
                  <dt className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{f.label}</dt>
                  <dd className="text-sm font-semibold text-slate-900">{ct(f.value)}</dd>
                </div>
              ))}
            </dl>
          )}

          {item.tags && item.tags.length > 0 && (
            <section>
              <h3 className="mb-2 text-sm font-bold text-slate-900">{t('detail.highlights')}</h3>
              <ul className="flex flex-wrap gap-2">
                {item.tags.map((tag) => <li key={tag} className="rounded-lg bg-slate-50 px-2 py-1 text-xs font-semibold text-slate-700">{ct(tag)}</li>)}
              </ul>
            </section>
          )}

          {item.itinerary && item.itinerary.length > 0 && (
            <section>
              <h3 className="mb-2 text-sm font-bold text-slate-900">{t('detail.itinerary')}</h3>
              <ol className="space-y-3">
                {item.itinerary.map((d) => (
                  <li key={d.day} className="rounded-2xl border border-slate-100 p-3">
                    <p className="text-xs font-bold text-gold-deep">{t('detail.day', { n: String(d.day) })}</p>
                    <p className="font-semibold text-slate-900">{ct(d.title)}</p>
                    <p className="text-sm text-slate-600">{ct(d.description)}</p>
                  </li>
                ))}
              </ol>
            </section>
          )}

          <p className="text-xs text-slate-500">{t('detail.noPrice')}</p>

          {city && (
            <div className="flex flex-col sm:flex-row gap-3">
              <button type="button" disabled={inTrip} onClick={() => addToRoadmap(city.id)}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-slate-900 py-3 text-sm font-bold text-white hover:bg-cedar disabled:bg-emerald-600">
                {inTrip ? <Check className="h-4 w-4" aria-hidden="true" /> : <Plus className="h-4 w-4" aria-hidden="true" />}
                {inTrip ? t('detail.inTrip', { city: city.name }) : t('detail.addCity', { city: city.name })}
              </button>
              {onOpenCity && (
                <button type="button" onClick={() => { onClose(); onOpenCity(citySlug(city)); }}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 py-3 text-sm font-bold text-slate-800 hover:bg-slate-50">
                  <MapPin className="h-4 w-4" aria-hidden="true" /> {t('detail.openCity', { city: city.name })} <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
};
