import { describe, it, expect, vi } from 'vitest';

// Production state: data/site.json aiEnabled false. No AI request may leave the browser.
vi.mock('../services/brand', async (orig) => ({ ...(await orig<typeof import('../services/brand')>()), AI_ENABLED: false }));
vi.mock('../services/supabaseClient', () => ({
  isSupabaseConfigured: true,
  supabase: { functions: { invoke: vi.fn() } },
}));

import { invokeAI, AiError, getAiStatus } from '../services/aiClient';
import { supabase } from '../services/supabaseClient';

describe('AI switch off', () => {
  it('throws not_configured without calling the ai Edge Function', async () => {
    await expect(invokeAI('city-insights', { cityName: 'Fès' })).rejects.toMatchObject({ code: 'not_configured' });
    await expect(invokeAI('map_query', { query: 'desert', cities: [{ name: 'Merzouga' }] })).rejects.toBeInstanceOf(AiError);
    expect(supabase.functions.invoke).not.toHaveBeenCalled();
    expect(getAiStatus()).toBe('off');
  });
});
