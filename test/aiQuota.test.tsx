import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, act, waitFor } from '@testing-library/react';

let usageCount = 0;
// These tests simulate the AI switched on (data/site.json has it off in production).
vi.mock('../services/brand', async (orig) => ({ ...(await orig<typeof import('../services/brand')>()), AI_ENABLED: true }));
vi.mock('../services/supabaseClient', () => ({
  isSupabaseConfigured: true,
  supabase: {
    from: () => ({ select: () => ({ gte: async () => ({ count: usageCount, error: null }) }) }),
    functions: { invoke: vi.fn() },
  },
  unwrap: (r: { data: unknown }) => r.data,
}));

import { AiQuotaLine } from '../components/atoms/AiQuotaLine';
import { supabase } from '../services/supabaseClient';
import { invokeAI, aiErrorText } from '../services/aiClient';

describe('AI quota line', () => {
  beforeEach(() => { usageCount = 0; });

  it('stays hidden while the AI has not answered (e.g. not switched on)', () => {
    const { container } = render(<AiQuotaLine signedIn />);
    expect(container.textContent).toBe('');
  });

  it('shows what is left after an AI answer, and warns near the limit', async () => {
    usageCount = 57;
    (supabase.functions.invoke as ReturnType<typeof vi.fn>).mockResolvedValue({ data: { text: 'ok' }, error: null });
    render(<AiQuotaLine signedIn />);
    await act(async () => { await invokeAI('chat', { question: 'hi' }); });
    await waitFor(() => expect(screen.getByText('3 of 60 AI questions left this hour')).toBeDefined());
    expect(screen.getByText(/3 of 60/).className).toMatch(/amber/);
  });

  it('tells guests their limit and the signed-in one', async () => {
    (supabase.functions.invoke as ReturnType<typeof vi.fn>).mockResolvedValue({ data: { text: 'ok' }, error: null });
    render(<AiQuotaLine signedIn={false} />);
    await act(async () => { await invokeAI('chat', { question: 'hi' }); });
    expect(screen.getByText('Guests get 20 AI questions an hour. Sign in for 60.')).toBeDefined();
  });

  it('explains fallbacks in the chosen language', async () => {
    const { setLang } = await import('../services/i18n');
    setLang('fr');
    expect(aiErrorText('rate_limited')).toMatch(/limite horaire/);
    setLang('en');
  });
});
