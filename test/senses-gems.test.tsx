import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import cities from '../data/morocco.json';
import senses from '../data/senses.json';
import { senseFor } from '../services/senses';

vi.mock('../services/hiddenGems', async () => ({
  currentGem: vi.fn(),
}));
// The card is behind data/site.json hiddenGemsEnabled (off until migration 025); these tests switch it on.
vi.mock('../services/brand', async (orig) => ({ ...(await orig<typeof import('../services/brand')>()), HIDDEN_GEMS_ENABLED: true }));
const gems = await import('../services/hiddenGems');
const { HiddenGemCard } = await import('../components/HiddenGemCard');

describe('sensory lines (MSJ-246)', () => {
  const lines = senses.lines as Record<string, Record<string, string>>;
  it('every destination has a line in EN, FR and AR; English at most 90 characters', () => {
    for (const c of cities as { name: string }[]) {
      const l = lines[c.name];
      expect(l, c.name).toBeDefined();
      expect(l.en.length, c.name).toBeLessThanOrEqual(90);
      expect(l.fr.trim().length).toBeGreaterThan(0);
      expect(l.ar).toMatch(/[؀-ۿ]/);
    }
  });
  it('falls back to English, and to nothing for unknown places', () => {
    expect(senseFor('Fès', 'fr')).toMatch(/ânes/);
    expect(senseFor('Nowhere', 'en')).toBeUndefined();
  });
});

describe('HiddenGemCard (MSJ-248)', () => {
  it('shows nothing when no gem is published (no placeholder)', async () => {
    vi.mocked(gems.currentGem).mockResolvedValue(null);
    const { container } = render(<HiddenGemCard />);
    await waitFor(() => expect(gems.currentGem).toHaveBeenCalled());
    expect(container.textContent).toBe('');
  });
  it('shows the gem with the partner and Sponsored labels', async () => {
    vi.mocked(gems.currentGem).mockResolvedValue({
      id: '1', weekStart: '2026-11-30', place: 'Café Clock', cityName: 'Fès',
      title: { en: 'Camel burger with a view', fr: null, ar: null }, body: { en: 'A rooftop in the medina with a cultural program.', fr: null, ar: null },
      imageUrl: null, suggestedBy: 'Riad X', sponsored: true, published: true,
    });
    render(<HiddenGemCard />);
    expect(await screen.findByRole('heading', { name: 'Camel burger with a view' })).toBeDefined();
    expect(screen.getByText('Sponsored')).toBeDefined();
    expect(screen.getByText('Suggested by Riad X')).toBeDefined();
  });
});
