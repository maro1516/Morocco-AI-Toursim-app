import React from 'react';
import { ChevronDown, LifeBuoy, Mail } from 'lucide-react';
import { SUPPORT_TOPICS, SUPPORT_EMAIL } from '../services/support';
import { useI18n } from '../services/i18n';
import { RichText } from './atoms/RichText';
import { openAssistant } from '../services/assistant';
import { ContactForm } from './ContactForm';
import { featureOn } from '../config/features';

/** Public FAQ (/faq): the same answers as the help chat, in the chosen language. */
export const FaqPage: React.FC = () => {
  const { t, lang } = useI18n();
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 md:py-20">
      <h1 className="mb-3 font-serif text-3xl font-bold text-slate-900 md:text-4xl">{t('faq.title')}</h1>
      <p className="mb-8 text-slate-600">{t('faq.intro')}</p>

      <div className="space-y-3">
        {SUPPORT_TOPICS.map((topic) => (
          <details key={topic.id} id={topic.id} className="group rounded-2xl border border-slate-100 bg-white p-5 open:shadow-md">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-bold text-slate-900 [&::-webkit-details-marker]:hidden">
              {topic.question[lang]}
              <ChevronDown className="h-5 w-5 shrink-0 text-slate-400 transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <RichText text={topic.answer[lang]} className="mt-3 text-sm leading-relaxed text-slate-600" />
          </details>
        ))}
      </div>

      {/* MSJ-332: the contact form writes a lead (submit_lead); on where migration 033 is applied. */}
      {featureOn('contact_form') && (
        <section id="contact" className="mt-10 rounded-3xl border border-slate-100 bg-white p-6 md:p-8">
          <ContactForm />
        </section>
      )}

      <section className="mt-10 rounded-3xl bg-slate-900 p-6 text-white md:p-8">
        <h2 className="mb-2 text-xl font-bold">{t('faq.more')}</h2>
        <p className="mb-5 text-sm text-white/70">{t('faq.moreSub')}</p>
        <div className="flex flex-col gap-3 sm:flex-row">
          <button type="button" onClick={() => openAssistant('support')}
            className="flex items-center justify-center gap-2 rounded-xl bg-gold px-5 py-3 text-sm font-bold hover:bg-cedar">
            <LifeBuoy className="h-4 w-4" aria-hidden="true" /> {t('footer.help')}
          </button>
          <a href={`mailto:${SUPPORT_EMAIL}`}
            className="flex items-center justify-center gap-2 rounded-xl bg-white/10 px-5 py-3 text-sm font-bold hover:bg-white/20">
            <Mail className="h-4 w-4" aria-hidden="true" /> {SUPPORT_EMAIL}
          </a>
        </div>
      </section>
    </div>
  );
};
