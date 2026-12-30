// Self-drive car rental from international companies with offices in Morocco (Hertz, Budget). Static list: the official
// website is the only place prices, availability and deposits are shown. We never quote, book or take payment for these.
// RAC is not listed: no Morocco office was found on its site or in search (checked 2026-12-19).
import type { Lang } from './i18n';

export interface SelfDriveRental {
  id: 'hertz' | 'budget';
  name: string;
  /** Official Morocco page of the company (https only). */
  url: string;
  /** Office cities named on the company's Morocco pages (checked 2026-12-19). */
  places: string[];
}

export const SELF_DRIVE_RENTALS: SelfDriveRental[] = [
  { id: 'hertz', name: 'Hertz', url: 'https://www.hertz.com/rentacar/location/morocco', places: ['Marrakech', 'Casablanca'] },
  { id: 'budget', name: 'Budget', url: 'https://www.budget.com/en/locations/ma/marrakech', places: ['Marrakech', 'Casablanca', 'Rabat', 'Fès', 'Ouarzazate'] },
];

export interface CarRentalCopy {
  title: string;
  intro: string;
  places: string;
  book: string;
}

export const CAR_RENTAL_COPY: Record<Lang, CarRentalCopy> = {
  en: {
    title: 'Rent a car yourself',
    intro: 'Self-drive rentals from international companies with offices in Morocco. Prices, availability and deposits are on their websites: we do not quote or book them here.',
    places: 'Offices: {places}',
    book: 'Check {name} in Morocco',
  },
  fr: {
    title: 'Louer une voiture soi-même',
    intro: 'Location sans chauffeur auprès de compagnies internationales présentes au Maroc. Les prix, disponibilités et cautions sont sur leurs sites : nous ne les affichons ni ne réservons ici.',
    places: 'Agences : {places}',
    book: 'Voir {name} au Maroc',
  },
  es: {
    title: 'Alquila un coche tú mismo',
    intro: 'Alquiler sin conductor de compañías internacionales con oficinas en Marruecos. Los precios, la disponibilidad y las fianzas están en sus webs: aquí no los mostramos ni reservamos.',
    places: 'Oficinas: {places}',
    book: 'Ver {name} en Marruecos',
  },
  ar: {
    title: 'استأجر سيارة بنفسك',
    intro: 'تأجير بدون سائق من شركات دولية لها مكاتب في المغرب. الأسعار والتوفر والضمانات موجودة على مواقعها، ولا نعرضها ولا نحجز هنا.',
    places: 'المكاتب: {places}',
    book: 'اطلع على {name} في المغرب',
  },
};
