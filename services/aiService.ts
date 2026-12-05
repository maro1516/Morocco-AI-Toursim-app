// Every AI feature the UI uses. Each call tries the Edge Function first and
// falls back to the offline guide, so features never break. `notice` is set
// when the guide answered, so the UI can say so.
import { City, Expense, ItineraryResponse, Place, TravelPolicy } from '../types';
import { aiErrorText, AiError, invokeAI } from './aiClient';
import { findCity, getCities } from './cityService';
import {
  guideChat, guideCityDetails, guideCityInsights, guideItinerary, guidePlaces, guideSearch, guideSpending,
  ItineraryParams, SpendingAnalysis,
} from './guide';
import { parseMapQuery, type MapAnswer } from './mapQuery';

export interface Source { uri: string; title?: string }
export interface ChatTurn { role: 'user' | 'model'; text: string }
export interface WithNotice<T> { data: T; notice?: string }

/** Runs the AI task; on a recoverable AI error returns the guide's answer instead. */
async function withGuide<T>(run: () => Promise<T>, fallback: () => T): Promise<WithNotice<T>> {
  try {
    return { data: await run() };
  } catch (err) {
    const e = err instanceof AiError ? err : new AiError('failed', String(err));
    if (e.code !== 'not_configured') console.warn('AI fallback:', e.code, e.message);
    return { data: fallback(), notice: aiErrorText(e.code) };
  }
}

const cityContext = () =>
  getCities().map((c) => ({ name: c.name, region: c.region, coordinates: c.coordinates, highlights: c.highlights }));

export const aiService = {
  /** Travel question with optional chat history; answers from the guide when AI is off. */
  ask(question: string, history: ChatTurn[] = []) {
    return withGuide(
      () => invokeAI<{ text: string; sources: Source[] }>('chat', { question, history }),
      () => ({ text: guideChat(question), sources: [] as Source[] }),
    );
  },

  /** Short AI text for an app feature (tooltips, summaries). Falls back to `fallback`. */
  async summarize(text: string, context: string, fallback: string): Promise<string> {
    const r = await withGuide(
      () => invokeAI<{ text: string }>('chat', { question: text, context }).then((d) => d.text),
      () => fallback,
    );
    return r.data;
  },

  generateItinerary(p: ItineraryParams) {
    return withGuide(
      () => invokeAI<ItineraryResponse>('itinerary', { ...p, citiesContext: cityContext() }),
      () => guideItinerary(p),
    );
  },

  async cityInsights(city: City): Promise<string> {
    const r = await withGuide(
      () => invokeAI<{ insights: string }>('city-insights', { cityName: city.name }).then((d) => d.insights),
      () => guideCityInsights(city),
    );
    return r.data;
  },

  /** Curated places first; AI suggestions are appended when available. */
  async cityPlaces(city: City): Promise<Place[]> {
    const curated = guidePlaces(city);
    const r = await withGuide(
      () => invokeAI<Omit<Place, 'id' | 'image'>[]>('city-places', { cityName: city.name }),
      () => [],
    );
    const extra = r.data
      .filter((p) => p?.name && !curated.some((c) => c.name === p.name))
      .map((p, i) => ({ ...p, id: `ai-${city.id}-${i}`, image: city.image, price: Number(p.price) || 0 }));
    return [...curated, ...extra];
  },

  async cityDetails(city: City): Promise<Partial<City>> {
    if (city.description && city.highlights.length) return guideCityDetails(city);
    const r = await withGuide(() => invokeAI<Partial<City>>('city-details', { cityName: city.name }), () => guideCityDetails(city));
    return r.data;
  },

  /** Known destinations first, AI suggestions for anything not in the dataset. */
  async searchCities(query: string): Promise<City[]> {
    const local = guideSearch(query);
    if (local.length) return local;
    const r = await withGuide(() => invokeAI<Partial<City>[]>('search-cities', { query }), () => []);
    return r.data
      .filter((c) => c?.name)
      .map((c) => findCity(c.name!) ?? ({
        id: `search-${c.name!.toLowerCase().replace(/\s+/g, '-')}`, name: c.name!, description: c.description,
        image: getCities()[0].image, highlights: c.highlights ?? [], tags: c.tags ?? [], region: c.region,
        category: c.category, coordinates: c.coordinates, places: [],
      } as City));
  },

  /**
   * "Ask the map" with the AI (MSJ-255). Names the AI returns are kept only when they are in the
   * dataset; if nothing valid comes back, or the call fails, the guide answers and the notice says so.
   */
  mapQuery(text: string, cities: City[]) {
    return withGuide<MapAnswer>(
      async () => {
        const r = await invokeAI<{ cities: string[]; route: string[]; reason: string }>('map_query', {
          query: text, cities: cityContext(),
        });
        const pick = (names: string[]) => names.map((n) => findCity(n)).filter((c): c is City => Boolean(c));
        const matched = pick(r.cities ?? []);
        const route = pick(r.route ?? []);
        if (!matched.length && !route.length) throw new AiError('failed', 'no_valid_city');
        return { cities: [...new Set([...matched, ...route])], route, reason: String(r.reason ?? ''), source: 'ai' as const };
      },
      () => parseMapQuery(text, getCities()),
    );
  },

  analyzeSpending(expenses: Expense[], role: string, policy: TravelPolicy | null) {
    return withGuide(
      () => invokeAI<SpendingAnalysis>('analyze-spending', { expenses, role, policy }),
      () => guideSpending(expenses),
    );
  },

  /** MSJ-224: needs the AI (no offline equivalent); throws AiError when unavailable. Fields it could not read are null. */
  async parseReceipt(file: File) {
    const data = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
    return invokeAI<ReceiptReading>('parse-receipt', { image: { mimeType: file.type, data } });
  },
};

/** MSJ-224: what the receipt reader returns (supabase/functions/ai/receipt.ts › normalizeReceipt). */
export interface ReceiptReading {
  merchant: string | null; date: string | null; total: number | null; currency: string | null;
  tax: number | null; category: 'Hotel' | 'Meal' | 'Transport' | 'Flight' | 'Activity' | 'Other';
  invoiceNumber: string | null; supplierIce: string | null;
}
