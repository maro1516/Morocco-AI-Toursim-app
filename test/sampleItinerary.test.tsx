import { describe, it, expect, vi, afterEach } from 'vitest';
import fs from 'node:fs';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import cities from '../data/morocco.json';
import type { City } from '../types';
import { SampleItineraryPreview, sampleTripQuery } from '../components/SampleItineraryPreview';
import { READY_TRIPS, SAMPLE_TRIP, readyTrip } from '../services/quickTrips';
import { guideItinerary } from '../services/guide';
import { t } from '../services/i18n';
import { AI_ENABLED } from '../services/brand';

// MSJ-440: sample itinerary under the home hero.
const all = cities as unknown as City[];

afterEach(() => {
  cleanup();
  window.history.replaceState(null, '', '/');
});

describe('SAMPLE_TRIP', () => {
  it('uses real destinations and tags, is found by readyTrip() and stays out of the three quick-start trips', () => {
    const names = new Set(all.map((c) => c.name));
    const tags = new Set(all.flatMap((c) => c.tags ?? []));
    for (const c of SAMPLE_TRIP.cities) expect(names.has(c), c).toBe(true);
    for (const i of SAMPLE_TRIP.interests) expect(tags.has(i), i).toBe(true);
    expect(readyTrip(SAMPLE_TRIP.id)).toBe(SAMPLE_TRIP);
    expect(READY_TRIPS.map((r) => r.id)).not.toContain(SAMPLE_TRIP.id);
  });
  it('the guide builds one day per stop, in travel order from Marrakech to Merzouga', () => {
    const plan = guideItinerary({ duration: SAMPLE_TRIP.days, interests: SAMPLE_TRIP.interests, budget: 'moderate', season: '', roadmapCities: SAMPLE_TRIP.cities, style: SAMPLE_TRIP.style, isBusinessTrip: false, businessHours: 0 });
    expect(plan.itinerary.map((d) => d.location)).toEqual(['Marrakech', 'Aït Ben Haddou', 'Merzouga']);
  });
  it('the static home (scripts/prerender.mjs) links to the same trip and stops', () => {
    const src = fs.readFileSync('scripts/prerender.mjs', 'utf8');
    expect(src).toContain(`id: '${SAMPLE_TRIP.id}'`);
    expect(src).toContain(JSON.stringify(SAMPLE_TRIP.cities));
    expect(src).toContain('&amp;edit=1');
  });
});

describe('SampleItineraryPreview', () => {
  it('renders without a signed-in user, labelled as a sample (from the guide while the AI is off), with no prices', () => {
    const { container } = render(<SampleItineraryPreview onCustomize={vi.fn()} />);
    expect(screen.getByRole('heading', { level: 2, name: t('sample.title') })).toBeInTheDocument();
    expect(screen.getByText(AI_ENABLED ? t('sample.label') : t('sample.label.off'))).toBeInTheDocument();
    if (!AI_ENABLED) expect(container.textContent).not.toMatch(/\bAI itinerary\b/i);
    const tabs = screen.getAllByRole('tab');
    expect(tabs).toHaveLength(3);
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true');
    // Day 1 shows real Marrakech highlights from data/morocco.json.
    const marrakech = all.find((c) => c.name === 'Marrakech')!;
    expect(screen.getByRole('tabpanel').textContent).toContain(marrakech.highlights[0]);
    expect(container.textContent).not.toMatch(/(€|\$|MAD|\bDH\b)\s?\d|\d\s?(€|MAD|DH)\b/);
  });

  it('switches day with a click and with the arrow keys', () => {
    render(<SampleItineraryPreview onCustomize={vi.fn()} />);
    fireEvent.click(screen.getByRole('tab', { name: /Merzouga/ }));
    expect(screen.getByRole('tabpanel').textContent).toContain('Erg Chebbi');
    fireEvent.keyDown(screen.getByRole('tab', { name: /Merzouga/ }), { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: /Marrakech/ })).toHaveAttribute('aria-selected', 'true');
  });

  it('"Customize this trip" is a crawlable planner link and hands the sample trip to the prefill', () => {
    const onCustomize = vi.fn();
    render(<SampleItineraryPreview onCustomize={onCustomize} />);
    const cta = screen.getByRole('link', { name: /Customize this trip/ });
    expect(cta).toHaveAttribute('href', `/planner?trip=${SAMPLE_TRIP.id}&edit=1`);
    const notPrevented = fireEvent.click(cta);
    expect(notPrevented).toBe(false); // the app navigates itself, no full page load
    expect(onCustomize).toHaveBeenCalledWith(SAMPLE_TRIP);
    expect(sampleTripQuery(SAMPLE_TRIP)).toBe(`trip=${SAMPLE_TRIP.id}&edit=1`);
  });
});

describe('planner prefill from the sample (?trip=…&edit=1)', () => {
  it('opens the detailed form with the sample length and stops filled in', async () => {
    window.history.replaceState(null, '', `/planner?${sampleTripQuery()}`);
    const { ItineraryGenerator } = await import('../components/ItineraryGenerator');
    render(<ItineraryGenerator roadmap={[]} onShowNotification={vi.fn()} />);
    const form = document.getElementById('planner-custom')!;
    expect(form.hidden).toBe(false);
    await waitFor(() => expect((screen.getByLabelText(t('planner.duration')) as HTMLInputElement).value).toBe(String(SAMPLE_TRIP.days)));
    for (const c of SAMPLE_TRIP.cities) expect(form.textContent).toContain(c);
  });
});
