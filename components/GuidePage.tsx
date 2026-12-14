import React from 'react';
import { useI18n } from '../services/i18n';
import { pageTitle } from '../services/brand';
import guides from '../data/guides.json';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { localGuidesMeta, localPageTitle } from '../services/pageMeta';
import { useContentText } from '../services/contentI18n';
import { SmartImage } from './SmartImage';
import { PhotoCredit } from './atoms/PhotoCredit';
import { RichText } from './atoms/RichText';
import { useFlowI18n } from '../services/i18nFlow';
import { ShareButton } from './molecules/ShareButton';

export interface Guide {
  datePublished: string;
  dateModified: string;
  slug: string; title: string; metaTitle: string; description: string; city: string; image: string; intro: string;
  sections: { heading: string; paragraphs?: string[]; list?: string[] }[];
  faq: { q: string; a: string }[];
  /** MSJ-443: a named author, only when a real one is confirmed. */
  author?: { name: string; bio?: string };
  plan?: { cities: string[]; days: number };
}
export const GUIDES = guides as Guide[];

type Go = (tab: string, opts?: { city?: string; guide?: string }) => void;
const link = 'text-cedar font-semibold underline underline-offset-2 hover:text-gold';

/** One travel guide (same text as the pre-rendered /guides/<slug> page). */
export const GuidePage: React.FC<{ slug: string; go: Go }> = ({ slug, go }) => {
  const { t, lang } = useI18n();
  const gt = useContentText('guides'); // MSJ-485: guide text in French and Spanish
  const { ft } = useFlowI18n();
  const g = GUIDES.find((x) => x.slug === slug);
  // A guide's own title stays in the guide's language (its text is English only); MSJ-482: the fallback follows the reader.
  useDocumentMeta(g?.metaTitle ?? (lang === 'en' ? pageTitle('Travel guides') : localPageTitle(t('footer.guides'), lang)), g?.description ?? '', g ? `/guides/${g.slug}` : '/guides', true, { image: g?.image, type: g ? 'article' : 'website' });
  if (!g) return <GuidesIndex go={go} />;
  return (
    <article className="max-w-3xl mx-auto px-4 md:px-6 py-10 md:py-14 text-slate-700">
      <nav aria-label={t('guides.breadcrumb')} className="text-sm text-slate-500 mb-4">
        <button type="button" className="inline-flex items-center min-h-[44px] hover:text-gold" onClick={() => go('home')}>{t('nav.home')}</button> ›{' '}
        <button type="button" className="inline-flex items-center min-h-[44px] hover:text-gold" onClick={() => go('guides')}>{t('footer.guides')}</button>
      </nav>
      <h1 className="text-3xl md:text-5xl font-serif font-bold text-slate-900 mb-3 leading-tight">{gt(g.title)}</h1>
      <p className="text-sm text-slate-500 mb-6">
        {t(g.author?.name ? 'guide.bylineBy' : 'guide.byline', { name: g.author?.name ?? '', date: new Date(`${g.dateModified}T00:00:00Z`).toLocaleDateString(lang === 'ar' ? 'ar-MA' : lang === 'fr' ? 'fr-FR' : lang === 'es' ? 'es-ES' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) })}
      </p>
      <figure className="mb-8">
        <div className="relative rounded-3xl overflow-hidden aspect-video bg-slate-100">
          <SmartImage src={g.image} alt={g.title} eager className="w-full h-full object-cover" />
        </div>
        <figcaption><PhotoCredit src={g.image} className="mt-2" /></figcaption>
      </figure>
      <p className="text-lg leading-relaxed mb-8">{gt(g.intro)}</p>
      {g.sections.map((s) => (
        <section key={s.heading} className="mb-8">
          <h2 className="text-2xl font-serif font-bold text-slate-900 mb-3">{gt(s.heading)}</h2>
          {s.paragraphs?.map((p) => <p key={p.slice(0, 40)} className="mb-3 leading-relaxed"><RichText text={gt(p)} /></p>)}
          {s.list && <ul className="list-disc pl-6 space-y-2">{s.list.map((l) => <li key={l.slice(0, 40)}><RichText text={gt(l)} /></li>)}</ul>}
        </section>
      ))}
      {/* MSJ-415: the guide hands its itinerary to the planner (?guide=<slug>), so reading leads to planning. */}
      <div className="flex flex-wrap gap-3 my-10">
        <a href={`/planner?guide=${g.slug}`} data-load-guide
          onClick={(e) => { e.preventDefault(); go('planner'); window.history.replaceState(null, '', `/planner?guide=${g.slug}`); }}
          className="inline-flex items-center min-h-[48px] px-5 py-3 rounded-2xl bg-gold text-white font-bold hover:bg-cedar">{ft('guide.load')}</a>
        <button type="button" onClick={() => go('destinations', { city: g.city })} className="min-h-[48px] px-5 py-3 rounded-2xl bg-slate-900 text-white font-bold hover:bg-cedar">{ft('guide.seeDestination')}</button>
        {/* MSJ-203: share the public guide page (share sheet or copied link). */}
        <ShareButton path={`/guides/${g.slug}`} title={g.title} text={g.description} />
      </div>
      <section>
        <h2 className="text-2xl font-serif font-bold text-slate-900 mb-3">{t('guides.faq')}</h2>
        {g.faq.map((f) => (
          <details key={f.q} className="mb-3 rounded-2xl bg-white border border-slate-100 p-4">
            <summary className="font-semibold cursor-pointer text-slate-900">{gt(f.q)}</summary>
            <p className="mt-2">{gt(f.a)}</p>
          </details>
        ))}
      </section>
      {/* MSJ-443: the author box, shown only when data/guides.json names a real author. */}
      {g.author?.name && (
        <aside className="mt-10 rounded-2xl bg-slate-50 p-5" data-guide-author>
          <h2 className="text-lg font-serif font-bold text-slate-900 mb-2">{t('guide.aboutAuthor')}</h2>
          <p className="text-sm leading-relaxed"><strong className="text-slate-900">{g.author.name}</strong>{g.author.bio ? `: ${gt(g.author.bio)}` : ''}</p>
        </aside>
      )}
    </article>
  );
};

export const GuidesIndex: React.FC<{ go: Go }> = ({ go }) => {
  const { t, lang } = useI18n();
  const gt = useContentText('guides'); // MSJ-485
  const localMeta = localGuidesMeta(lang); // MSJ-482: null in English
  useDocumentMeta(localMeta?.title ?? pageTitle('Morocco Travel Guides'), localMeta?.description ?? 'Practical Morocco travel guides: Marrakech in 3 days, how to plan a Sahara desert trip, and the best time to visit each region.', '/guides');
  return (
    <div className="max-w-5xl mx-auto px-4 md:px-6 py-10 md:py-14">
      <h1 className="text-3xl md:text-5xl font-serif font-bold text-slate-900 mb-4">{t('guides.index.title')}</h1>
      <p className="text-slate-600 mb-8 max-w-2xl">{t('guides.index.text')}</p>
      <div className="grid md:grid-cols-3 gap-6">
        {GUIDES.map((g) => (
          <a key={g.slug} href={`/guides/${g.slug}`} onClick={(e) => { e.preventDefault(); go('guide', { guide: g.slug }); }}
            className="group block bg-white rounded-3xl overflow-hidden border border-slate-100 shadow-sm hover:shadow-lg transition-shadow">
            <div className="aspect-video bg-slate-100"><SmartImage src={g.image} alt={g.title} className="w-full h-full object-cover" /></div>
            <div className="p-5">
              <h2 className="font-serif font-bold text-lg text-slate-900 group-hover:text-cedar">{gt(g.title)}</h2>
              <p className="text-sm text-slate-600 mt-2 line-clamp-3">{gt(g.description)}</p>
              <span className={`${link} text-sm inline-block mt-3`}>{t('guides.read')}</span>
            </div>
          </a>
        ))}
      </div>
    </div>
  );
};
