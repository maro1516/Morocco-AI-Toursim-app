// Minimal Gemini REST client (no SDK: fewer dependencies, faster cold start).
const API = 'https://generativelanguage.googleapis.com/v1beta/models';

// gemini-2.5-flash is closed to new API keys (404, 2026-12-04). Gemini 3.6 Flash / 3.5 Flash-Lite and later
// reject the old sampling parameters (temperature, top_p, top_k), so none are sent. Override with GEMINI_MODEL.
export const MODEL = Deno.env.get('GEMINI_MODEL') ?? 'gemini-3.5-flash-lite';
export const isConfigured = () => Boolean(Deno.env.get('GEMINI_API_KEY'));
// The browser stops waiting after 25 s (AI_TIMEOUT_MS in services/aiClient.ts) and shows the offline guide; stop the
// model call before that so a late answer is not paid for and never lands after the traveller has moved on.
export const TIMEOUT_MS = Number(Deno.env.get('GEMINI_TIMEOUT_MS')) || 22_000;

export interface Turn {
  role: 'user' | 'model';
  text: string;
}

interface Options {
  system?: string;
  history?: Turn[];
  json?: boolean;
  schema?: unknown;
  search?: boolean;
  image?: { mimeType: string; data: string };
}

export interface GeminiResult {
  text: string;
  sources: { uri: string; title?: string }[];
  tokens?: number;
}

export async function generate(prompt: string, opts: Options = {}): Promise<GeminiResult> {
  const key = Deno.env.get('GEMINI_API_KEY');
  if (!key) throw new Error('not_configured');

  const userParts: unknown[] = [{ text: prompt }];
  if (opts.image) userParts.push({ inline_data: { mime_type: opts.image.mimeType, data: opts.image.data } });

  const body: Record<string, unknown> = {
    contents: [
      ...(opts.history ?? []).map((t) => ({ role: t.role, parts: [{ text: t.text }] })),
      { role: 'user', parts: userParts },
    ],
    generationConfig: {
      ...(opts.json ? { responseMimeType: 'application/json' } : {}),
      ...(opts.schema ? { responseSchema: opts.schema } : {}),
    },
  };
  if (opts.system) body.systemInstruction = { parts: [{ text: opts.system }] };
  if (opts.search) body.tools = [{ google_search: {} }];

  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
  let data: Record<string, any>;
  try {
    const res = await fetch(`${API}/${MODEL}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify(body),
      signal: abort.signal,
    });
    if (!res.ok) throw new Error(`gemini_${res.status}: ${(await res.text()).slice(0, 300)}`);
    data = await res.json();
  } catch (err) {
    if (abort.signal.aborted) throw new Error('gemini_timeout');
    throw err;
  } finally {
    clearTimeout(timer);
  }
  const cand = data.candidates?.[0];
  const text = (cand?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? '').join('');
  if (!text) throw new Error('gemini_empty');
  const sources = (cand?.groundingMetadata?.groundingChunks ?? [])
    .map((c: { web?: { uri: string; title?: string } }) => c.web)
    .filter(Boolean);
  return { text, sources, tokens: data.usageMetadata?.totalTokenCount };
}

/** Parses a JSON answer, tolerating ```json fences. */
export function parseJson<T>(text: string): T {
  return JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, '').trim()) as T;
}
