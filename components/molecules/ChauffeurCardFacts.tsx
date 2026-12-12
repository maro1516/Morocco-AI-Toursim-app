// Car rental with a chauffeur: the facts under a driver's catalogue card. Price only when the driver set it;
// traveller reviews only when an admin published verified ones; external ratings always labelled as external,
// with the platform, the date they were copied and a link to the public page (no logo, no star picture).
import React from 'react';
import { Car, Languages, ShieldCheck, Star, ExternalLink } from 'lucide-react';
import { useChauffeurI18n } from '../../services/i18nChauffeur';
import { platformLabel, type ChauffeurCardInfo } from '../../services/chauffeurs';

export const ChauffeurCardFacts: React.FC<{ info: ChauffeurCardInfo }> = ({ info }) => {
  const { ct, lang } = useChauffeurI18n();
  const date = (d: string) => {
    const parsed = new Date(`${d}T12:00:00`);
    return Number.isNaN(parsed.getTime()) ? d : parsed.toLocaleDateString(lang === 'en' ? 'en-GB' : lang, { day: 'numeric', month: 'short', year: 'numeric' });
  };
  return (
    <div className="mt-2 space-y-1.5 text-xs text-slate-600" data-chauffeur-facts>
      <p className="flex items-center gap-1.5 font-semibold text-slate-700">
        <Car className="w-3.5 h-3.5" aria-hidden="true" />
        {[info.vehicle, ct('card.seats', { n: info.seats }), info.airConditioning ? ct('card.ac') : null].filter(Boolean).join(' · ')}
      </p>
      {info.languages.length > 0 && (
        <p className="flex items-center gap-1.5"><Languages className="w-3.5 h-3.5" aria-hidden="true" />{ct('card.languages', { langs: info.languages.join(', ') })}</p>
      )}
      {(info.licenceChecked || info.insuranceChecked) && (
        <p className="flex items-center gap-1.5 text-emerald-700">
          <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
          {[info.licenceChecked ? ct('card.licence') : null, info.insuranceChecked ? ct('card.insurance') : null].filter(Boolean).join(' · ')}
        </p>
      )}
      <p className="font-semibold text-slate-700" data-chauffeur-price>
        {info.priceMad !== null && info.priceMad > 0 ? ct('card.perDay', { price: info.priceMad }) : ct('card.priceOnRequest')}
      </p>
      <p className="flex items-center gap-1.5" data-chauffeur-reviews>
        <Star className="w-3.5 h-3.5" aria-hidden="true" />
        {info.reviews
          ? ct(info.reviews.count === 1 ? 'card.reviewsOne' : 'card.reviews', { avg: info.reviews.average, n: info.reviews.count })
          : ct('card.noReviews')}
      </p>
      {info.external.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2" data-external-ratings>
          <ul className="space-y-1">
            {info.external.map((r) => {
              const platform = platformLabel(r, ct('platform.other'));
              return (
                <li key={`${r.platform}-${r.platformName ?? ''}`}>
                  <span className="font-semibold text-slate-700">{ct('card.external', { platform, score: r.score, scale: r.scale })}</span>
                  {r.reviewCount !== null && <span>{' · '}{ct('card.externalCount', { n: r.reviewCount })}</span>}
                  <span>{' · '}{ct('card.externalChecked', { date: date(r.checkedOn) })}</span>
                  {' · '}
                  <a href={r.sourceUrl} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-0.5 font-semibold text-cedar underline">
                    {ct('card.externalSource', { platform })}<ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </a>
                </li>
              );
            })}
          </ul>
          <p className="mt-1 text-[11px] text-slate-500">{ct('card.externalNote')}</p>
        </div>
      )}
    </div>
  );
};
