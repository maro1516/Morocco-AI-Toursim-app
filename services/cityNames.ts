// MSJ-481: the names French and Spanish readers know for the destinations whose English name differs
// ("Tangier" is "Tanger" in French). Only what is shown changes: data, URLs, slugs and saved trips keep
// the stored name. Arabic names wait for the Arabic proofreading (MSJ-207), so Arabic shows the stored name.
import type { Lang } from './i18n';

const LOCAL: Record<string, Partial<Record<Lang, string>>> = {
  Tangier: { fr: 'Tanger', es: 'Tánger' },
  'Ouzoud Falls': { fr: "Cascades d'Ouzoud", es: 'Cascadas de Ouzoud' },
  'Dadès Valley': { fr: 'Vallée du Dadès', es: 'Valle del Dadès' },
  'Tinghir & Todra Gorge': { fr: 'Tinghir et gorges du Todra', es: 'Tinghir y garganta del Todra' },
  'Volubilis & Moulay Idriss': { fr: 'Volubilis et Moulay Idriss', es: 'Volubilis y Moulay Idriss' },
  'Imlil & Toubkal': { fr: 'Imlil et Toubkal', es: 'Imlil y Toubkal' },
};

export function cityDisplayName(name: string, lang: Lang): string {
  return LOCAL[name]?.[lang] ?? name;
}

/** Every name a reader may type for a destination, so searching "Tanger" finds Tangier. */
export function cityNameVariants(name: string): string[] {
  return [name, ...Object.values(LOCAL[name] ?? {})];
}
