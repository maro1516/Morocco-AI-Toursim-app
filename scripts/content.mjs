// Content helpers shared by the page build (prerender.mjs) and the content lint.

// French and English names of the same place compare equal ("Jardin Majorelle" = "Majorelle Garden").
const SAME = { jardin: 'garden', jardins: 'gardens', palais: 'palace', mosquee: 'mosque', medersa: 'madrasa', place: 'square', tour: 'tower', porte: 'gate', bab: 'gate', musee: 'museum', plage: 'beach', cascades: 'falls',
  // MSJ-279: spellings of the same place seen on the site.
  oudaya: 'udayas', udaya: 'udayas', oudayas: 'udayas', cape: 'cap', lahdim: 'hedim', qarawiyyin: 'quaraouiyine', karaouiyine: 'quaraouiyine' };
const FILLER = new Set(['the', 'de', 'du', 'des', 'la', 'le', 'les', 'of', 'el', 'al', 'film']);

/** Comparison key for a place name: accents, case, word order and FR/EN place words ignored. */
export function nameKey(s) {
  return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .split(/[^a-z0-9]+/).filter((w) => w && !FILLER.has(w)).map((w) => SAME[w] ?? w).sort().join(' ');
}

/** "Main things to see": the highlights, then landmarks not already named, without duplicates. */
export function thingsToSee(city) {
  const seen = new Set();
  const out = [];
  const landmarks = (city.places ?? []).filter((p) => p.category === 'Landmark').map((p) => p.name);
  for (const name of [...(city.highlights ?? []), ...landmarks]) {
    const k = nameKey(name);
    if (!seen.has(k)) { seen.add(k); out.push(name); }
  }
  return out;
}

import { createHash } from 'node:crypto';

/**
 * Direct upload.wikimedia.org thumbnail for a Special:FilePath URL (no redirect, so social
 * crawlers that do not follow redirects get the image). MediaWiki stores a file under
 * /<md5[0]>/<md5[0..1]>/ of its name with spaces as underscores. Width 1280 is a standard step.
 */
export function commonsDirect(url, width = 1280) {
  const m = url?.match(/Special:FilePath\/([^?]+)/);
  if (!m) return url;
  const name = decodeURIComponent(m[1]).replace(/ /g, '_');
  const h = createHash('md5').update(name).digest('hex');
  const enc = encodeURIComponent(name).replace(/%2C/g, ',').replace(/%28/g, '(').replace(/%29/g, ')').replace(/'/g, '%27');
  return `https://upload.wikimedia.org/wikipedia/commons/thumb/${h[0]}/${h.slice(0, 2)}/${enc}/${width}px-${enc}`;
}
