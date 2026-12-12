// One entry per AI feature: validate input, build the prompt, shape the output.
// Offline fallbacks live in the client (services/guide.ts), not here.
import { generate, parseJson, Turn } from './gemini.ts';
import { normalizeReceipt, receiptReadingAllowed, RECEIPT_PROMPT, RECEIPT_SCHEMA, RECEIPT_TYPES } from './receipt.ts';
import { normalizeItinerary, travellerBrief, type KnownCity } from './itinerary.ts';

export class BadRequest extends Error {}

const str = (v: unknown, name: string, max: number): string => {
  if (typeof v !== 'string' || !v.trim()) throw new BadRequest(`${name} is required`);
  return v.trim().slice(0, max);
};
const strArr = (v: unknown, max = 20): string[] =>
  Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, max).map((x) => x.slice(0, 100)) : [];

const GUIDE = `You are the Morocco AI Tour assistant, an expert guide to Morocco: its 12 regions, cities,
culture, food, history, transport, etiquette and seasons. Answer warmly and concisely (under 180 words
unless asked for detail), with concrete names of places. Prices in MAD when relevant. If a question is
not about travel or Morocco, answer briefly and steer back to trip planning. Never invent opening hours
or prices you are unsure of; say they should be checked locally.`;

/** Languages the app offers besides English; anything else gets English. */
const LANGUAGE_NAME: Record<string, string> = { fr: 'French', es: 'Spanish', ar: 'Arabic' };

const ITINERARY_SCHEMA = {
  type: 'OBJECT',
  properties: {
    title: { type: 'STRING' },
    summary: { type: 'STRING' },
    itinerary: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          day: { type: 'NUMBER' },
          location: { type: 'STRING' },
          activities: { type: 'ARRAY', items: { type: 'STRING' } },
          tips: { type: 'STRING' },
          commuteTime: { type: 'STRING' },
          coordinates: { type: 'OBJECT', properties: { lat: { type: 'NUMBER' }, lng: { type: 'NUMBER' } }, required: ['lat', 'lng'] },
          hotel: { type: 'OBJECT', properties: { name: { type: 'STRING' }, description: { type: 'STRING' } } },
          bar: { type: 'OBJECT', properties: { name: { type: 'STRING' }, description: { type: 'STRING' } } },
          monument: { type: 'OBJECT', properties: { name: { type: 'STRING' }, description: { type: 'STRING' } } },
          event: { type: 'OBJECT', properties: { name: { type: 'STRING' }, description: { type: 'STRING' }, time: { type: 'STRING' } } },
        },
        required: ['day', 'location', 'activities', 'tips', 'coordinates'],
      },
    },
    culturalAdvice: { type: 'ARRAY', items: { type: 'STRING' } },
  },
  required: ['title', 'summary', 'itinerary', 'culturalAdvice'],
};

type Handler = (p: Record<string, unknown>) => Promise<{ data: unknown; tokens?: number }>;

export const TASKS: Record<string, { guestAllowed: boolean; run: Handler }> = {
  chat: {
    guestAllowed: true,
    run: async (p) => {
      const question = str(p.question, 'question', 2000);
      const context = typeof p.context === 'string' ? p.context.slice(0, 4000) : '';
      const history: Turn[] = Array.isArray(p.history)
        ? (p.history as Turn[])
            .filter((t) => (t.role === 'user' || t.role === 'model') && typeof t.text === 'string')
            .slice(-10)
            .map((t) => ({ role: t.role, text: t.text.slice(0, 2000) }))
        : [];
      const r = await generate(question, {
        system: context ? `${GUIDE}\n\nTask context: ${context}` : GUIDE,
        history,
        search: !context, // live facts for open questions; app context needs none
      });
      return { data: { text: r.text, sources: r.sources }, tokens: r.tokens };
    },
  },

  itinerary: {
    guestAllowed: false,
    run: async (p) => {
      const duration = Number(p.duration);
      if (!Number.isInteger(duration) || duration < 1 || duration > 30) throw new BadRequest('duration must be 1-30');
      const cities = (Array.isArray(p.citiesContext) ? p.citiesContext.slice(0, 60) : []) as KnownCity[];
      const roadmap = strArr(p.roadmapCities);
      const prompt = `Create a ${duration}-day Morocco itinerary with exactly ${duration} days, numbered 1 to ${duration}.
Style: ${String(p.style ?? 'culture').slice(0, 30)}. Interests: ${strArr(p.interests).join(', ') || 'general'}.
${travellerBrief(p).join('\n')}
${p.isBusinessTrip ? `Business trip: only ${Math.min(Math.max(Number(p.businessHours) || 4, 1), 24)} free hours per day, keep it compact.` : ''}
${roadmap.length ? `Must include: ${roadmap.join(', ')}. If the days are too few for them, say so in the summary.` : ''}
Known destinations with coordinates (prefer these, reuse their coordinates exactly): ${JSON.stringify(cities)}
Rules: fit everything to the travellers, budget and season above, and say in the summary who the plan is for;
order stops to minimise driving; a road leg over about 600 km is a domestic flight; give a realistic commute time
from the previous stop (no prices); one main location per day with its lat/lng; suggest a stay that fits the budget
(no price), an evening spot (a cafe, tea room or lounge; no bars for families or spiritual trips), a monument and a
timed event or activity; 3-5 concrete, real activities per day (fewer on travel days and for families), no activity
repeated; surprise the traveller with one lesser-known place or local experience every two days; 4-6 cultural tips
suited to these travellers. Never invent prices, opening hours or events you are unsure of.
${LANGUAGE_NAME[String(p.language)] ? `Write every text field in ${LANGUAGE_NAME[String(p.language)]}; keep place names in their usual spelling.` : ''}`;
      const r = await generate(prompt, { system: GUIDE, json: true, schema: ITINERARY_SCHEMA });
      const data = normalizeItinerary(parseJson(r.text), duration, cities);
      return { data, tokens: r.tokens };
    },
  },

  'city-insights': {
    guestAllowed: true,
    run: async (p) => {
      const city = str(p.cityName, 'cityName', 100);
      const r = await generate(
        `Give a short local's guide to ${city}, Morocco: 3 must-see sights, 2 authentic places to eat, 1 tip
to avoid crowds or scams, and the best season to visit. Markdown bullet list, under 160 words.`,
        { system: GUIDE, search: true },
      );
      return { data: { insights: r.text, sources: r.sources }, tokens: r.tokens };
    },
  },

  'city-places': {
    guestAllowed: true,
    run: async (p) => {
      const city = str(p.cityName, 'cityName', 100);
      const r = await generate(
        `List 6 real, well-known places in ${city}, Morocco: 2 activities, 2 hotels or riads, 2 restaurants.
JSON array of {"name","description" (max 25 words),"price" (number, typical cost in USD),"category" ("Activity"|"Hotel"|"Restaurant")}.`,
        { json: true },
      );
      const list = parseJson<unknown[]>(r.text);
      return { data: Array.isArray(list) ? list.slice(0, 12) : [], tokens: r.tokens };
    },
  },

  'city-details': {
    guestAllowed: true,
    run: async (p) => {
      const city = str(p.cityName, 'cityName', 100);
      const r = await generate(
        `Describe ${city}, Morocco for travellers. JSON {"description" (max 40 words),"highlights" (5 strings),
"tags" (4 strings),"budget" ("$"|"$$"|"$$$")}.`,
        { json: true },
      );
      return { data: parseJson(r.text), tokens: r.tokens };
    },
  },

  'search-cities': {
    guestAllowed: true,
    run: async (p) => {
      const q = str(p.query, 'query', 200);
      const r = await generate(
        `Which 3-5 real Moroccan cities or towns best match "${q}"? JSON array of {"name","description"
(max 25 words),"category","region","coordinates":{"lat","lng"},"highlights" (3 strings),"tags" (3 strings)}.`,
        { json: true },
      );
      const list = parseJson<unknown[]>(r.text);
      return { data: Array.isArray(list) ? list.slice(0, 5) : [], tokens: r.tokens };
    },
  },

  // MSJ-255: "ask the map". Only names from the dataset the client sends are kept; anything else is dropped.
  map_query: {
    guestAllowed: true,
    run: async (p) => {
      const query = str(p.query, 'query', 300);
      const names = Array.isArray(p.cities)
        ? (p.cities as { name?: unknown }[]).slice(0, 60).map((c) => String(c?.name ?? '')).filter((n) => n && n.length <= 100)
        : [];
      if (!names.length) throw new BadRequest('cities is required');
      const allowed = new Set(names);
      const r = await generate(
        `A traveller asks a Morocco map: "${query}".
Choose destinations ONLY from this list: ${JSON.stringify(names)}.
JSON {"cities": names matching the question (max 8), "route": the same kind of names in travel order, filled only when the
question asks for days or a trip (otherwise empty), "reason": one sentence, max 200 characters, saying why}.
Never write a name that is not in the list.`,
        { system: GUIDE, json: true },
      );
      const data = parseJson<{ cities?: unknown; route?: unknown; reason?: unknown }>(r.text);
      const keep = (v: unknown) => (Array.isArray(v)
        ? [...new Set(v.filter((x): x is string => typeof x === 'string' && allowed.has(x)))].slice(0, 8)
        : []);
      return {
        data: {
          cities: keep(data?.cities),
          route: keep(data?.route),
          reason: typeof data?.reason === 'string' ? data.reason.slice(0, 300) : '',
        },
        tokens: r.tokens,
      };
    },
  },

  'analyze-spending': {
    guestAllowed: false,
    run: async (p) => {
      const expenses = Array.isArray(p.expenses) ? p.expenses.slice(0, 200) : [];
      const role = String(p.role ?? 'user').slice(0, 40);
      const r = await generate(
        `Analyse these travel expenses in Morocco for a ${role}. Expenses: ${JSON.stringify(expenses)}.
Policy: ${JSON.stringify(p.policy ?? null)}. JSON {"summary" (string),"byCategory" ({category: total}),
"violations" (string array),"suggestions" (string array),"vatEstimate" (number, Moroccan TVA in MAD)}.`,
        { json: true },
      );
      return { data: parseJson(r.text), tokens: r.tokens };
    },
  },

  // MSJ-224: receipts and supplier invoices (image or PDF). Checked and cleaned by normalizeReceipt; paid tier only.
  'parse-receipt': {
    guestAllowed: false,
    run: async (p) => {
      if (!receiptReadingAllowed((k) => Deno.env.get(k))) throw new BadRequest('receipt reading is off until the paid Gemini tier is active');
      const img = p.image as { mimeType?: string; data?: string } | undefined;
      if (!img?.data || !RECEIPT_TYPES.includes(img.mimeType ?? '')) throw new BadRequest('a PNG, JPEG, WebP, HEIC image or a PDF is required');
      if (img.data.length > 7_000_000) throw new BadRequest('file too large (max ~5 MB)');
      const r = await generate(RECEIPT_PROMPT, { json: true, schema: RECEIPT_SCHEMA, image: { mimeType: img.mimeType!, data: img.data } });
      return { data: normalizeReceipt(parseJson(r.text), new Date().toISOString().slice(0, 10)), tokens: r.tokens };
    },
  },
};
