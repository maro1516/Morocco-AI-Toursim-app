// Every Wikimedia Commons file the site shows, with where it is used. Shared by
// photo-credits.mjs and the build (the /credits page).
import fs from 'node:fs';

const read = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const fileOf = (url) => {
  const m = url?.match(/Special:FilePath\/([^?]+)/);
  return m ? decodeURIComponent(m[1]) : null;
};

/** What each site-wide illustration shows, for the /credits page (never internal keys). */
const THEME_LABELS = {
  'Erg_Chebbi_Sand_Dunes_(4804570558).jpg': 'Erg Chebbi sand dunes (illustration)',
  'Maroc_Sahara_caravane.jpg': 'Camel caravan in the Sahara (illustration)',
  'Date_palms_in_the_desert_outside_Zagora,_Morocco_(5491995474).jpg': 'Date palms outside Zagora (illustration)',
  'Riad_du_Figuier_courtyard_-_Essaouira_188.jpg': 'Riad courtyard in Essaouira (illustration)',
  'Riad_Maroc_031.JPG': 'Riad interior (illustration)',
  'Riad_monceau.jpg': 'Riad courtyard (illustration)',
  'Moroccan_food_tagine.jpg': 'Moroccan tagine (illustration)',
  'Marrakesh_spices.jpg': 'Spice stall in Marrakech (illustration)',
  'Moroccan_tea_glasses.jpg': 'Moroccan mint tea glasses (illustration)',
  'Gnaoua_(Gnawa)_musicians_performing_during_the_2010_Gnaoua_festival_in_the_city_of_Essaouira,_Morocco.jpg': 'Gnaoua musicians at the Essaouira festival (illustration)',
  'Djemaa_el_Fna.jpg': 'Jemaa el-Fnaa square, Marrakech (illustration)',
  'Bab_Bou_Jeloud_(Fes,_Marocco).jpg': 'Bab Bou Jeloud gate, Fès (illustration)',
  'Medina_of_Fes,_Marocco.jpg': 'Medina of Fès (illustration)',
  'Marrakesh_Jemaa_El_Fna.jpg': 'Jemaa el-Fnaa square, Marrakech (illustration)',
  'Chefchaouen_(Blue_City).jpg': 'Chefchaouen, the blue town (illustration)',
  'Ramparts_of_Essaouira.JPG': 'Ramparts of Essaouira (illustration)',
  "Village_d'Imlil.JPG": 'Imlil village in the High Atlas (illustration)',
  'Azrou.jpg': 'Azrou in the Middle Atlas (illustration)',
  'Aït_Benhaddou_view_from_above.jpg': 'Aït Benhaddou from above (illustration)',
  'Merzouga_Dunes_2011.jpg': 'Dunes at Merzouga (illustration)',
  'Koutoubia_Mosque,Marrakech,Morocco.jpg': 'Koutoubia Mosque, Marrakech (illustration)',
};

export function listCommonsFiles() {
  const used = new Map();
  const add = (url, where) => {
    const file = fileOf(url);
    if (!file) return;
    if (!used.has(file)) used.set(file, { file, url, usedFor: [] });
    used.get(file).usedFor.push(where);
  };
  for (const c of read('data/morocco.json')) {
    add(c.image, c.name);
    for (const p of c.places ?? []) add(p.image, `${p.name} (${c.name})`);
  }
  for (const g of read('data/guides.json')) add(g.image, `Guide: ${g.title}`);
  // Theme photos in data/photos.ts: commonsPhoto('<file>'), labelled by what the photo shows (MSJ-278).
  const src = fs.readFileSync('data/photos.ts', 'utf8');
  for (const [, key, file] of src.matchAll(/(\w+):\s*commonsPhoto\('([^']+)'/g)) {
    const name = decodeURIComponent(file);
    add(`Special:FilePath/${file}`, THEME_LABELS[name] ?? `Illustration (${key})`);
  }
  // One mention per place within an entry.
  for (const u of used.values()) u.usedFor = [...new Set(u.usedFor)];
  return [...used.values()].sort((a, b) => a.file.localeCompare(b.file));
}
