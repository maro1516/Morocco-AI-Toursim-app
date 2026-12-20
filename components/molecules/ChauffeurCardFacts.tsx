// Car rental with a chauffeur: the facts under a driver's catalogue card. Price only when the driver set it;
// traveller reviews only when an admin published verified ones; external ratings always labelled as external,
// with the platform, the date they were copied and a link to the public page (no logo, no star picture).
import React from 'react';
import { Car, Languages, ShieldCheck, Star, ExternalLink, Clock, Users, CalendarX, Accessibility } from 'lucide-react';
import { useChauffeurI18n } from '../../services/i18nChauffeur';
import { platformLabel, type ChauffeurCardInfo } from '../../services/chauffeurs';
import { cancellationText, durationText, isFreeCancellation, type GroupType } from '../../services/offerTerms';
import type { ChauffeurKey } from '../../services/i18nChauffeur';

const GROUP_KEY: Record<GroupType, ChauffeurKey> = {
  private: 'card.group.private', small_group: 'card.group.small_group', shared: 'card.group.shared',
};

export const ChauffeurCardFacts: React.FC<{ info: ChauffeurCardInfo }> = ({ info }) => {
  const { ct, lang } = useChauffeurI18n();
  const date = (d: string) => {
    const parsed = new Date(`${d}T12:00:00`);
    return Number.isNaN(parsed.getTime()) ? d : parsed.toLocaleDateString(lang === 'en' ? 'en-GB' : lang, { day: 'numeric', month: 'short', year: 'numeric' });
  };
  const month = (d: string) => {
    const parsed = new Date(`${d.slice(0, 10)}T12:00:00`);
    return Number.isNaN(parsed.getTime()) ? d : parsed.toLocaleDateString(lang === 'en' ? 'en-GB' : lang, { month: 'long', year: 'numeric' });
  };
  // Older callers and databases without migration 20261219000100 give no facts: nothing extra is shown then.
  const f = info.facts;
  const reviewsList = info.latestReviews ?? [];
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
      {f && (f.durationMinutes !== null || f.groupType) && (
        <p className="flex items-center gap-1.5" data-offer-facts>
          {f.durationMinutes !== null ? <Clock className="w-3.5 h-3.5" aria-hidden="true" /> : <Users className="w-3.5 h-3.5" aria-hidden="true" />}
          {[f.durationMinutes !== null ? ct('card.duration', { d: durationText(f.durationMinutes, lang) }) : null,
            f.groupType ? ct(GROUP_KEY[f.groupType]) : null].filter(Boolean).join(' · ')}
        </p>
      )}
      {f?.included && <p data-offer-included>{ct('card.included', { text: f.included })}</p>}
      {f?.notIncluded && <p data-offer-not-included>{ct('card.notIncluded', { text: f.notIncluded })}</p>}
      {f?.accessibility && (
        <p className="flex items-center gap-1.5" data-offer-access><Accessibility className="w-3.5 h-3.5" aria-hidden="true" />{ct('card.access', { text: f.accessibility })}</p>
      )}
      <p className={`flex items-center gap-1.5 ${isFreeCancellation(f?.cancellation) ? 'text-emerald-700 font-semibold' : ''}`} data-offer-cancellation>
        <CalendarX className="w-3.5 h-3.5" aria-hidden="true" />{cancellationText(f?.cancellation ?? null, lang)}
      </p>
      <p className="font-semibold text-slate-700" data-chauffeur-price>
        {info.priceMad !== null && info.priceMad > 0 ? ct('card.perDay', { price: info.priceMad }) : ct('card.priceOnRequest')}
      </p>
      <p className="flex items-center gap-1.5" data-chauffeur-reviews>
        <Star className="w-3.5 h-3.5" aria-hidden="true" />
        {info.reviews
          ? ct(info.reviews.count === 1 ? 'card.reviewsOne' : 'card.reviews', { avg: info.reviews.average, n: info.reviews.count })
          : ct('card.noReviews')}
      </p>
      {reviewsList.length > 0 && (
        <details className="rounded-xl border border-slate-200 px-3 py-2" data-chauffeur-review-list>
          <summary className="cursor-pointer font-semibold text-cedar">{ct('card.readReviews', { n: info.reviews?.count ?? reviewsList.length })}</summary>
          <ul className="mt-2 space-y-2">
            {reviewsList.map((r, i) => (
              <li key={`${r.reviewerName}-${r.tripMonth}-${i}`}>
                <p className="font-semibold text-slate-700">{ct('card.reviewLine', { rating: r.rating, name: r.reviewerName, month: month(r.tripMonth) })}</p>
                {r.comment && <p className="text-slate-600">{r.comment}</p>}
              </li>
            ))}
          </ul>
        </details>
      )}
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
