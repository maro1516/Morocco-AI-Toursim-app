// MSJ-515: smart review of a saved trip with add-ons (catalogue experiences and riads, Bazaar stalls, car with driver).
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import React from 'react';
import type { ItineraryItem, SavedItinerary, Stall } from '../types';
import { MOROCCO_CITIES } from '../data/morocco';
import { buildCatalog, type CatalogItem } from '../services/catalog';
import { reviewTrip, tripPace, tripStops, longLegs, LONG_LEG_KM, MAX_ADDONS, PER_CATEGORY } from '../services/tripReview';
import { OPEN_BOOKING_REQUEST_EVENT, type BookingRequestSource } from '../services/bookingRequest';
import { readTripDraft, writeTripDraft } from '../services/tripDraft';
import { setRoadmapState } from '../hooks/useRoadmap';
import { axeViolations } from './axeHelper';

let liveStalls: Stall[] = [];
vi.mock('../services/dataService', () => ({
  dataService: {
    deleteItinerary: vi.fn(),
    subscribeToStalls: (cb: (s: Stall[]) => void) => { cb(liveStalls); return () => {}; },
  },
}));

import { TripReview } from '../components/molecules/TripReview';
import { SavedTripModal } from '../components/SavedTripModal';

const day = (n: number, location: string, activities = ['Walk']): ItineraryItem => ({ day: n, location, activities, tips: '' });
const trip = (style: SavedItinerary['style'], days: ItineraryItem[]): SavedItinerary => ({
  id: 't1', userId: 'u1', createdAt: '2026-12-20T10:00:00Z', style, title: 'Test trip', summary: '', itinerary: days, culturalAdvice: [],
});
const catalog = buildCatalog(MOROCCO_CITIES);
const stall = (id: string, cityId: string | undefined, rating = 4.5): Stall => ({
  id, name: `Stall ${id}`, owner: 'Owner', description: '', image: '', products: [], rating, ...(cityId ? { cityId } : {}),
});
const chauffeur = (city: string): CatalogItem => ({
  id: `chauffeur-${city}`, category: 'chauffeurs', title: `Driver in ${city}`, city, citySlug: city.toLowerCase(), image: '', description: '', tags: [],
});

// Marrakech 2 days, Merzouga (desert, far away) 1 day, Fès 2 days.
const desertLoop = trip('culinary', [
  day(1, 'Marrakech medina'), day(2, 'Marrakech'), day(3, 'Merzouga', []), day(4, 'Fès'), day(5, 'Fes el-Bali'),
]);

beforeEach(() => {
  window.localStorage.clear();
  setRoadmapState([]);
  liveStalls = [];
});

describe('tripReview (MSJ-515)', () => {
  it('groups consecutive days in the same city into stops, in trip order', () => {
    const stops = tripStops(desertLoop, MOROCCO_CITIES);
    expect(stops.map((s) => [s.city.name, s.days, s.firstDay])).toEqual([['Marrakech', 2, 1], ['Merzouga', 1, 3], ['Fès', 2, 4]]);
  });

  it('rates the pace from days per city', () => {
    expect(tripPace(9, 3)).toBe('relaxed');
    expect(tripPace(5, 3)).toBe('packed');
    expect(tripPace(4, 2)).toBe('balanced');
    expect(tripPace(0, 0)).toBe('balanced');
  });

  it('flags straight-line transfers longer than the threshold, with the day of arrival', () => {
    const legs = longLegs(tripStops(desertLoop, MOROCCO_CITIES));
    expect(legs.length).toBeGreaterThan(0);
    expect(legs.every((l) => l.km >= LONG_LEG_KM)).toBe(true);
    expect(legs[0]).toMatchObject({ day: 3, from: 'Marrakech', to: 'Merzouga' });
  });

  it('lists empty days, cities without a saved stay and missing dates', () => {
    const r = reviewTrip({ trip: desertLoop, cities: MOROCCO_CITIES, catalog, stalls: [], draftItems: [] });
    expect(r.totalDays).toBe(5);
    expect(r.moves).toBe(2);
    expect(r.emptyDays).toEqual([3]);
    expect(r.missingStays).toEqual(['Marrakech', 'Merzouga', 'Fès']);
    expect(r.noDates).toBe(true);
  });

  it('a riad saved in a city clears that city from missing stays and is never suggested again', () => {
    const r = reviewTrip({
      trip: desertLoop, cities: MOROCCO_CITIES, catalog, stalls: [], draftStartDate: '2027-03-01',
      draftItems: [{ id: 'riad-01', type: 'riad', name: 'Riad', city: 'Marrakech' }],
    });
    expect(r.missingStays).not.toContain('Marrakech');
    expect(r.noDates).toBe(false);
    expect(r.addOns.some((a) => a.kind === 'catalog' && a.item.id === 'riad-01')).toBe(false);
  });

  it('suggests only items in the trip cities, ranked by the trip style, short and varied', () => {
    const r = reviewTrip({ trip: desertLoop, cities: MOROCCO_CITIES, catalog, stalls: [], draftItems: [] });
    const items = r.addOns.flatMap((a) => (a.kind === 'catalog' ? [a.item] : []));
    expect(items.length).toBeGreaterThan(0);
    expect(r.addOns.length).toBeLessThanOrEqual(MAX_ADDONS);
    expect(items.every((i) => ['Marrakech', 'Merzouga', 'Fès'].includes(i.city!))).toBe(true);
    const perCat = items.reduce<Record<string, number>>((m, i) => ({ ...m, [i.category]: (m[i.category] ?? 0) + 1 }), {});
    expect(Math.max(...Object.values(perCat))).toBeLessThanOrEqual(PER_CATEGORY);
    // Culinary trip: a food experience is suggested for its style; with no stay saved, a riad is suggested for that.
    expect(r.addOns.some((a) => a.kind === 'catalog' && a.item.category === 'food' && a.reason === 'style')).toBe(true);
    expect(r.addOns.some((a) => a.kind === 'catalog' && a.item.category === 'riads' && a.reason === 'noStay')).toBe(true);
  });

  it('suggests Bazaar stalls of the trip cities only, and a plain Bazaar link when there is none', () => {
    const withStalls = reviewTrip({
      trip: desertLoop, cities: MOROCCO_CITIES, catalog, draftItems: [],
      stalls: [stall('s1', 'fes-02'), stall('s2', 'tan-08'), stall('s3', undefined)],
    });
    const stalls = withStalls.addOns.filter((a) => a.kind === 'stall');
    expect(stalls.map((a) => a.kind === 'stall' && a.stall.id)).toEqual(['s1']);
    expect(stalls[0]).toMatchObject({ city: 'Fès', reason: 'bazaar' });
    expect(withStalls.showBazaarLink).toBe(false);

    const none = reviewTrip({ trip: desertLoop, cities: MOROCCO_CITIES, catalog, draftItems: [], stalls: [stall('s2', 'tan-08')] });
    expect(none.addOns.some((a) => a.kind === 'stall')).toBe(false);
    expect(none.showBazaarLink).toBe(true);
  });

  it('suggests a car with driver only where a long transfer starts', () => {
    const r = reviewTrip({
      trip: desertLoop, cities: MOROCCO_CITIES, catalog: [...catalog, chauffeur('Marrakech'), chauffeur('Essaouira')], stalls: [], draftItems: [],
    });
    const drivers = r.addOns.filter((a) => a.kind === 'catalog' && a.item.category === 'chauffeurs');
    expect(drivers.map((a) => a.kind === 'catalog' && a.item.id)).toEqual(['chauffeur-Marrakech']);
    expect(drivers[0]).toMatchObject({ reason: 'longLeg' });

    const short = reviewTrip({
      trip: trip('culture', [day(1, 'Fès'), day(2, 'Fès')]), cities: MOROCCO_CITIES, catalog: [...catalog, chauffeur('Fès')], stalls: [], draftItems: [],
    });
    expect(short.addOns.some((a) => a.kind === 'catalog' && a.item.category === 'chauffeurs')).toBe(false);
  });

  it('has nothing to review when no stage is one of our cities', () => {
    const r = reviewTrip({ trip: trip('culture', [day(1, 'Atlantis')]), cities: MOROCCO_CITIES, catalog, stalls: [], draftItems: [] });
    expect(r.cities).toEqual([]);
    expect(r.addOns).toEqual([]);
    expect(r.showBazaarLink).toBe(false);
  });
});

describe('TripReview component (MSJ-515)', () => {
  it('shows the figures, the route, the checks and add-ons without any price', async () => {
    liveStalls = [stall('s1', 'fes-02')];
    const { container } = render(<TripReview trip={desertLoop} cities={MOROCCO_CITIES} />);
    const box = screen.getByTestId('trip-review');
    expect(within(box).getByText('Trip review')).toBeTruthy();
    expect(within(box).getByLabelText('Marrakech: 2 days')).toBeTruthy();
    expect(screen.getByTestId('trip-pace').textContent).toMatch(/Packed pace/);
    const checks = screen.getByTestId('trip-checks').textContent!;
    expect(checks).toMatch(/Day 3: Marrakech to Merzouga is about \d+ km in a straight line/);
    expect(checks).toMatch(/Day 3 has nothing planned yet/);
    expect(checks).toMatch(/no dates yet/);
    const addons = screen.getByTestId('trip-addons');
    expect(addons.querySelector('[data-addon="bazaar"]')?.textContent).toMatch(/Local artisan in Fès/);
    expect(addons.textContent).not.toMatch(/\$\d/);
    expect(await axeViolations(container)).toEqual([]);
  });

  it('Save to trip adds the add-on to the trip draft, Request opens the request drawer for it', () => {
    render(<TripReview trip={desertLoop} cities={MOROCCO_CITIES} />);
    const food = screen.getByTestId('trip-addons').querySelector('[data-addon="food"]') as HTMLElement;
    fireEvent.click(within(food).getByRole('button', { name: /save/i }));
    expect(readTripDraft().items.some((i) => i.type === 'experience')).toBe(true);
    // The saved add-on stays listed, now marked as saved, instead of disappearing.
    expect(within(food).getAllByRole('button')[0].getAttribute('aria-pressed')).toBe('true');

    const seen: BookingRequestSource[] = [];
    const listen = (e: Event) => seen.push((e as CustomEvent<BookingRequestSource>).detail);
    window.addEventListener(OPEN_BOOKING_REQUEST_EVENT, listen);
    fireEvent.click(within(food).getAllByRole('button')[1]);
    window.removeEventListener(OPEN_BOOKING_REQUEST_EVENT, listen);
    expect(seen[0]).toMatchObject({ kind: 'experience' });
  });

  it('offers the Bazaar link when no stall is in the trip cities, and it closes the modal before navigating', () => {
    const onNavigate = vi.fn();
    render(<TripReview trip={desertLoop} cities={MOROCCO_CITIES} onNavigate={onNavigate} />);
    fireEvent.click(screen.getByRole('button', { name: 'Open the Bazaar' }));
    expect(onNavigate).toHaveBeenCalled();
    expect(window.location.pathname).toBe('/bazaar');
  });

  it('says there is nothing to fix on a consistent trip with dates and stays', () => {
    writeTripDraft({ cities: [], startDate: '2027-03-01', items: [{ id: 'riad-02', type: 'riad', name: 'Riad', city: 'Fès' }] });
    render(<TripReview trip={trip('culture', [day(1, 'Fès'), day(2, 'Fès'), day(3, 'Fès')])} cities={MOROCCO_CITIES} />);
    expect(screen.getByText(/Nothing to fix/)).toBeTruthy();
    expect(screen.getByTestId('trip-pace').textContent).toMatch(/Relaxed pace/);
  });

  it('is shown in the saved-trip view and hidden for a trip outside our cities', () => {
    const { unmount } = render(<SavedTripModal trip={desertLoop} cities={MOROCCO_CITIES} onClose={() => {}} onDeleted={() => {}} />);
    expect(screen.getByTestId('trip-review')).toBeTruthy();
    unmount();
    render(<SavedTripModal trip={trip('culture', [day(1, 'Atlantis')])} cities={MOROCCO_CITIES} onClose={() => {}} onDeleted={() => {}} />);
    expect(screen.queryByTestId('trip-review')).toBeNull();
  });
});
