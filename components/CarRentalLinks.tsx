// Self-drive car rental: one card per company (Hertz, Budget) with its office cities and a link to its official
// Morocco page. No prices or ratings are shown; the link opens the company's site in a new tab.
import React from 'react';
import { Car, ExternalLink } from 'lucide-react';
import { useI18n } from '../services/i18n';
import { CAR_RENTAL_COPY, SELF_DRIVE_RENTALS } from '../services/carRentals';

export const CarRentalLinks: React.FC = () => {
  const { lang } = useI18n();
  const c = CAR_RENTAL_COPY[lang] ?? CAR_RENTAL_COPY.en;
  return (
    <section aria-labelledby="car-rental-title" className="mt-12 border-t border-slate-200 pt-8" data-car-rental>
      <h2 id="car-rental-title" className="font-serif text-2xl font-bold text-slate-900 mb-2">{c.title}</h2>
      <p className="text-slate-600 max-w-2xl mb-5">{c.intro}</p>
      <ul className="grid gap-3 sm:grid-cols-2">
        {SELF_DRIVE_RENTALS.map((r) => (
          <li key={r.id} className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4">
            <Car className="w-5 h-5 text-gold-deep shrink-0 mt-1" aria-hidden="true" />
            <div className="flex-1 min-w-0">
              <p className="font-bold text-slate-900">{r.name}</p>
              <p className="text-sm text-slate-600">{c.places.replace('{places}', r.places.join(', '))}</p>
              <a
                href={r.url}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-flex items-center gap-1 min-h-[44px] text-sm font-bold text-cedar hover:text-gold-deep"
              >
                {c.book.replace('{name}', r.name)}
                <ExternalLink className="w-4 h-4" aria-hidden="true" />
              </a>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
};
