// Transport to the `ai` Edge Function. Callers get typed data or an AiError
// whose `code` tells them whether to fall back to the offline guide.
import { FunctionsHttpError } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from './supabaseClient';
import { t, type Key } from './i18n';
import { AI_ENABLED } from './brand';

export type AiTask =
  | 'chat' | 'itinerary' | 'city-insights' | 'city-places' | 'city-details'
  | 'search-cities' | 'analyze-spending' | 'parse-receipt' | 'map_query';

export type AiErrorCode = 'not_configured' | 'sign_in_required' | 'rate_limited' | 'offline' | 'failed';

export class AiError extends Error {
  constructor(public code: AiErrorCode, message?: string) {
    super(message ?? code);
  }
}

/** Shown when the guide answered instead of the AI, in the user's language. */
export const aiErrorText = (code: AiErrorCode): string => t(`ai.${code}` as Key);

/** Hourly AI limits; must match LIMIT_PER_HOUR in supabase/functions/ai/ratelimit.ts (guests also share a global cap there). */
export const AI_LIMIT_PER_HOUR = { user: 60, guest: 20 } as const;

/** Whether the AI answered recently ('on'), is switched off ('off'), or has not been tried. */
let aiStatus: 'unknown' | 'on' | 'off' = 'unknown';
export const getAiStatus = () => aiStatus;
const AI_EVENT = 'mat:ai-call';
const announce = (status: typeof aiStatus) => {
  aiStatus = status;
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(AI_EVENT));
};
/** Calls `cb` after every AI call (to refresh a quota counter). Returns an unsubscribe. */
export function onAiCall(cb: () => void): () => void {
  window.addEventListener(AI_EVENT, cb);
  return () => window.removeEventListener(AI_EVENT, cb);
}

export const AI_TIMEOUT_MS = 25_000;

export async function invokeAI<T>(task: AiTask, payload: Record<string, unknown> = {}): Promise<T> {
  // The AI switch (data/site.json aiEnabled) is final: while it is off, no request leaves the browser.
  if (!AI_ENABLED) { announce('off'); throw new AiError('not_configured'); }
  if (!isSupabaseConfigured) throw new AiError('not_configured');
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new AiError('offline');

  // A free-tier backend can take a while to wake up; never leave the traveller waiting.
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new AiError('failed', 'timeout')), AI_TIMEOUT_MS);
  });
  const { data, error } = await Promise.race([supabase.functions.invoke('ai', { body: { task, ...payload } }), timeout])
    .finally(() => clearTimeout(timer));
  if (!error) {
    announce('on');
    return data as T;
  }

  if (error instanceof FunctionsHttpError) {
    const body = await error.context.json().catch(() => ({}));
    const code = body?.error as string;
    if (code === 'not_configured') announce('off');
    if (code === 'rate_limited') announce('on');
    if (code === 'not_configured' || code === 'sign_in_required' || code === 'rate_limited') throw new AiError(code);
    throw new AiError('failed', code);
  }
  throw new AiError('offline', error.message);
}
