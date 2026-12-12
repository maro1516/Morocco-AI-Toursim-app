// MSJ-479: the city and place type badges, the map's zoom buttons and the planner's rain-day count
// in the reader's language. Data keeps its English values (data/morocco.json, places in Supabase);
// only what is shown changes. An unknown value is shown as it is stored.
import type { Lang } from './i18n';

type Labels = Record<Lang, string>;

const CITY: Record<string, Labels> = {
  'Imperial City': { en: 'Imperial City', fr: 'Ville impériale', es: 'Ciudad imperial', ar: 'مدينة إمبراطورية' },
  'Historic Town': { en: 'Historic Town', fr: 'Ville historique', es: 'Ciudad histórica', ar: 'مدينة تاريخية' },
  'Coastal City': { en: 'Coastal City', fr: 'Ville côtière', es: 'Ciudad costera', ar: 'مدينة ساحلية' },
  'Mountain Town': { en: 'Mountain Town', fr: 'Village de montagne', es: 'Pueblo de montaña', ar: 'بلدة جبلية' },
  Desert: { en: 'Desert', fr: 'Désert', es: 'Desierto', ar: 'صحراء' },
};

const PLACE: Record<string, Labels> = {
  Landmark: { en: 'Landmark', fr: 'Site', es: 'Lugar de interés', ar: 'معلم' },
  Activity: { en: 'Activity', fr: 'Activité', es: 'Actividad', ar: 'نشاط' },
  Experience: { en: 'Experience', fr: 'Expérience', es: 'Experiencia', ar: 'تجربة' },
  Restaurant: { en: 'Restaurant', fr: 'Restaurant', es: 'Restaurante', ar: 'مطعم' },
  Hotel: { en: 'Hotel', fr: 'Hôtel', es: 'Hotel', ar: 'فندق' },
  Camp: { en: 'Camp', fr: 'Camp', es: 'Campamento', ar: 'مخيم' },
};

const ZOOM_IN: Labels = { en: 'Zoom in', fr: 'Zoomer', es: 'Acercar', ar: 'تكبير' };
const ZOOM_OUT: Labels = { en: 'Zoom out', fr: 'Dézoomer', es: 'Alejar', ar: 'تصغير' };
const TWO_FINGERS: Labels = {
  en: 'Use two fingers to move the map',
  fr: 'Utilisez deux doigts pour déplacer la carte',
  es: 'Usa dos dedos para mover el mapa',
  ar: 'استخدم إصبعين لتحريك الخريطة',
};

function pick(table: Record<string, Labels>, value: string | undefined, lang: Lang): string {
  if (!value) return '';
  const row = table[value] ?? table[Object.keys(table).find((k) => k.toLowerCase() === value.toLowerCase()) ?? ''];
  return row?.[lang] || row?.en || value;
}

export const cityCategoryLabel = (category: string | undefined, lang: Lang) => pick(CITY, category, lang);
export const placeCategoryLabel = (category: string | undefined, lang: Lang) => pick(PLACE, category, lang);
export const mapLabels = (lang: Lang) => ({ zoomIn: ZOOM_IN[lang], zoomOut: ZOOM_OUT[lang], twoFingers: TWO_FINGERS[lang] });

/** "3 days of rain", with the singular where the language has one. */
export function rainDaysLabel(n: number, lang: Lang): string {
  const one = n === 1;
  switch (lang) {
    case 'fr': return `${n} ${one || n === 0 ? 'jour' : 'jours'} de pluie`;
    case 'es': return `${n} ${one ? 'día' : 'días'} de lluvia`;
    case 'ar': return `أيام المطر: ${n}`;
    default: return `${n} ${one ? 'day' : 'days'} of rain`;
  }
}
