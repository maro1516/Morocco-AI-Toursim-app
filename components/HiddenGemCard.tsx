import React, { useEffect, useState } from 'react';
import { Gem } from 'lucide-react';
import { useI18n } from '../services/i18n';
import { currentGem, type HiddenGem } from '../services/hiddenGems';
import { HIDDEN_GEMS_ENABLED } from '../services/brand';

// MSJ-248: this week's hidden gem, chosen by a person. Hidden when none is published (no placeholder),
// and before migration 025 exists. Partner suggestions and paid placements are labelled.
export const HiddenGemCard: React.FC = () => {
  const { t, lang } = useI18n();
  const [gem, setGem] = useState<HiddenGem | null>(null);
  useEffect(() => {
    if (!HIDDEN_GEMS_ENABLED) return; // off until migration 025 is applied (data/site.json hiddenGemsEnabled)
    let live = true;
    void currentGem().then((g) => { if (live) setGem(g); });
    return () => { live = false; };
  }, []);
  if (!gem) return null;
  const title = gem.title[lang] || gem.title.en;
  const body = gem.body[lang] || gem.body.en;
  return (
    <section aria-labelledby="gem-title" className="rounded-3xl overflow-hidden bg-cedar text-white grid sm:grid-cols-[1fr_1.2fr]">
      {gem.imageUrl && <img src={gem.imageUrl} alt={gem.place} loading="lazy" className="w-full h-48 sm:h-full object-cover" />}
      <div className="p-6">
        <p className="text-xs font-bold uppercase tracking-widest text-gold-soft flex items-center gap-2">
          <Gem className="w-4 h-4" aria-hidden="true" /> {t('gem.label')}
          {gem.sponsored && <span className="rounded-full bg-white/15 px-2 py-0.5 normal-case tracking-normal">{t('gem.sponsored')}</span>}
        </p>
        <h2 id="gem-title" className="mt-2 text-2xl font-serif font-bold">{title}</h2>
        <p className="text-sm text-white/80">{gem.place}{gem.cityName ? ` · ${gem.cityName}` : ''}</p>
        <p className="mt-3 text-white/90">{body}</p>
        {gem.suggestedBy && <p className="mt-3 text-xs text-white/70">{t('gem.suggested', { name: gem.suggestedBy })}</p>}
      </div>
    </section>
  );
};
