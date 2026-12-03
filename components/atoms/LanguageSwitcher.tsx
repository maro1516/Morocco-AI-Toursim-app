import React from 'react';
import { LANGS, LANG_NAME, setLang, useI18n } from '../../services/i18n';

/** EN / FR / ع segmented control. The choice is remembered and sets the page direction. */
export const LanguageSwitcher: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { lang, t } = useI18n();
  return (
    <div role="group" aria-label={t('nav.language')} className={`inline-flex rounded-full bg-slate-100 p-0.5 ${className}`}>
      {LANGS.map((l) => (
        <button
          key={l.code}
          type="button"
          lang={l.code}
          onClick={() => setLang(l.code)}
          aria-pressed={lang === l.code}
          aria-label={LANG_NAME[l.code]}
          title={LANG_NAME[l.code]}
          className={`min-w-[2rem] rounded-full px-2 py-1 text-xs font-bold transition-colors ${
            lang === l.code ? 'bg-white text-cedar shadow-sm' : 'text-slate-500 hover:text-cedar'
          }`}
        >
          {l.label}
        </button>
      ))}
    </div>
  );
};
