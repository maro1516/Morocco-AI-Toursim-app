import React from 'react';
import { HeartHandshake, Hand, Camera, WifiOff, Quote } from 'lucide-react';
import { useI18n, type Key } from '../services/i18n';
import testimonials from '../data/testimonials.json';

export interface Testimonial { quote: string; name: string; from: string; date: string; source: string }

/** A testimonial is shown only when every field is filled: no anonymous or undated quotes (MSJ-391, MSJ-305). */
export const validTestimonials = (items: Partial<Testimonial>[]): Testimonial[] =>
  items.filter((i): i is Testimonial => Boolean(i.quote?.trim() && i.name?.trim() && i.from?.trim() && /^\d{4}-\d{2}$/.test(i.date ?? '') && i.source?.trim()));

const PROMISES: { icon: typeof Hand; title: Key; text: Key }[] = [
  { icon: HeartHandshake, title: 'trust.free.title', text: 'trust.free.text' },
  { icon: Hand, title: 'trust.request.title', text: 'trust.request.text' },
  { icon: Camera, title: 'trust.real.title', text: 'trust.real.text' },
  { icon: WifiOff, title: 'trust.offline.title', text: 'trust.offline.text' },
];

/**
 * MSJ-391: trust before a big decision (a riad, a desert trip). Only promises the product keeps today, and
 * traveller quotes only from data/testimonials.json (real, consented, dated). No ratings, counts or badges.
 */
export const TrustStrip: React.FC<{ items?: Partial<Testimonial>[] }> = ({ items = testimonials.items as Partial<Testimonial>[] }) => {
  const { t } = useI18n();
  const quotes = validTestimonials(items);
  return (
    <section aria-labelledby="trust-title" className="py-16 md:py-20 px-4 md:px-6">
      <div className="max-w-7xl mx-auto">
        <h2 id="trust-title" className="text-3xl md:text-4xl font-serif font-bold text-slate-900">{t('trust.title')}</h2>
        <p className="mt-2 text-slate-600 max-w-2xl">{t('trust.subtitle')}</p>
        <ul className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {PROMISES.map(({ icon: Icon, title, text }) => (
            <li key={title} className="rounded-2xl bg-white border border-slate-100 shadow-sm p-5">
              <Icon className="w-6 h-6 text-gold-deep" strokeWidth={1.75} aria-hidden="true" />
              <h3 className="mt-3 font-bold text-slate-900">{t(title)}</h3>
              <p className="mt-1 text-sm text-slate-600 leading-relaxed">{t(text)}</p>
            </li>
          ))}
        </ul>
        {quotes.length > 0 && (
          <div className="mt-10">
            <h3 className="text-xl font-serif font-bold text-slate-900">{t('trust.voices')}</h3>
            <ul className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
              {quotes.slice(0, 3).map((q) => (
                <li key={`${q.name}-${q.date}`}>
                  <figure className="h-full rounded-2xl bg-ivoire border border-slate-100 p-5">
                    <Quote className="w-5 h-5 text-gold-deep rtl:-scale-x-100" aria-hidden="true" />
                    <blockquote className="mt-2 text-slate-800 leading-relaxed">{q.quote}</blockquote>
                    <figcaption className="mt-3 text-sm text-slate-600"><span className="font-semibold text-slate-800">{q.name}</span>, {q.from} · <time dateTime={q.date}>{q.date}</time></figcaption>
                  </figure>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
};
