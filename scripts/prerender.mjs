import { createHash } from 'node:crypto';
// Pre-renders every public page to static HTML after `vite build` (SEO-1..6, MSJ-145..150).
// Crawlers get a real page per URL: its own title, description, canonical, one H1,
// readable text, internal links and JSON-LD. The React app then takes over the page.
// Content comes from the same data files the app uses (no copies).
import fs from 'node:fs';
import path from 'node:path';
import { commonsDirect, thingsToSee } from './content.mjs';
import { listCommonsFiles } from './photo-files.mjs';
import { APP_SHELL_FILE, appShellHtml } from './app-shell.mjs';

const SITE = 'https://moroccoaitour.com';
// MSJ-246: one sensory line per destination (data/senses.json).
const SENSES = JSON.parse(fs.readFileSync(new URL('../data/senses.json', import.meta.url), 'utf8')).lines;
const HERO_SAHARA = 'https://commons.wikimedia.org/wiki/Special:FilePath/Merzouga_Dunes_2011.jpg'; // data/photos.ts HERO_PHOTOS.sahara
const DIST = path.resolve('dist');
// MSJ-434: the English strings of the first home render (components/HeroCarousel.tsx, AI off, no stored language).
// test/hydrateHomeMsj434.test.tsx fails if these drift from services/i18n.ts, so the page never changes under the visitor.
const HERO_EN = {
  h1: 'Your trip to Morocco, from medina to dunes',
  value: 'Mint tea on a riad rooftop, the souks at dusk, a night under Sahara stars. Pick a mood and we lay out your days, with a map and local tips.',
  start: 'Start My Morocco Trip', advisor: 'Ask the Travel Advisor', slideTitle: 'Merzouga, Sahara', slideSub: 'Endless dunes and starlit nights',
};
// MSJ-444: the same hero in French and Spanish (the first screen of /fr/ and /es/). Strings equal the
// dictionaries (hero.h1.off, hero.value, hero.s1.*, flow hero.start, hero.askAdvisor): test/hydrateHomeLang.test.ts.
const HERO_FR = {
  h1: 'Votre voyage au Maroc, de la médina aux dunes',
  value: 'Un thé à la menthe sur la terrasse d’un riad, les souks au crépuscule, une nuit sous les étoiles du Sahara. Choisissez une envie : nous dessinons vos journées, avec carte et conseils locaux.',
  start: 'Commencer mon voyage au Maroc',
  advisor: 'Demander au conseiller voyage',
  slideTitle: 'Merzouga, Sahara',
  slideSub: 'Des dunes à perte de vue et des nuits étoilées',
};
const HERO_ES = {
  h1: 'Tu viaje a Marruecos, de la medina a las dunas',
  value: 'Té de menta en la azotea de un riad, los zocos al atardecer, una noche bajo las estrellas del Sáhara. Elige un ambiente y te preparamos tus días, con mapa y consejos locales.',
  start: 'Empieza mi viaje a Marruecos',
  advisor: 'Pregunta al asesor de viajes',
  slideTitle: 'Merzouga, Sáhara',
  slideSub: 'Dunas infinitas y noches estrelladas',
};
// hreflang set for the home page: English at /, French at /fr/, Spanish at /es/ (reciprocal; x-default is English).
const homeAlternates = [
  { lang: 'en', url: '/' }, { lang: 'fr', url: '/fr/' }, { lang: 'es', url: '/es/' }, { lang: 'x-default', url: '/' },
];
const read = (f) => JSON.parse(fs.readFileSync(path.resolve(f), 'utf8'));
const cities = read('data/morocco.json');
const guides = read('data/guides.json');
const notes = read('data/destination_notes.json');
const legal = read('data/legal.json');
// MSJ-181: one flag (data/site.json aiEnabled) drives every public claim about the AI.
const SITE_CFG = read('data/site.json');
const AI_ON = SITE_CFG.aiEnabled === true;
const aiText = (t) => { const m = /^\[ai-(on|off)\] /.exec(t); return !m ? t : (m[1] === 'on') === AI_ON ? t.slice(m[0].length) : null; };
const fillN = (t) => t.replace('{n}', String(cities.length));
const entity = read('data/legal-entity.json');
const site = read('data/site.json');
const BRAND = site.brand;
const sahara = read('data/sahara.json');
const faqData = read('data/faq.json');
// MSJ-232: the pre-rendered page needs no JS to paint, so the app bundle must not compete with it. The module
// script and its modulepreloads leave the HTML; a tiny same-origin loader (the CSP forbids inline scripts) adds
// them right after the first frame. The app already mounts after that frame (index.tsx), so it starts no later
// in practice, while on a slow phone link the HTML, fonts and hero image get the bandwidth first.
const deferAppJs = (html) => {
  const main = /<script type="module" crossorigin src="([^"]+)"><\/script>/.exec(html);
  if (!main) return html; // already processed (prerender run twice) or a different template
  const preloads = [...html.matchAll(/<link rel="modulepreload" crossorigin href="([^"]+)">/g)].map((m) => m[1]);
  const code = `(function(){var P=${JSON.stringify(preloads)},M=${JSON.stringify(main[1])};` +
    `function add(){P.forEach(function(h){var l=document.createElement('link');l.rel='modulepreload';l.crossOrigin='';l.href=h;document.head.appendChild(l);});` +
    `var s=document.createElement('script');s.type='module';s.crossOrigin='';s.src=M;document.head.appendChild(s);}` +
    // MSJ-435: the page paints and is readable without the app (its links are real pages), so the app loads 600 ms after the
    // window load event (which waits for the hero photo), or at once on a first tap, key or scroll, or after 8 s at most.
    // Lighthouse's simulated LCP then no longer counts the ~530 KB of JavaScript: home 5.2 s -> 1.7 s on the same build.
    `function go(){var d=0;function run(){if(d)return;d=1;requestAnimationFrame(function(){setTimeout(add,0);});}` +
    // MSJ-501: business. and partner. hide the pre-rendered traveller page (public/space-boot.js), so nothing waits to be read there:
    // load the app at once.
    `if(document.documentElement.classList.contains('space-host')){run();return;}` +
    `['pointerdown','keydown','touchstart','scroll'].forEach(function(e){addEventListener(e,run,{once:true,passive:true});});` +
    `function after(){setTimeout(run,600);}if(document.readyState==='complete')after();else addEventListener('load',after);setTimeout(run,8000);}` +
    `if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',go);else go();})();\n`;
  const name = `/assets/boot-${createHash('sha256').update(code).digest('hex').slice(0, 10)}.js`;
  fs.writeFileSync(path.join(DIST, name), code);
  return html
    .replace(main[0], `<script defer src="${name}"></script>`)
    .replace(/\s*<link rel="modulepreload" crossorigin href="[^"]+">/g, '');
};
// MSJ-232: preload the hero's serif font. Without it the pre-rendered h1 first painted in the fallback font, and
// the React hero (same box, web font) became a new, later LCP candidate: Lighthouse mobile LCP 5.2 s -> 2.2 s.
const preloadHeroFont = (html) => {
  const font = fs.readdirSync(path.join(DIST, 'assets')).find((f) => /^playfair-display-latin-wght-normal-.*\.woff2$/.test(f));
  return !font || html.includes(`rel="preload" as="font"`) ? html : html.replace('<!--seo:head-->', `<link rel="preload" as="font" type="font/woff2" crossorigin href="/assets/${font}">\n    <!--seo:head-->`);
};
// MSJ-484: the Vite template as built (app module script, no boot delay), kept for dist/app-shell.html.
const viteTemplate = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
const template = preloadHeroFont(deferAppJs(fs.readFileSync(path.join(DIST, 'index.html'), 'utf8')));

const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// **bold** and [Name](/destinations/<slug>) links (MSJ-285); only internal destination links are allowed.
const md = (s = '') => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
  .replace(/\[([^\]]+)\]\((\/destinations\/[a-z0-9-]+)\)/g, '<a href="$2">$1</a>');
const slugify = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const citySlug = (c) => c.slug ?? slugify(c.name);
const bySlug = new Map(cities.map((c) => [citySlug(c), c]));

function km(a, b) {
  const R = 6371, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)));
}

/** Plain-language best season, derived from the climate figures in morocco.json. */
function bestTime(c) {
  const cl = c.climate;
  if (!cl) return null;
  const hot = cl.summer.high >= 35, cold = cl.winter.low <= 3, mild = cl.summer.high <= 29;
  const parts = [];
  if (hot) parts.push(`Summer is hot (highs around ${cl.summer.high}°C), so spring (March to May) and autumn (September to November) are the most comfortable seasons.`);
  else if (mild) parts.push(`Summers stay mild (highs around ${cl.summer.high}°C), which makes ${c.name} a good choice even in July and August.`);
  else parts.push(`Spring and autumn are pleasant; summer highs reach about ${cl.summer.high}°C.`);
  parts.push(cold
    ? `Winter nights are cold, down to about ${cl.winter.low}°C, so bring warm layers from December to February.`
    : `Winters are mild, with days around ${cl.winter.high}°C and nights near ${cl.winter.low}°C.`);
  return parts.join(' ');
}

const NEAR_KM = 250;
// MSJ-287: the heading names only what the list holds.
const LODGING = new Set(['Hotel', 'Camp']);
function othersHeading(items) {
  const stay = items.some((p) => LODGING.has(p.category));
  const doing = items.some((p) => !LODGING.has(p.category));
  return stay && doing ? 'Experiences and places to stay' : stay ? 'Places to stay' : 'Experiences';
}
function nearest(c, n = 5) {
  return cities.filter((o) => o !== c)
    .map((o) => ({ o, d: km(c.coordinates, o.coordinates) }))
    .sort((a, b) => a.d - b.d).slice(0, n);
}

// ---------- layout ----------
// MSJ-203: social cards and official accounts (data/social.json; accounts stay empty until the owner gives them).
const SOCIAL = JSON.parse(fs.readFileSync(new URL('../data/social.json', import.meta.url), 'utf8'));
const ACCOUNTS = (SOCIAL.accounts ?? []).filter((a) => a?.network && /^https:\/\/\S+$/.test(a.url ?? ''));
// "Follow us" row in the static footer, only once the official accounts are listed.
const followHtml = () => ACCOUNTS.length ? `<p>Follow us: ${ACCOUNTS.map((a) => `<a href="${esc(a.url)}" rel="noopener me">${esc(a.network)}</a>`).join(' · ')}</p>` : '';
const nav = `<nav class="seo-nav" aria-label="Main"><a href="/" class="seo-brand">Morocco AI Tour</a>
<a href="/destinations">Destinations</a><a href="/guides">Travel guides</a><a href="/sahara">Sahara mode</a></nav>`;
const footer = `<footer class="seo-footer"><p><a href="/destinations">All destinations</a> · <a href="/guides">Travel guides</a> ·
${guides.map((g) => `<a href="/guides/${g.slug}">${esc(g.title)}</a>`).join(' · ')}</p>
<p><a href="/credits">Photo credits</a> · <a href="mailto:support@moroccoaitour.com">Contact</a> · <a href="mailto:privacy@moroccoaitour.com">Privacy requests</a> · <a href="/faq">FAQ</a> · <a href="/privacy">Privacy Policy</a> · <a href="/terms">Terms of Service</a> · <a href="/#privacy-choices">Privacy choices</a> · Destination photos: Wikimedia Commons contributors · Maps © OpenStreetMap contributors</p>${followHtml()}</footer>`;
const crumbs = (items) => `<nav class="seo-crumbs" aria-label="Breadcrumb">${items.map(([name, url], i) =>
  i === items.length - 1 ? `<span>${esc(name)}</span>` : `<a href="${url}">${esc(name)}</a> › `).join('')}</nav>`;
const crumbLd = (items) => ({
  '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, url], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + url })),
});
const faqLd = (faq) => ({ '@type': 'FAQPage', mainEntity: faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) });
const faqHtml = (faq) => `<section><h2>Frequently asked questions</h2>${faq.map((f) => `<h3>${esc(f.q)}</h3><p>${esc(f.a)}</p>`).join('')}</section>`;
// MSJ-442: a TravelAgency (a LocalBusiness) needs a postal address for rich results; it is declared only once the
// operator's address is confirmed in data/legal-entity.json (MSJ-129). Until then, a plain Organization.
const ENTITY = JSON.parse(fs.readFileSync(new URL('../data/legal-entity.json', import.meta.url), 'utf8'));
const ORG = { '@type': ENTITY.address ? ['Organization', 'TravelAgency'] : 'Organization', '@id': `${SITE}/#org`, name: 'Morocco AI Tour', url: `${SITE}/`, logo: `${SITE}/icon-512.png`, email: 'support@moroccoaitour.com',
  ...(ENTITY.address ? { legalName: ENTITY.companyName || undefined, address: { '@type': 'PostalAddress', streetAddress: ENTITY.address, addressCountry: 'MA' } } : {}),
  ...(ACCOUNTS.length ? { sameAs: ACCOUNTS.map((a) => a.url) } : {}),
  areaServed: { '@type': 'Country', name: 'Morocco' }, knowsAbout: ['Morocco travel', 'Trip planning', 'Itineraries'] };
// MSJ-443: a guide names its author only when data/guides.json carries a real one ("author": { name, bio }).
const guideAuthor = (g) => g.author?.name ? { '@type': 'Person', name: g.author.name, ...(g.author.bio ? { description: g.author.bio } : {}) } : { '@type': 'Organization', name: `${BRAND} team`, url: SITE };
// MSJ-442: the guide's route as a TouristTrip (no offer: no confirmed price exists, see services/pricing.ts).
const tripLd = (g) => g.plan ? { '@type': 'TouristTrip', name: g.title, description: `${g.plan.days} days: ${g.plan.cities.map((x) => bySlug.get(x)?.name ?? x).join(', ')}. ${g.description}`, url: `${SITE}/guides/${g.slug}`, provider: { '@id': `${SITE}/#org` },
  itinerary: { '@type': 'ItemList', numberOfItems: g.plan.cities.length, itemListElement: g.plan.cities.map((slug, i) => { const c = bySlug.get(slug); return { '@type': 'ListItem', position: i + 1, item: { '@type': 'TouristDestination', name: c?.name ?? slug, url: `${SITE}/destinations/${slug}` } }; }) } } : null;

const COPY_IN_SCRIPT = new Set(['/', '/destinations', '/guides', '/planner', '/map', '/experiences', '/sahara', '/fr/', '/es/', '/credits', '/404']);
/** Content files each page is built from (the sitemap's lastmod comes from their last change). */
function sourcesFor(url, extra) {
  const base = url === '/' ? ['data/morocco.json', 'data/guides.json', 'data/destination_notes.json']
    : url.startsWith('/destinations') ? ['data/morocco.json', 'data/destination_notes.json']
    : url.startsWith('/guides') ? ['data/guides.json']
    : url === '/privacy' || url === '/terms' ? ['data/legal.json']
    : url === '/faq' ? ['data/faq.json']
    : url === '/sahara' ? ['data/sahara.json'] : [];
  // SEO-03: listing this script for every page gave all sitemap URLs the same lastmod (any template change bumped
  // all of them), so search engines learn to ignore it. Destination and guide pages, legal pages, the FAQ and Sahara
  // mode take their text from data files; only pages whose copy is written here also count the script.
  return [...new Set([...base, ...extra, ...(COPY_IN_SCRIPT.has(url) ? ['scripts/prerender.mjs'] : [])])];
}

// MSJ-210: pick the first title variant that fits in 65 characters (else the shortest).
function fitTitle(variants, max = 65) {
  return variants.find((t) => t.length <= max) ?? [...variants].sort((a, b) => a.length - b.length)[0];
}
// MSJ-210: keep a description within 160 characters, cutting at a sentence or word boundary,
// and add the suffix only when it still fits.
function fitDescription(text, suffix = '', max = 160) {
  const t = String(text).trim();
  if ((t + suffix).length <= max) return t + suffix;
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  const sentence = cut.lastIndexOf('. ');
  if (sentence > 80) return cut.slice(0, sentence + 1);
  return cut.slice(0, cut.lastIndexOf(' ')).replace(/[,;:\s]+$/, '') + '…';
}

// SEO-10: og:locale from the page language; the home set also lists its other languages.
const OG_LOCALE = { en: 'en_US', fr: 'fr_FR', es: 'es_ES', ar: 'ar_MA' };
// SEO-11: the share image's size, when `npm run photo-credits` has recorded the original's size (Commons thumbnails are
// 1280 wide unless the original is narrower). Without a recorded size the tags are left out rather than guessed.
const PHOTO_SIZES = read('data/photo-credits.json');
function ogImageSize(src, width = 1280) {
  const m = src?.match(/Special:FilePath\/([^?]+)/);
  const info = m && PHOTO_SIZES[decodeURIComponent(m[1]).replace(/ /g, '_')];
  if (!info?.width || !info?.height) return '';
  const w = Math.min(width, info.width);
  return `\n    <meta property="og:image:width" content="${w}" />\n    <meta property="og:image:height" content="${Math.round((info.height * w) / info.width)}" />`;
}
function page({ url, title, description, image, body, ld = [], noindex = false, file: fileName, sources = [], hero = '', lang = 'en', alternates = [], chrome = null, ogType = 'website' }) {
  const canonical = SITE + url;
  // MSJ-203: one card per page (Open Graph + Twitter): the page's own photo, else data/social.json's.
  const ogSource = image ?? SOCIAL.pageImages?.[url] ?? SOCIAL.defaultImage;
  const ogImage = commonsDirect(ogSource);
  const head = `<!--seo:head-->
    <title>${esc(title)}</title>
    <meta name="description" content="${esc(description)}" />
    ${fileName === '404.html' ? '' : `<link rel="canonical" href="${canonical}" />`}${noindex ? '\n    <meta name="robots" content="noindex, follow" />' : ''}
    <meta property="og:title" content="${esc(title)}" />
    <meta property="og:description" content="${esc(description)}" />
    <meta property="og:url" content="${canonical}" />${alternates.map((a) => `\n    <link rel="alternate" hreflang="${a.lang}" href="${SITE}${a.url}" />`).join('')}
    <meta property="og:type" content="${ogType}" />
    <meta property="og:image" content="${esc(ogImage)}" />
    <meta property="og:image:alt" content="${esc(title)}" />${ogImageSize(ogSource)}
    <meta property="og:locale" content="${OG_LOCALE[lang] ?? 'en_US'}" />${alternates.filter((a) => a.lang !== lang && OG_LOCALE[a.lang]).map((a) => `\n    <meta property="og:locale:alternate" content="${OG_LOCALE[a.lang]}" />`).join('')}
    <meta name="twitter:title" content="${esc(title)}" />
    <meta name="twitter:description" content="${esc(description)}" />
    <meta name="twitter:image" content="${esc(ogImage)}" />
    <script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': [ORG, ...ld] }).replace(/</g, '\\u003c')}</script>
    <!--/seo:head-->`;
  const html = template
    // MSJ-444: the page language is in the HTML the crawler reads (fr, es; English is the template default).
    .replace('<html lang="en">', () => `<html lang="${lang}">`)
    // Function replacers: a string replacement would turn "$$" (budget) into "$".
    .replace(/<!--seo:head-->[\s\S]*?<!--\/seo:head-->/, () => head)
    .replace(/<!--seo:body-->[\s\S]*?<!--\/seo:body-->/, () => `<!--seo:body-->${hero}<div class="seo-page">${chrome ? chrome.nav : nav}<main>${body}</main>${chrome ? chrome.footer : footer}</div><!--/seo:body-->`);
  const file = fileName ?? (url === '/' ? 'index.html' : `${url.slice(1)}.html`);
  fs.mkdirSync(path.dirname(path.join(DIST, file)), { recursive: true });
  fs.writeFileSync(path.join(DIST, file), html);
  const text = body.replace(/<[^>]+>/g, ' ');
  return { url, title, noindex, alternates, sources: sourcesFor(url, sources), words: text.split(/\s+/).filter(Boolean).length, h1: ((hero ?? '') + body).match(/<h1[\s>]/g)?.length ?? 0 };
}

// ---------- pages ----------
const out = [];
// MSJ-391: every destination now has notes, so the home lists the 12 best-known ones (the first written).
const FEATURED = Object.keys(notes).slice(0, 12);

// MSJ-440: the sample trip shown under the hero (services/quickTrips.ts SAMPLE_TRIP; test/sampleItinerary.test.tsx keeps
// the id and stops in step). One day per stop with the first four things the offline guide lists there
// (services/guide.ts: highlights, then landmarks, then other places). No prices.
const SAMPLE_TRIP = { id: 'marrakech-merzouga-3', cities: ["Marrakech","Aït Ben Haddou","Merzouga"] };
const sampleDays = SAMPLE_TRIP.cities.map((n) => cities.find((c) => c.name === n)).filter(Boolean).map((c, i) => {
  const places = c.places ?? [];
  const things = [...new Set([...(c.highlights ?? []), ...places.filter((p) => p.category === 'Landmark').map((p) => p.name), ...places.filter((p) => p.category !== 'Landmark').map((p) => p.name)])].slice(0, 4);
  return `<li><strong>Day ${i + 1}, ${esc(c.name)}:</strong> ${esc(things.join(', '))}</li>`;
});
const sampleHtml = `<h2>Sample itinerary: 3 days from Marrakech to the Merzouga dunes</h2>
<p>${AI_ON ? 'An example of what the trip planner builds' : 'A sample route from our travel guide, not built by AI'}. No prices: they depend on your dates. The road to the desert is long, so add days for a slower pace.</p>
<ol>${sampleDays.join('')}</ol>
<p class="seo-cta"><a class="seo-btn" href="/planner?trip=${SAMPLE_TRIP.id}&amp;edit=1">Customize this trip</a></p>
`;

const homeFaq = [
  { q: 'Is Morocco AI Tour free to use?', a: 'Yes. Exploring destinations, planning itineraries, the maps, Sahara mode and the assistant are free. Bookings are requests to local providers, who confirm and tell you how to pay.' },
  { q: 'How does the AI trip planner work?', a: 'Choose how many days you have, your interests, budget and season, or add cities to your roadmap. The planner proposes a day-by-day itinerary with a route map, which you can save and share.' },
  { q: 'Does the app work without internet in the desert?', a: 'Yes. Save a trip pack in Sahara mode before you leave. Your destinations, itinerary, emergency numbers, packing list and a GPS nearest-town finder then work offline.' },
  { q: 'Can I install it on my phone?', a: 'Yes. On Android tap Install app; on iPhone open the site in Safari and choose Share, then Add to Home Screen.' },
  { q: 'How many destinations are covered?', a: `${cities.length} destinations across all 12 regions of Morocco, from Tangier and Chefchaouen in the north to Merzouga, Agadir and Dakhla in the south.` },
];
out.push(page({
  url: '/',
  alternates: homeAlternates,
  // MSJ-210: the app's first hero slide, painted from HTML and CSS before the JavaScript runs, so the
  // largest paint does not wait for React. Same classes as components/HeroCarousel.tsx (keep in step).
  hero: `<section aria-roledescription="carousel" class="relative min-h-[60vh] sm:min-h-[70vh] md:min-h-[80vh] lg:min-h-[85vh] w-full overflow-hidden bg-gradient-to-br from-[#E9D8B4] via-[#D9A86C] to-[#C65B39] flex items-center justify-center py-24">
<div class="absolute inset-0 transition-opacity duration-[1200ms] ease-in-out opacity-100"><img src="${esc(commonsDirect(HERO_SAHARA, 1280))}" srcset="${[500, 960, 1280].map((w) => `${esc(commonsDirect(HERO_SAHARA, w))} ${w}w`).join(', ')}" sizes="100vw" alt="${esc(HERO_EN.slideTitle)}" fetchpriority="high" class="w-full h-full object-cover object-center" /></div>
<div class="absolute inset-0 bg-gradient-to-b from-black/40 via-black/10 to-black/60 pointer-events-none"></div>
<div class="relative z-10 flex flex-col items-center justify-center text-center px-4 sm:px-6 md:px-12 w-full">
<h1 class="max-w-4xl mx-auto text-4xl sm:text-6xl md:text-7xl font-serif font-black text-white leading-[1.05] tracking-tight drop-shadow-2xl text-balance">${esc(HERO_EN.h1)}</h1>
<p class="mt-4 sm:mt-6 mb-8 sm:mb-10 max-w-xl mx-auto text-base sm:text-xl text-white/95 font-normal leading-relaxed drop-shadow-lg">${esc(HERO_EN.value)}</p>
<div class="flex flex-col sm:flex-row gap-3 sm:gap-6 justify-center items-center">
<a href="/planner" class="btn-primary w-full sm:w-auto sm:px-10 min-h-[56px] shadow-2xl">${esc(HERO_EN.start)}</a>
<a href="/planner" class="inline-flex items-center justify-center min-h-[48px] px-4 text-white font-semibold underline underline-offset-4 decoration-white/50 hover:decoration-white drop-shadow">${esc(HERO_EN.advisor)}</a>
</div>
</div>
<p aria-live="off" class="absolute bottom-[4.25rem] sm:bottom-24 inset-x-4 sm:inset-x-auto sm:start-10 text-center sm:text-start text-sm text-white/90 drop-shadow"><span class="font-semibold">${esc(HERO_EN.slideTitle)}</span><span class="text-white/75">: ${esc(HERO_EN.slideSub)}</span></p>
</section>`,
  title: `${site.homeTitle} | ${BRAND}`,
  description: fillN(AI_ON ? SITE_CFG.description.aiOn : SITE_CFG.description.aiOff),
  ld: [{ '@type': 'WebSite', '@id': `${SITE}/#website`, url: `${SITE}/`, name: 'Morocco AI Tour', publisher: { '@id': `${SITE}/#org` } }, faqLd(homeFaq)],
  body: `<p class="seo-cta"><a class="seo-btn" href="/planner">Plan my Morocco trip</a> <a href="/destinations">Browse all ${cities.length} destinations</a></p>
<p>Mint tea on a riad rooftop, the souks at dusk, a night under Sahara stars: Morocco AI Tour helps you plan a trip to Morocco from the first idea to the last day on the road. Explore ${cities.length} destinations across all 12 regions, from the medinas of Marrakech and Fès to the blue streets of Chefchaouen, the Atlantic beaches of Essaouira and Agadir, the High Atlas villages and the dunes of the Sahara. Then let the ${AI_ON ? 'AI ' : ''}trip planner turn your choices into a day-by-day itinerary with a route map.</p>
${sampleHtml}<h2>What you can do</h2>
<ul>
<li><strong>Plan a trip${AI_ON ? ' with AI' : ''}:</strong> tell the planner how many days you have, your interests, budget and season, and get a realistic itinerary that groups nearby places and avoids long detours.</li>
<li><strong>Build your own tour:</strong> pick cities on the map and the tour builder orders them into the shortest route.</li>
<li><strong>Explore destinations:</strong> every destination has photos, highlights, landmarks, climate and nearby places.</li>
<li><strong>Ask the travel advisor:</strong> ${AI_ON ? 'questions about food, transport, safety, customs or the best season get an AI answer in seconds' : 'questions about food, transport, safety, customs or the best season are answered from our Morocco travel guide (AI answers are coming)'}, and a help mode answers questions about bookings and your account.</li>
<li><strong>Travel offline with Sahara mode:</strong> save your trip on your phone before heading to the desert or the mountains, with emergency numbers and a GPS nearest-town finder that work without signal.</li>
<li><strong>Meet local artisans:</strong> the Grand Bazaar presents potters, weavers and other makers, who can apply to join.</li>
</ul>
<h2>Popular destinations</h2>
<ul class="seo-cards">${FEATURED.map((s) => bySlug.get(s)).filter(Boolean).map((c) => `<li><a href="/destinations/${citySlug(c)}"><strong>${esc(c.name)}</strong></a>: ${esc(c.description)}</li>`).join('')}</ul>
<p><a href="/destinations">See all ${cities.length} destinations in Morocco</a></p>
<h2>Travel guides</h2>
<ul>${guides.map((g) => `<li><a href="/guides/${g.slug}">${esc(g.title)}</a>: ${esc(g.description)}</li>`).join('')}</ul>
${faqHtml(homeFaq)}`,
}));

// Destinations index, grouped by region
const regions = [...new Set(cities.map((c) => c.region))];
out.push(page({
  url: '/destinations',
  title: `Morocco Destinations: ${cities.length} Places to Visit | ${BRAND}`,
  description: `Explore ${cities.length} destinations in Morocco by region: imperial cities, the Sahara, the Atlas Mountains, the Atlantic coast and the north.`,
  ld: [crumbLd([['Home', '/'], ['Destinations', '/destinations']]), {
    '@type': 'ItemList', itemListElement: cities.map((c, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE}/destinations/${citySlug(c)}`, name: c.name })),
  }],
  body: `${crumbs([['Home', '/'], ['Destinations', '/destinations']])}
<h1>Destinations in Morocco</h1>
<p>Morocco packs an astonishing variety into one country: imperial cities with medieval medinas, Berber villages in the High Atlas, kasbahs and palm groves on the road to the Sahara, surf towns and fortified ports on the Atlantic, and the blue town of Chefchaouen in the Rif. Browse all ${cities.length} destinations by region below, then add your favourites to your roadmap and let the ${AI_ON ? 'AI ' : ''}planner build the itinerary.</p>
${regions.map((r) => `<section><h2>${esc(r)}</h2><ul>${cities.filter((c) => c.region === r).map((c) => `<li><a href="/destinations/${citySlug(c)}">${esc(c.name)}</a>: ${esc(c.description)}</li>`).join('')}</ul></section>`).join('')}`,
}));

// One page per destination
for (const c of cities) {
  const slug = citySlug(c);
  const note = notes[slug];
  const places = c.places ?? [];
  const landmarks = places.filter((p) => p.category === 'Landmark');
  const others = places.filter((p) => p.category !== 'Landmark');
  // MSJ-280: "nearby" only within NEAR_KM; remote places (Dakhla, Laâyoune) get their 3 closest instead.
  const closest = nearest(c);
  const isNear = closest[0] && closest[0].d <= NEAR_KM;
  const near = isNear ? closest.filter(({ d }) => d <= NEAR_KM) : closest.slice(0, 3);
  const nearHeading = isNear ? 'Nearby destinations' : 'Closest other destinations';
  const season = bestTime(c);
  const guide = note?.guide ? guides.find((g) => g.slug === note.guide) : guides.find((g) => g.city === slug);
  const faq = [
    ...(season ? [{ q: `When is the best time to visit ${c.name}?`, a: season }] : []),
    { q: `What are the main things to see in ${c.name}?`, a: `${thingsToSee(c).join(', ')}.` },
    { q: isNear ? `What is near ${c.name}?` : `What are the closest destinations to ${c.name}?`, a: `${isNear ? 'The closest destinations are' : `${c.name} is remote: the closest other destinations are`} ${near.slice(0, 3).map(({ o, d }) => `${o.name} (about ${d} km in a straight line)`).join(', ')}.` },
    // MSJ-182: name the inscribed property and year (UNESCO World Heritage List); no answer without them.
    ...(c.unescoSite && c.unescoYear ? [{ q: `Is ${c.name} a UNESCO World Heritage site?`, a: `Yes. “${c.unescoSite}” was inscribed on the UNESCO World Heritage List in ${c.unescoYear}.` }] : []),
  ];
  const trail = [['Home', '/'], ['Destinations', '/destinations'], [c.name, `/destinations/${slug}`]];
  // MSJ-210: titles <= 65 and descriptions <= 160 characters, so search results do not cut them.
  // MSJ-274: promise "best time" only when the page has a best-time section.
  const title = fitTitle(season ? [
    `${c.name} Travel Guide: Things to Do & Best Time | ${BRAND}`,
    `${c.name}: Things to Do & Best Time | ${BRAND}`,
    `${c.name} Travel Guide | ${BRAND}`,
  ] : [
    `${c.name} Travel Guide: Things to Do & Nearby Places | ${BRAND}`,
    `${c.name}: Things to Do & Nearby Places | ${BRAND}`,
    `${c.name} Travel Guide | ${BRAND}`,
  ]);
  const description = fitDescription(c.description, season
    ? ` Highlights, landmarks, best time and nearby places in ${c.name}.`
    : ` Highlights, landmarks and nearby places in ${c.name}.`);
  // MSJ-168: the planner opens with this destination already picked. Planning only, never a booking or payment.
  const planCta = `<p class="seo-cta"><a class="seo-btn" href="/planner?dest=${encodeURIComponent(slug)}">Plan a trip to ${esc(c.name)}</a></p>`;
  out.push(page({
    // Destinations without hand-written notes stay out of the index until they are written (MSJ-149).
    url: `/destinations/${slug}`, title, description, image: c.image, noindex: !note,
    ld: [crumbLd(trail), {
      '@type': 'TouristDestination', name: c.name, description: c.description, url: `${SITE}/destinations/${slug}`, image: commonsDirect(c.image), // MSJ-283: direct file, no redirect
      geo: { '@type': 'GeoCoordinates', latitude: c.coordinates.lat, longitude: c.coordinates.lng },
      containedInPlace: { '@type': 'AdministrativeArea', name: `${c.region}, Morocco` },
      includesAttraction: landmarks.map((l) => ({ '@type': 'TouristAttraction', name: l.name, description: l.description })),
    }, faqLd(faq)],
    body: `${crumbs(trail)}
<h1>${esc(c.name)} travel guide</h1>
${SENSES[c.name]?.en ? `<p class="seo-sense"><em>${esc(SENSES[c.name].en)}</em></p>` : ''}
<img src="${esc(commonsDirect(c.image, 960))}" srcset="${[500, 960].map((w) => `${esc(commonsDirect(c.image, w))} ${w}w`).join(', ')}" sizes="(min-width: 768px) 960px, 100vw" fetchpriority="high" alt="${esc(`${c.name}, Morocco`)}" width="960" height="540" class="seo-hero" />
<p class="seo-meta">${esc(c.region)} · ${esc(c.category ?? '')}${c.unesco ? ' · UNESCO World Heritage' : ''}${c.budget ? ` · Budget: ${esc(c.budget)}` : ''}</p>
${planCta}
<p>${esc(c.description)}</p>
${note ? `<h2>Why visit ${esc(c.name)}</h2><p>${esc(note.whyGo)}</p>` : ''}
<h2>Highlights</h2><ul>${c.highlights.map((h) => `<li>${esc(h)}</li>`).join('')}</ul>
${landmarks.length ? `<h2>Landmarks to see</h2>${landmarks.map((l) => `<h3>${esc(l.name)}</h3><p>${esc(l.description)}</p>`).join('')}` : ''}
${others.length ? `<h2>${othersHeading(others)}</h2><ul>${others.map((p) => `<li><strong>${esc(p.name)}</strong> (${esc(p.category)}): ${esc(p.description)}</li>`).join('')}</ul>` : ''}
${season ? `<h2>Best time to visit</h2><p>${esc(season)}</p>` : ''}
${planCta}
${note?.tips ? `<h2>Practical tips</h2><ul>${note.tips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
<h2>${nearHeading}</h2><ul>${near.map(({ o, d }) => `<li><a href="/destinations/${citySlug(o)}">${esc(o.name)}</a>, about ${d} km away in a straight line: ${esc(o.description)}</li>`).join('')}</ul>
${guide ? `<p>Read our guide: <a href="/guides/${guide.slug}">${esc(guide.title)}</a></p>` : ''}
${faqHtml(faq)}`,
  }));
}

// Guides
out.push(page({
  url: '/guides',
  title: `Morocco Travel Guides | ${BRAND}`,
  description: 'Practical Morocco travel guides: Marrakech in 3 days, how to plan a Sahara desert trip, and the best time to visit each region.',
  ld: [crumbLd([['Home', '/'], ['Travel guides', '/guides']])],
  body: `${crumbs([['Home', '/'], ['Travel guides', '/guides']])}
<h1>Morocco travel guides</h1>
<p>Our guides answer the questions travellers ask most when planning Morocco: how long to stay, how to reach the desert, and when to go. Each guide links to the destinations it mentions, so you can add them to your roadmap and let the ${AI_ON ? 'AI ' : ''}planner do the rest.</p>
${guides.map((g) => `<section><h2><a href="/guides/${g.slug}">${esc(g.title)}</a></h2><p>${esc(g.description)}</p><p>${esc(g.intro)}</p></section>`).join('')}`,
}));
for (const g of guides) {
  const trail = [['Home', '/'], ['Travel guides', '/guides'], [g.title, `/guides/${g.slug}`]];
  const city = bySlug.get(g.city);
  out.push(page({
    url: `/guides/${g.slug}`, title: g.metaTitle, description: g.description, image: g.image, ogType: 'article',
    ld: [crumbLd(trail), { '@type': 'Article', headline: g.title, description: g.description, image: [commonsDirect(g.image)], author: guideAuthor(g), publisher: { '@id': `${SITE}/#org` }, mainEntityOfPage: `${SITE}/guides/${g.slug}`, datePublished: g.datePublished, dateModified: g.dateModified }, faqLd(g.faq), tripLd(g)].filter(Boolean),
    body: `${crumbs(trail)}
<h1>${esc(g.title)}</h1>
<p class="seo-byline">By ${g.author?.name ? esc(g.author.name) : `the ${BRAND} team`} · Updated <time datetime="${g.dateModified}">${new Date(g.dateModified + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}</time></p>
<img src="${esc(commonsDirect(g.image, 1280))}" srcset="${[500, 960, 1280].map((w) => `${esc(commonsDirect(g.image, w))} ${w}w`).join(', ')}" sizes="(min-width: 768px) 960px, 100vw" fetchpriority="high" alt="${esc(g.title)}" width="1200" height="675" class="seo-hero" />
<p>${esc(g.intro)}</p>
${g.sections.map((s) => `<h2>${esc(s.heading)}</h2>${(s.paragraphs ?? []).map((p) => `<p>${md(p)}</p>`).join('')}${s.list ? `<ul>${s.list.map((l) => `<li>${md(l)}</li>`).join('')}</ul>` : ''}`).join('')}
${city ? `<p>Destination page: <a href="/destinations/${g.city}">${esc(city.name)} travel guide</a>.</p>` : ''}
<p class="seo-cta"><a class="seo-btn" href="/planner?guide=${g.slug}">Load This Itinerary Into Trip Planner</a></p>
${faqHtml(g.faq)}
${g.author?.name ? `<aside class="seo-author"><h2>About the author</h2><p><strong>${esc(g.author.name)}</strong>${g.author.bio ? `: ${esc(g.author.bio)}` : ''}</p></aside>` : ''}`,
  }));
}

// ---------- MSJ-444: the home page in French and Spanish (/fr/, /es/) ----------
// The first screen (hero) is pre-rendered from HERO_FR / HERO_ES, and the intro is short. The app then shows the full
// translated home once it hydrates. Other pages stay in English until they are translated (follow-up).
// MSJ-482: the /fr/ and /es/ tab title and description come from data/page-meta.json, which the app's dictionaries
// read too, so the title does not switch once the app loads.
const HOME_META = read('data/page-meta.json').home;
const LOCAL_HOME = [
  {
    prefix: '/fr', lang: 'fr', hero: HERO_FR, home: `${HOME_META.fr.title} | ${BRAND}`, desc: HOME_META.fr.description, intro: 'Morocco AI Tour vous aide à planifier un voyage au Maroc, de la première idée au dernier jour sur la route : les lieux à voir, un plan jour par jour et une carte. Explorez {n} destinations dans les 12 régions du pays, de Marrakech et Fès aux rues bleues de Chefchaouen, des plages d’Essaouira aux dunes de Merzouga.', cta: 'Planifier mon voyage', seeAll: 'Voir les {n} destinations', featuredTitle: 'Destinations à découvrir', features: 'Le planificateur propose un itinéraire jour par jour, avec une carte que vous pouvez enregistrer et partager. Le mode Sahara prépare un pack hors ligne pour le désert, avec vos destinations, votre itinéraire, les numéros d’urgence et une liste de choses à emporter. Les guides de voyage expliquent comment organiser un séjour, du meilleur moment pour partir à la première journée. Les demandes de réservation sont envoyées à des prestataires locaux, qui confirment le séjour et indiquent comment payer.',
    nav: {'destinations': 'Destinations', 'guides': 'Guides de voyage', 'sahara': 'Mode Sahara', 'label': 'Principal'},
    foot: {'destinations': 'Toutes les destinations', 'guides': 'Guides de voyage', 'credits': 'Crédits photo', 'contact': 'Contact', 'privacyRequests': 'Demandes de confidentialité', 'faq': 'FAQ', 'privacy': 'Politique de confidentialité', 'terms': 'Conditions d’utilisation', 'choices': 'Choix de confidentialité', 'photos': 'Photos des destinations : contributeurs de Wikimedia Commons. Cartes © contributeurs OpenStreetMap.'},
  },
  {
    prefix: '/es', lang: 'es', hero: HERO_ES, home: `${HOME_META.es.title} | ${BRAND}`, desc: HOME_META.es.description, intro: 'Morocco AI Tour te ayuda a planificar un viaje a Marruecos, desde la primera idea hasta el último día en la carretera: lugares que ver, un plan día a día y un mapa. Explora {n} destinos en las 12 regiones del país, de Marrakech y Fez a las calles azules de Chefchaouen, de las playas de Esaouira a las dunas de Merzouga.', cta: 'Planificar mi viaje', seeAll: 'Ver los {n} destinos', featuredTitle: 'Destinos para descubrir', features: 'El planificador propone un itinerario día a día, con un mapa que puedes guardar y compartir. El modo Sáhara prepara un paquete sin conexión para el desierto, con tus destinos, tu itinerario, los teléfonos de emergencia y una lista de equipaje. Las guías de viaje explican cómo organizar una estancia, desde la mejor época para viajar hasta el primer día. Las solicitudes de reserva se envían a proveedores locales, que confirman la estancia e indican cómo pagar.',
    nav: {'destinations': 'Destinos', 'guides': 'Guías de viaje', 'sahara': 'Modo Sáhara', 'label': 'Principal'},
    foot: {'destinations': 'Todos los destinos', 'guides': 'Guías de viaje', 'credits': 'Créditos de las fotos', 'contact': 'Contacto', 'privacyRequests': 'Solicitudes de privacidad', 'faq': 'Preguntas frecuentes', 'privacy': 'Política de privacidad', 'terms': 'Condiciones de uso', 'choices': 'Opciones de privacidad', 'photos': 'Fotos de los destinos: colaboradores de Wikimedia Commons. Mapas © colaboradores de OpenStreetMap.'},
  },
];
const LOCAL_PAGES = new Set(['/']); // add a path here once its /fr/ and /es/ version is pre-rendered (MSJ-206)
for (const L of LOCAL_HOME) {
  const H = L.hero;
  // SEO-01: link to the localised URL only when that page is pre-rendered in this language (today: the home).
  // /fr/... and /es/... screens are app-only: Firebase serves them the English home HTML (lang="en", canonical "/"),
  // so a crawler following these links found dozens of copies of the home page. Other pages link to the English page.
  const u = (path) => (LOCAL_PAGES.has(path) ? `${L.prefix}${path}` : path);
  const chrome = {
    nav: `<nav class="seo-nav" aria-label="${esc(L.nav.label)}"><a href="${u('/')}" class="seo-brand">Morocco AI Tour</a>
<a href="${u('/destinations')}">${esc(L.nav.destinations)}</a><a href="${u('/guides')}">${esc(L.nav.guides)}</a><a href="${u('/sahara')}">${esc(L.nav.sahara)}</a></nav>`,
    footer: `<footer class="seo-footer"><p><a href="${u('/destinations')}">${esc(L.foot.destinations)}</a> · <a href="${u('/guides')}">${esc(L.foot.guides)}</a></p>
<p><a href="/credits">${esc(L.foot.credits)}</a> · <a href="mailto:support@moroccoaitour.com">${esc(L.foot.contact)}</a> · <a href="mailto:privacy@moroccoaitour.com">${esc(L.foot.privacyRequests)}</a> · <a href="${u('/faq')}">${esc(L.foot.faq)}</a> · <a href="${u('/privacy')}">${esc(L.foot.privacy)}</a> · <a href="${u('/terms')}">${esc(L.foot.terms)}</a> · <a href="/#privacy-choices">${esc(L.foot.choices)}</a> · ${esc(L.foot.photos)}</p>
<p><a href="/">English</a> · <a href="/fr/">Français</a> · <a href="/es/">Español</a></p></footer>`,
  };
  const heroHtml = `<section aria-roledescription="carousel" class="relative min-h-[60vh] sm:min-h-[70vh] md:min-h-[80vh] lg:min-h-[85vh] w-full overflow-hidden bg-gradient-to-br from-[#E9D8B4] via-[#D9A86C] to-[#C65B39] flex items-center justify-center py-24">
<div class="absolute inset-0 transition-opacity duration-[1200ms] ease-in-out opacity-100"><img src="${esc(commonsDirect(HERO_SAHARA, 1280))}" srcset="${[500, 960, 1280].map((w) => `${esc(commonsDirect(HERO_SAHARA, w))} ${w}w`).join(', ')}" sizes="100vw" alt="${esc(H.slideTitle)}" fetchpriority="high" class="w-full h-full object-cover object-center" /></div>
<div class="absolute inset-0 bg-gradient-to-b from-black/40 via-black/10 to-black/60 pointer-events-none"></div>
<div class="relative z-10 flex flex-col items-center justify-center text-center px-4 sm:px-6 md:px-12 w-full">
<h1 class="max-w-4xl mx-auto text-4xl sm:text-6xl md:text-7xl font-serif font-black text-white leading-[1.05] tracking-tight drop-shadow-2xl text-balance">${esc(H.h1)}</h1>
<p class="mt-4 sm:mt-6 mb-8 sm:mb-10 max-w-xl mx-auto text-base sm:text-xl text-white/95 font-normal leading-relaxed drop-shadow-lg">${esc(H.value)}</p>
<div class="flex flex-col sm:flex-row gap-3 sm:gap-6 justify-center items-center">
<a href="${u('/planner')}" class="btn-primary w-full sm:w-auto sm:px-10 min-h-[56px] shadow-2xl">${esc(H.start)}</a>
<a href="${u('/planner')}" class="inline-flex items-center justify-center min-h-[48px] px-4 text-white font-semibold underline underline-offset-4 decoration-white/50 hover:decoration-white drop-shadow">${esc(H.advisor)}</a>
</div>
</div>
<p aria-live="off" class="absolute bottom-[4.25rem] sm:bottom-24 inset-x-4 sm:inset-x-auto sm:start-10 text-center sm:text-start text-sm text-white/90 drop-shadow"><span class="font-semibold">${esc(H.slideTitle)}</span><span class="text-white/75">: ${esc(H.slideSub)}</span></p>
</section>`;
  out.push(page({
    url: `${L.prefix}/`, file: `${L.prefix.slice(1)}/index.html`, lang: L.lang, sources: ['services/i18n.ts', 'services/i18n.fr.ts', 'services/i18n.es.ts', 'data/page-meta.json'],
    alternates: homeAlternates, chrome, hero: heroHtml,
    title: L.home, description: fitDescription(L.desc),
    ld: [{ '@type': 'WebSite', '@id': `${SITE}/#website`, url: `${SITE}/`, name: 'Morocco AI Tour', inLanguage: L.lang, publisher: { '@id': `${SITE}/#org` } }],
    body: `<p class="seo-cta"><a class="seo-btn" href="${u('/planner')}">${esc(L.cta)}</a> <a href="${u('/destinations')}">${esc(L.seeAll.replace('{n}', String(cities.length)))}</a></p>
<p>${esc(L.intro.replace('{n}', String(cities.length)))}</p>
<h2>${esc(L.featuredTitle)}</h2><ul class="seo-cards">${FEATURED.map((s) => bySlug.get(s)).filter(Boolean).map((c) => `<li><a href="${u(`/destinations/${citySlug(c)}`)}"><strong>${esc(c.name)}</strong></a></li>`).join('')}</ul>
<p>${esc(L.features)}</p>`,
  }));
}

// Legal
const legalBlock = (b) => Array.isArray(b) ? `<ul>${b.map((li) => `<li>${esc(li)}</li>`).join('')}</ul>`
  : typeof b === 'object' ? `<table><thead><tr>${b.table.head.map((h) => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${b.table.rows.map((r) => `<tr>${r.map((c, j) => j === 0 ? `<th scope="row">${esc(c)}</th>` : `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`
  : `<p>${esc(b).replace(/(https:\/\/[^\s)<]+)/g, '<a href="$1" rel="noopener">$1</a>')}</p>`;
const legalBody = (sections) => sections.map((s) => `<h2>${esc(s.title)}${s.draft ? ' <small>(draft pending legal review)</small>' : ''}</h2>${s.body.map((b) => (typeof b === 'string' ? (aiText(b) === null ? '' : legalBlock(aiText(b))) : legalBlock(b))).join('')}`).join('');
// Operator identity (MSJ-159): only once the company details are filled in (MSJ-129).
const identity = entity.companyName.trim()
  ? `<p>${esc([[entity.companyName, entity.legalForm].filter(Boolean).join(' '), entity.rcNumber && `RC ${entity.rcNumber}`, entity.iceNumber && `ICE ${entity.iceNumber}`, entity.address].filter(Boolean).join(' · '))}</p>` : '';
const contactLine = `<p>Contact: <a href="mailto:${entity.supportEmail}">${entity.supportEmail}</a> · Privacy requests: <a href="mailto:${entity.privacyEmail}">${entity.privacyEmail}</a></p>`;
out.push(page({ url: '/privacy', title: `Privacy Policy | ${BRAND}`, description: 'How Morocco AI Tour collects, uses and protects your personal data, and how to exercise your rights under Moroccan Law 09-08.', body: `<h1>Privacy Policy</h1><p>Last updated ${esc(legal.updated)}</p>${identity}${contactLine}${legalBody(legal.privacy)}` }));
// FAQ: the same answers as the in-app help chat (data/faq.json), English for search engines.
{
  const plain = (txt) => txt.replace(/\*\*/g, '');
  const qa = faqData.topics.map((tp) => ({ q: tp.question.en, a: plain(tp.answer.en) }));
  out.push(page({
    url: '/faq',
    title: `FAQ: Booking, Payment & Offline Use | ${BRAND}`,
    description: 'Answers about booking requests, payment, accounts, privacy, offline Sahara mode, installing the app and AI answers on Morocco AI Tour.',
    body: `${crumbs([['Home', '/'], ['FAQ', '/faq']])}<h1>Frequently asked questions</h1>
<p>How booking, payment, your account, offline use and the AI work on Morocco AI Tour. Still stuck? Write to <a href="mailto:${faqData.email}">${faqData.email}</a>.</p>
${qa.map((f) => `<h2>${esc(f.q)}</h2><p>${esc(f.a)}</p>`).join('')}`,
    ld: [faqLd(qa), crumbLd([['Home', '/'], ['FAQ', '/faq']])],
  }));
}
out.push(page({ url: '/terms', title: `Terms of Service | ${BRAND}`, description: `The terms for using Morocco AI Tour: ${AI_ON ? 'AI suggestions' : 'suggested itineraries'}, booking requests, sellers, accounts and liability.`, body: `<h1>Terms of Service</h1><p>Last updated ${esc(legal.updated)}</p>${identity}${contactLine}${legalBody(legal.terms)}` }));

// Trip planner: the app screen; this static version is what crawlers and readers without JavaScript see.
// MSJ-210: indexable (it was noindex and thin), with how it works, what it does not do, and an FAQ.
// Every statement follows the AI flag (data/site.json aiEnabled): no AI claim while the AI is off.
{
  const plannerFaq = [
    { q: 'Is the trip planner free?', a: 'Yes. Planning a trip, saving it and taking it offline cost nothing. You only pay a local provider if you book something with them.' },
    { q: 'Can I book through the planner?', a: 'You can send a booking request to a local provider from a destination or activity. The provider confirms it and tells you how to pay; the planner itself never takes a payment.' },
    { q: AI_ON ? 'What happens if the AI is unavailable?' : 'Does the planner use AI?', a: AI_ON
      ? 'The planner then builds your itinerary from our built-in Morocco guide and tells you that it did, so you always get a plan.'
      : 'Not yet. Itineraries are built from our Morocco guide data (destinations, landmarks, distances and seasons). AI suggestions will be added later.' },
    { q: 'Can I use my itinerary without a connection?', a: 'Yes. Save the trip, then open Sahara mode: the itinerary, emergency numbers and nearest towns work offline in the desert and the mountains.' },
  ];
  const plannerName = AI_ON ? 'AI trip planner' : 'Trip planner';
  out.push(page({
    url: '/planner',
    title: `${AI_ON ? 'AI ' : ''}Morocco Trip Planner: Day-by-Day Itinerary | ${BRAND}`,
    description: fitDescription('Tell the planner how many days you have, your budget and your interests: it builds a free day-by-day Morocco itinerary with a route map.'),
    ld: [
      crumbLd([['Home', '/'], ['Trip planner', '/planner']]),
      { '@type': 'WebApplication', name: `${BRAND} ${plannerName.toLowerCase()}`, url: `${SITE}/planner`, applicationCategory: 'TravelApplication', operatingSystem: 'Any (web browser)', isAccessibleForFree: true, inLanguage: ['en', 'fr', 'ar'] },
      faqLd(plannerFaq),
    ],
    body: `${crumbs([['Home', '/'], ['Trip planner', '/planner']])}<h1>${AI_ON ? 'AI trip planner' : 'Trip planner'} for Morocco</h1>
<p>Choose how many days you have, your budget, your travel style and what you like. The planner builds a day-by-day itinerary across Morocco with a route map, places to stay and cultural tips. It is free, and it works in English, French and Arabic.</p>
<h2>How it works</h2>
<ol>
<li><strong>Pick your trip length and budget.</strong> From a weekend to several weeks; the days are spread evenly between the places you choose.</li>
<li><strong>Choose places or let the planner suggest them.</strong> Start from any of our ${cities.length} destinations in ${new Set(cities.map((c) => c.region)).size} regions, from Tangier and Chefchaouen in the north to Merzouga and Dakhla in the south.</li>
<li><strong>Get your itinerary and map.</strong> Each day lists what to see, how far the next stop is and practical tips. ${AI_ON ? 'The AI writes the plan; if it is unavailable, the built-in guide does and the planner says so.' : 'The plan is built from our Morocco guide data.'}</li>
<li><strong>Save it, share it, take it offline.</strong> Saved trips open in Sahara mode without a connection.</li>
</ol>
<h2>What the planner does not do</h2>
<p>It does not sell tickets or take payments. When you want a riad, a guide or an activity, you send a booking request to the local provider, who confirms it and tells you how to pay. Prices shown by providers are indicative until they confirm.</p>
${plannerFaq.map((f) => `<h2>${esc(f.q)}</h2><p>${esc(f.a)}</p>`).join('')}
<p>The planner runs in your browser: please enable JavaScript to use it. Meanwhile, browse <a href="/destinations">all ${cities.length} destinations</a> or read our <a href="/guides">travel guides</a>.</p>`,
  }));
}

// SEO-05: the map (/map) and Experiences & Riads (/experiences) screens. Without these files a crawler got the home
// page's head (title, description, canonical "/") at both URLs, and neither was in the sitemap. The text only states
// what the screens do and what our data holds; no listing, price or provider is named here.
{
  const KIND = { Landmark: 'sights', Activity: 'experiences', Hotel: 'places to stay', Camp: 'places to stay', Restaurant: 'places to eat' };
  const placeCount = cities.reduce((n, c) => n + (c.places?.length ?? 0), 0);
  const kindCounts = {};
  for (const c of cities) for (const p of c.places ?? []) if (KIND[p.category]) kindCounts[KIND[p.category]] = (kindCounts[KIND[p.category]] ?? 0) + 1;
  const kindList = Object.entries(kindCounts).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${n} ${k}`).join(', ');
  const byRegion = regions.map((r) => `<li><strong>${esc(r)}:</strong> ${cities.filter((c) => c.region === r)
    .map((c) => `<a href="/destinations/${citySlug(c)}">${esc(c.name)}</a>`).join(', ')}</li>`).join('');
  const mapTrail = [['Home', '/'], ['Map', '/map']];
  out.push(page({
    url: '/map',
    title: `Morocco Map: Cities, Sights and Places | ${BRAND}`,
    description: fitDescription('A map of Morocco with every destination and place in our guide listed beside it: filter by type and region, pick a place and add its city to your trip.'),
    ld: [crumbLd(mapTrail)],
    body: `${crumbs(mapTrail)}<h1>Explore Morocco on the map</h1>
<p>The map shows the ${cities.length} destinations of our guide across the ${regions.length} regions of Morocco, with ${placeCount} places inside them: ${kindList}. The same places are listed beside the map, so you can read them as a list too; on a phone the list sits under the map.</p>
<h2>How to use the map</h2>
<ul>
<li><strong>Filter</strong> by type (cities, sights, experiences, places to stay, food) and by region.</li>
<li><strong>Pick a place</strong> in the list or on the map: the pin and the list entry light up together, and the list follows the part of the map you are looking at.</li>
<li><strong>Add a city to your trip</strong> from the place you picked, then open the trip planner to turn your cities into a day-by-day itinerary.</li>
<li><strong>Get ideas</strong>: with a place selected, the map suggests the closest other cities; otherwise it suggests cities with mild weather in the current season, from our climate data.</li>
</ul>
<h2>Destinations by region</h2>
<ul>${byRegion}</ul>
<p>The map runs in your browser: please enable JavaScript to use it. Map data © OpenStreetMap contributors. You can also browse <a href="/destinations">all destinations</a> or open the <a href="/planner">trip planner</a>.</p>`,
  }));

  const expTrail = [['Home', '/'], ['Experiences & Riads', '/experiences']];
  out.push(page({
    url: '/experiences',
    title: `Experiences & Riads in Morocco | ${BRAND}`,
    description: fitDescription('Riads, Sahara treks, food and souk walks, activities and festivals across Morocco, filtered by city.'),
    ld: [crumbLd(expTrail)],
    body: `${crumbs(expTrail)}<h1>Experiences and riads in Morocco</h1>
<p>One page for the things to do and the places to stay around your trip: riads in the medinas, treks into the Sahara, food tours, activities and cultural festivals. Choose a category, pick one or more cities, and the list shows only what matches. A link from a destination page or from the trip planner opens the page already filtered to your cities.</p>
<h2>Categories</h2>
<ul>
<li><strong>Riads:</strong> traditional houses built around a courtyard, mostly inside the old medinas.</li>
<li><strong>Sahara treks:</strong> camel treks and short desert trips, from Merzouga and Zagora, with the days of the route laid out.</li>
<li><strong>Food:</strong> street food tours, cooking classes and rooftop meals.</li>
<li><strong>Activities:</strong> things to do in each destination of our guide.</li>
<li><strong>Events:</strong> festivals and cultural events across the year.</li>
</ul>
<h2>Save or request, no payment here</h2>
<p>Each card can be saved to your trip, so it shows up when you plan your days. You can also send a request to the local provider, who confirms availability and tells you how to pay; this site never takes the payment. Until a provider confirms a price, the card says “Price on request”.</p>
<p>The page runs in your browser: please enable JavaScript to use it. Meanwhile, browse <a href="/destinations">all ${cities.length} destinations</a>, read <a href="/guides/sahara-desert-trip">how to plan a Sahara desert trip</a> or open the <a href="/planner">trip planner</a>.</p>`,
  }));
}

// Sahara mode: the app screen works offline; this is its readable, indexable version.
out.push(page({
  url: '/sahara',
  title: `Sahara Mode: Travel Offline | ${BRAND}`,
  // MSJ-286: a desert photo, already credited; MSJ-203: the file is in data/social.json pageImages (the app uses it too).
  description: 'Save your trip for the desert and mountains: offline itinerary, GPS nearest towns, emergency numbers and a packing list.',
  body: `${crumbs([['Home', '/'], ['Sahara mode', '/sahara']])}<h1>Sahara mode: your trip without signal</h1>
<p>In the desert and the High Atlas, mobile coverage is patchy. Sahara mode keeps what you need on your phone: save your trip pack before you leave, and your destinations, your itinerary, the distance to the nearest towns, the emergency numbers and your packing checklist keep working with no connection. Install the app on your phone so it opens like any other app.</p>
<h2>How it works</h2>
<p>Open Sahara mode while you still have signal and tap “Save trip pack”. It stores the destinations in your roadmap and your last itinerary on the device. Offline, the GPS of your phone still works without data, so the page can tell you which towns are closest and how far they are.</p>
<h2>Emergency numbers in Morocco</h2>
<ul>${sahara.emergency.map((e) => `<li><strong>${esc(e.number)}</strong>${e.alt ? ` or ${esc(e.alt)}` : ''}: ${esc(e.label)}</li>`).join('')}</ul>
<p>Source: ${esc(sahara.source)}.</p>
<h2>Desert essentials</h2>
<ul>${sahara.tips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
<h2>Packing checklist</h2>
<ul>${sahara.packing.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
<p>Planning the trip itself? Read <a href="/guides/sahara-desert-trip">how to plan a Sahara desert trip</a> or see <a href="/destinations/merzouga">Merzouga</a> and <a href="/destinations/zagora">Zagora</a>.</p>`,
  ld: [crumbLd([['Home', '/'], ['Sahara mode', '/sahara']])],
}));

// Photo credits (MSJ-158): every Commons photo with author and licence once
// `npm run photo-credits` has filled data/photo-credits.json. Also written as JSON for the app screen.
{
  const credits = read('data/photo-credits.json');
  const rows = listCommonsFiles().map((p) => {
    const c = credits[p.file];
    return { file: p.file, usedFor: p.usedFor, filePage: c?.filePage ?? `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(p.file)}`, author: c?.author, licence: c?.licence, licenceUrl: c?.licenceUrl };
  });
  fs.writeFileSync(path.join(DIST, 'photo-list.json'), JSON.stringify(rows));
  out.push(page({
    url: '/credits', noindex: true,
    title: `Photo Credits | ${BRAND}`,
    description: 'Author and licence of every photo on Morocco AI Tour, from Wikimedia Commons.',
    body: `${crumbs([['Home', '/'], ['Photo credits', '/credits']])}<h1>Photo credits</h1>
<p>The photos on Morocco AI Tour come from Wikimedia Commons, under free licences. Each one is listed below with its author and licence; follow a name to open the original file.</p>
<ul>${rows.map((r) => `<li><strong>${esc(r.usedFor.join(' · '))}</strong>: <a href="${esc(r.filePage)}" rel="noopener">${esc(r.file.replace(/_/g, ' '))}</a> — ${r.author ? `${esc(r.author)}, ${esc(r.licence)}` : 'author and licence on the file page'}</li>`).join('')}</ul>`,
  }));
}

// 404: served by Firebase with HTTP status 404 for any unknown URL (MSJ-165). Not in the sitemap.
out.push(page({
  url: '/404', file: '404.html', noindex: true,
  title: `Page not found | ${BRAND}`,
  description: 'This page does not exist. Browse Morocco destinations, travel guides or plan a trip.',
  body: `<h1>Page not found</h1><p>This link is broken or the page has moved. Here are the best places to continue:</p>
<ul><li><a href="/destinations">All 40 destinations</a></li><li><a href="/guides">Travel guides</a></li><li><a href="/">Plan my trip</a></li></ul>`,
}));

// MSJ-484: neutral page for app-only addresses (firebase.json rewrites); not a page, so not in pages.json.
fs.writeFileSync(path.join(DIST, APP_SHELL_FILE), appShellHtml(viteTemplate, BRAND));

// Page list for scripts/build-sitemap.mjs (runs next in `npm run build`).
// MSJ-181: the installed-app description follows the same AI flag.
{
  const mf = path.join(DIST, 'manifest.webmanifest');
  if (fs.existsSync(mf)) {
    const m = JSON.parse(fs.readFileSync(mf, 'utf8'));
    m.description = fillN(AI_ON ? SITE_CFG.manifest.aiOn : SITE_CFG.manifest.aiOff);
    fs.writeFileSync(mf, JSON.stringify(m, null, 2));
  }
}
fs.writeFileSync(path.join(DIST, 'pages.json'), JSON.stringify(out.map(({ url, noindex, sources, alternates }) => ({ url, noindex, sources, alternates })), null, 1));

const bad = out.filter((p) => p.h1 !== 1);
const thin = out.filter((p) => !p.noindex && p.words < (p.url === '/' ? 600 : 300));
console.log(`prerendered ${out.length} pages (${out.filter((p) => !p.noindex).length} indexable); min words ${Math.min(...out.map((p) => p.words))}; home ${out[0].words} words`);
if (thin.length) console.log('under target:', thin.map((p) => `${p.url} (${p.words})`).join(', '));
const offBrand = out.filter((p) => !p.title.endsWith(` | ${BRAND}`));
if (offBrand.length) { console.error('titles not ending with "| ' + BRAND + '":', offBrand.map((p) => `${p.url}: ${p.title}`).join('; ')); process.exit(1); }
if (bad.length) { console.error('pages without exactly one H1:', bad.map((p) => p.url).join(', ')); process.exit(1); }

// Give the service worker a new version on every build, so installed apps fetch
// the new release and drop the old cached files instead of keeping them.
{
  const sw = path.join(DIST, 'service-worker.js');
  const build = Date.now().toString(36);
  fs.writeFileSync(sw, fs.readFileSync(sw, 'utf8').replace(/const VERSION = '[^']*';/, `const VERSION = 'b-${build}';`));
  console.log(`service worker version b-${build}`);
}
