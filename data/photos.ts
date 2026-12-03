// Photos of the real places, served from Wikimedia Commons (free licences).
// Every URL goes through Special:FilePath, which redirects to a resized copy on
// upload.wikimedia.org; photoCredit() turns it back into the file page that
// carries the author and licence, which we link next to each photo.

import credits from './photo-credits.json';

const FILE_PATH = 'https://commons.wikimedia.org/wiki/Special:FilePath/';

/** URL of a resized Commons photo. `file` is the encoded name after "File:". */
export const commonsPhoto = (file: string, width = 960) => `${FILE_PATH}${file}?width=${width}`;

/** Commons file page (author + licence) for a photo URL, or null for other sources. */
export function photoCredit(url?: string | null): string | null {
  const m = url?.match(/Special:FilePath\/([^?]+)/);
  return m ? `https://commons.wikimedia.org/wiki/File:${m[1]}` : null;
}

export interface PhotoInfo { filePage: string; author?: string; licence?: string; licenceUrl?: string }

/**
 * Author and licence of a Commons photo, from data/photo-credits.json (written by
 * `npm run photo-credits`, MSJ-158). Until that file has the photo, only the file page is known.
 */
export function photoInfo(url?: string | null): PhotoInfo | null {
  const filePage = photoCredit(url);
  if (!filePage) return null;
  const file = decodeURIComponent(filePage.split('File:')[1]);
  const c = (credits as Record<string, { author: string; licence: string; licenceUrl: string; filePage: string }>)[file];
  return c ? { filePage: c.filePage || filePage, author: c.author, licence: c.licence, licenceUrl: c.licenceUrl } : { filePage };
}

/** Shared photos for themes that are not a single destination. */
export const PHOTOS = {
  sahara: commonsPhoto('Erg_Chebbi_Sand_Dunes_(4804570558).jpg'),
  caravan: commonsPhoto('Maroc_Sahara_caravane.jpg'),
  zagora: commonsPhoto('Date_palms_in_the_desert_outside_Zagora,_Morocco_(5491995474).jpg'),
  riad: commonsPhoto('Riad_du_Figuier_courtyard_-_Essaouira_188.jpg'),
  riadFes: commonsPhoto('Riad_Maroc_031.JPG'),
  riadMarrakech: commonsPhoto('Riad_monceau.jpg'),
  tagine: commonsPhoto('Moroccan_food_tagine.jpg'),
  spices: commonsPhoto('Marrakesh_spices.jpg'),
  tea: commonsPhoto('Moroccan_tea_glasses.jpg'),
  gnaoua: commonsPhoto('Gnaoua_(Gnawa)_musicians_performing_during_the_2010_Gnaoua_festival_in_the_city_of_Essaouira,_Morocco.jpg'),
  jemaaNight: commonsPhoto('Djemaa_el_Fna.jpg'),
  fesGate: commonsPhoto('Bab_Bou_Jeloud_(Fes,_Marocco).jpg'),
  fesMedina: commonsPhoto('Medina_of_Fes,_Marocco.jpg'),
  marrakech: commonsPhoto('Marrakesh_Jemaa_El_Fna.jpg'),
  chefchaouen: commonsPhoto('Chefchaouen_(Blue_City).jpg'),
  coast: commonsPhoto('Ramparts_of_Essaouira.JPG'),
  atlas: commonsPhoto('Village_d%27Imlil.JPG'),
  cedars: commonsPhoto('Azrou.jpg'),
  kasbah: commonsPhoto('A%C3%AFt_Benhaddou_view_from_above.jpg'),
} as const;

/** Large versions for the home banner. */
export const HERO_PHOTOS = {
  sahara: commonsPhoto('Merzouga_Dunes_2011.jpg', 1600),
  marrakech: commonsPhoto('Koutoubia_Mosque,Marrakech,Morocco.jpg', 1600),
  chefchaouen: commonsPhoto('Chefchaouen_(Blue_City).jpg', 1600),
  essaouira: commonsPhoto('Ramparts_of_Essaouira.JPG', 1600),
} as const;

/** Best shared photo for a free-text subject, used when an image is missing or fails. */
export function themePhoto(subject: string): string {
  const s = subject.toLowerCase();
  const rules: [RegExp, string][] = [
    [/desert|dune|sahara|camel|merzouga|trek/, PHOTOS.sahara],
    [/riad|hotel|stay|room|palace|pool/, PHOTOS.riad],
    [/food|tagine|tajine|cook|restaurant|dine|culinary/, PHOTOS.tagine],
    [/tea|café|cafe/, PHOTOS.tea],
    [/rug|carpet|spice|stall|pottery|bazaar|artisan|shop|craft|souk/, PHOTOS.spices],
    [/festival|music|event|gnaoua/, PHOTOS.gnaoua],
    [/chefchaouen|blue/, PHOTOS.chefchaouen],
    [/sea|beach|coast|surf|atlantic|essaouira/, PHOTOS.coast],
    [/mountain|atlas|hike|toubkal|forest/, PHOTOS.atlas],
    [/fes|fez/, PHOTOS.fesMedina],
    [/marrakech|marrakesh/, PHOTOS.marrakech],
  ];
  return rules.find(([re]) => re.test(s))?.[1] ?? PHOTOS.kasbah;
}
