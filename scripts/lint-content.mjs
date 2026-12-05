// Content lint for the destination pages (MSJ-169). Reads the same data the pages are built
// from and writes docs/content-gaps.md.
//   errors (exit 1): duplicate items in a list; the same kind of figure with different values on one page
//   gaps (listed only, for MSJ-154): highlights without a description, sections with fewer than 2 items
// It never fills gaps: missing facts must come from a source, not from this script.
import fs from 'node:fs';
import { nameKey, thingsToSee } from './content.mjs';

const read = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const cities = read('data/morocco.json');
const notes = read('data/destination_notes.json');
const guides = read('data/guides.json');

const errors = [];
const gaps = [];
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();

function dupes(list) {
  const seen = new Map();
  for (const item of list) {
    const k = nameKey(item);
    seen.set(k, (seen.get(k) ?? 0) + 1);
  }
  return [...seen].filter(([, n]) => n > 1).map(([k]) => k);
}

/** Heights and lengths written as "150 m", "150 metres", "well over 100 metres", "4,167 m". */
function figures(text) {
  const out = [];
  const re = /(?:(up to|over|well over|about|around|nearly|more than)\s+)?(\d[\d,.]*)\s*(m|metres|meters|km|kilometres)\b/gi;
  for (const m of text.matchAll(re)) {
    const unit = m[3].toLowerCase().startsWith('k') ? 'km' : 'm';
    out.push({ value: Number(m[2].replace(/,/g, '')), unit, phrase: m[0] });
  }
  return out;
}

for (const c of cities) {
  const slug = c.slug;
  const landmarks = (c.places ?? []).filter((p) => p.category === 'Landmark');
  const experiences = (c.places ?? []).filter((p) => p.category !== 'Landmark');

  // 1. duplicates inside each list, and in the "main things to see" list the page builds
  for (const [name, list] of [
    ['highlights', c.highlights ?? []],
    ['tags', c.tags ?? []],
    ['places', (c.places ?? []).map((p) => p.name)],
    ['tips', notes[slug]?.tips ?? []],
    // the page's "main things to see" answer joins highlights and landmark names
    ['"main things to see" as built', thingsToSee(c)],
  ]) {
    for (const d of dupes(list)) errors.push(`${slug} | duplicate in ${name}: "${d}"`);
  }

  // 2. one kind of figure, several values on the same page (e.g. dune height 100 m vs 150 m)
  const texts = [c.description, notes[slug]?.whyGo, ...(notes[slug]?.tips ?? []), ...(c.places ?? []).map((p) => p.description)]
    .filter(Boolean).join(' \n ');
  const metres = figures(texts).filter((f) => f.unit === 'm' && f.value >= 20 && f.value < 1000);
  const values = [...new Set(metres.map((f) => f.value))];
  if (values.length > 1) errors.push(`${slug} | conflicting heights on one page: ${metres.map((f) => `"${f.phrase}"`).join(' vs ')}`);

  // 3. gaps to fill from sources later
  // MSJ-167: destinations without coordinates get no map; list them so the coordinates get sourced.
  const co = c.coordinates;
  if (!co || !Number.isFinite(co.lat) || !Number.isFinite(co.lng)) gaps.push(`${slug} | no coordinates: map hidden`);
  if ((c.highlights ?? []).length) gaps.push(`${slug} | highlights have names but no description (${c.highlights.length})`);
  if (landmarks.length < 2) gaps.push(`${slug} | ${landmarks.length} landmark${landmarks.length === 1 ? '' : 's'} (fewer than 2)`);
  if (experiences.length < 2) gaps.push(`${slug} | ${experiences.length} experience${experiences.length === 1 ? '' : 's'} (fewer than 2)`);
  if (!notes[slug]) gaps.push(`${slug} | no destination notes yet (page is noindex until MSJ-154)`);
}

// MSJ-277: a named venue (hotel, restaurant, activity) may only show a photo of itself, so no venue may reuse
// a photo used by another venue or by a destination.
const fileOf = (url) => url?.match(/Special:FilePath\/([^?]+)/)?.[1] ?? url;
const photoUse = new Map();
for (const c of cities) {
  photoUse.set(fileOf(c.image), [...(photoUse.get(fileOf(c.image)) ?? []), c.name]);
  for (const p of c.places ?? []) if (p.image && p.category !== 'Landmark') photoUse.set(fileOf(p.image), [...(photoUse.get(fileOf(p.image)) ?? []), `${p.name} (${c.name})`]);
}
for (const c of cities) for (const p of c.places ?? []) {
  if (!p.image || p.category === 'Landmark') continue;
  const users = photoUse.get(fileOf(p.image)) ?? [];
  if (users.length > 1) errors.push(`${c.slug} | venue "${p.name}" shares its photo with ${users.filter((u) => u !== `${p.name} (${c.name})`).join(', ')}: use a photo of the venue or none`);
}

// MSJ-285: a guide links every destination it names in its sections (first mention is enough).
const strip = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
for (const g of guides) {
  const text = g.sections.flatMap((s) => [...(s.paragraphs ?? []), ...(s.list ?? [])]).join('\n');
  for (const c of cities) {
    const names = [...new Set([c.name, ...c.name.split(' & ')].flatMap((n) => [n, strip(n)]))];
    const named = names.some((n) => new RegExp(`(?<![\\p{L}])${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}])`, 'u').test(text));
    if (named && !text.includes(`(/destinations/${c.slug})`)) errors.push(`guide ${g.slug} | names ${c.name} without linking /destinations/${c.slug}`);
  }
}

// Guides: duplicate FAQ questions and the same height given differently across a guide and the destination it covers.
for (const g of guides) {
  for (const d of dupes(g.faq.map((f) => f.q))) errors.push(`guide ${g.slug} | duplicate FAQ question: "${d}"`);
}
const site = [
  ...guides.map((g) => ({ where: `guide ${g.slug}`, text: [g.intro, ...g.sections.flatMap((s) => [...(s.paragraphs ?? []), ...(s.list ?? [])])].join(' ') })),
  ...cities.map((c) => ({ where: c.slug, text: [c.description, notes[c.slug]?.whyGo, ...(c.places ?? []).map((p) => p.description)].filter(Boolean).join(' ') })),
];
const dunes = site.flatMap((s) => (s.text.match(/[^.]*dunes?[^.]*\d+\s*(?:m|metres)\b[^.]*/gi) ?? []).map((sent) => ({ where: s.where, figs: figures(sent).filter((f) => f.unit === 'm') })));
const duneValues = [...new Set(dunes.flatMap((d) => d.figs.map((f) => `${f.phrase.replace(/\d.*/, '').trim()} ${f.value}`)))];
if (duneValues.length > 1) errors.push(`site | dune heights differ between pages: ${dunes.map((d) => `${d.where}: ${d.figs.map((f) => f.phrase).join(', ')}`).join('; ')}`);

// MSJ-345 (epic MSJ-336): youth content rules. No alcohol promotion anywhere in destination text
// (arrêté 3-177-66 of 1967, art. 28), and no promise of snow or ski lifts that cannot be sourced.
const ALCOHOL = /\b(alcohol|beer|wine|cocktails?|booze|open bar|happy hour|bottle service|vodka|whisky|whiskey|champagne|alcool|bi[eè]re|vin)\b/i;
// Sourced exception: Oukaïmeden is Morocco's high-Atlas ski area (snow-forecast.com resort guide, 2026; top lift 3,232 m).
const SKI_SOURCED = /Oukaïmeden/;
const SKI_PROMISE = /\b(ski lifts?|ski resort|ski area|guaranteed snow|skiing season)\b/i;
for (const c of cities) {
  const parts = [['description', c.description], ...(c.highlights ?? []).map((h) => ['highlight', h]), ...(c.places ?? []).map((p) => [`place ${p.name}`, `${p.name}. ${p.description ?? ''}`])];
  for (const [where, text] of parts) {
    if (ALCOHOL.test(text ?? '')) errors.push(`${c.slug} | alcohol wording in ${where}: remove it (arrêté 3-177-66, art. 28)`);
    if (SKI_PROMISE.test(text ?? '') && !SKI_SOURCED.test(text ?? '')) errors.push(`${c.slug} | ski/snow promise in ${where}: only claim what a source confirms (MSJ-337)`);
  }
}

const today = new Date().toISOString().slice(0, 10);
const md = `# Content gaps

Generated by \`node scripts/lint-content.mjs\` on ${today}. Do not edit by hand.
Errors block the build; gaps are listed for MSJ-154 and must be filled from sources, never invented.

## Errors (${errors.length})

${errors.length ? '| slug | problem |\n|---|---|\n' + errors.map((e) => `| ${e.split(' | ')[0]} | ${e.split(' | ').slice(1).join(' | ')} |`).join('\n') : 'None.'}

## Gaps (${gaps.length})

| slug | problem |
|---|---|
${gaps.map((g) => `| ${g.split(' | ')[0]} | ${g.split(' | ').slice(1).join(' | ')} |`).join('\n')}
`;
fs.mkdirSync('docs', { recursive: true });
fs.writeFileSync('docs/content-gaps.md', md);
console.log(`content lint: ${errors.length} errors, ${gaps.length} gaps (docs/content-gaps.md)`);
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
