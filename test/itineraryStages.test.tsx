import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import React from 'react';
import type { City, ItineraryItem, Place, SavedItinerary } from '../types';
import { MOROCCO_CITIES } from '../data/morocco';
import { ItineraryDays } from '../components/molecules/ItineraryDays';
import { cityForStage, stagePlaces, STAGE_LIMIT } from '../components/molecules/StagePlaces';
import { SavedTripModal } from '../components/SavedTripModal';
import { OPEN_BOOKING_REQUEST_EVENT, type BookingRequestSource } from '../services/bookingRequest';
import { readTripDraft } from '../services/tripDraft';
import { setRoadmapState } from '../hooks/useRoadmap';
import { axeViolations } from './axeHelper';

vi.mock('../services/dataService', () => ({ dataService: { deleteItinerary: vi.fn() } }));

const day = (n: number, location: string): ItineraryItem => ({ day: n, location, activities: ['Walk'], tips: '' });
const byName = (name: string) => MOROCCO_CITIES.find((c) => c.name === name)!;

// MSJ-384 (Z8): enriched circuit. Every stage whose city is ours links to the city page and offers its stays and restaurants.
describe('Itinerary stages (MSJ-384)', () => {
  beforeEach(() => {
    localStorage.clear();
    setRoadmapState([]);
    window.history.replaceState(null, '', '/dashboard');
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  });

  it('MSJ-384: the stage city is clickable and opens the city page', () => {
    const onPop = vi.fn();
    window.addEventListener('popstate', onPop);
    render(<ItineraryDays days={[day(1, 'Rabat')]} cities={MOROCCO_CITIES} />);
    const link = screen.getByRole('link', { name: /Rabat/ });
    expect(link.getAttribute('href')).toBe('/destinations/rabat');
    fireEvent.click(link);
    expect(window.location.pathname).toBe('/destinations/rabat');
    expect(onPop).toHaveBeenCalled();
    window.removeEventListener('popstate', onPop);
  });

  it('MSJ-384: a city with places shows its stays and restaurants with save and request controls', () => {
    const requests: BookingRequestSource[] = [];
    const listen = (e: Event) => requests.push((e as CustomEvent<BookingRequestSource>).detail);
    window.addEventListener(OPEN_BOOKING_REQUEST_EVENT, listen);
    const { container } = render(<ItineraryDays days={[day(1, 'Rabat')]} cities={MOROCCO_CITIES} />);
    const rabat = byName('Rabat');
    const hotel = rabat.places!.find((p) => p.category === 'Hotel')!;
    const restaurant = rabat.places!.find((p) => p.category === 'Restaurant')!;

    const stay = container.querySelector('[data-stage-section="stay"]') as HTMLElement;
    const eat = container.querySelector('[data-stage-section="eat"]') as HTMLElement;
    expect(within(stay).getByRole('heading', { name: /Where to stay/ })).toBeTruthy();
    expect(within(stay).getByText(hotel.name)).toBeTruthy();
    expect(within(eat).getByRole('heading', { name: /Where to eat/ })).toBeTruthy();
    expect(within(eat).getByText(restaurant.name)).toBeTruthy();

    // Save to trip (the trip draft basket), same control as the Experiences catalogue.
    const save = within(stay).getByRole('button', { name: /Save to trip/ });
    expect(save.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(save);
    expect(readTripDraft().items).toEqual([{ id: hotel.id, type: 'riad', name: hotel.name, city: 'Rabat' }]);
    expect(within(stay).getByRole('button', { name: /Saved to trip/ }).getAttribute('aria-pressed')).toBe('true');

    // Request opens the existing booking-request drawer (a request, never a payment).
    fireEvent.click(within(stay).getByRole('button', { name: /Check availability/i }));
    fireEvent.click(within(eat).getByRole('button', { name: /Request/i }));
    expect(requests).toEqual([
      { kind: 'riad', id: hotel.id, name: hotel.name, city: 'Rabat' },
      { kind: 'experience', id: restaurant.id, name: restaurant.name, city: 'Rabat' },
    ]);
    window.removeEventListener(OPEN_BOOKING_REQUEST_EVENT, listen);

    // Seed prices are never shown (services/pricing.ts), and nothing reads Pay or Checkout.
    expect(container.textContent).not.toMatch(/\$|MAD|€|Pay\b|Checkout/);
  });

  it('MSJ-384: a city without places shows no section; a kind without places shows nothing', () => {
    const { container } = render(
      <ItineraryDays days={[day(1, 'Tétouan'), day(2, 'Marrakech'), day(3, 'Somewhere else')]} cities={MOROCCO_CITIES} />,
    );
    const items = container.querySelectorAll('ol > li');
    // Tétouan: a link to its page, but no stay/eat section (no empty promise).
    expect(within(items[0] as HTMLElement).getByRole('link', { name: /Tétouan/ })).toBeTruthy();
    expect(items[0].querySelector('[data-stage-section]')).toBeNull();
    // Marrakech has a restaurant but no stay in our data: only "Where to eat".
    expect(items[1].querySelector('[data-stage-section="eat"]')).not.toBeNull();
    expect(items[1].querySelector('[data-stage-section="stay"]')).toBeNull();
    // A location that is not one of our cities stays plain text.
    expect(within(items[2] as HTMLElement).queryByRole('link')).toBeNull();
    expect(items[2].textContent).toContain('Somewhere else');
  });

  it('MSJ-384: no stage with places is plain text, across every city in our data', () => {
    const withPlaces = MOROCCO_CITIES.filter((c) => (c.places ?? []).some((p) => ['Hotel', 'Camp', 'Restaurant'].includes(p.category)));
    render(<ItineraryDays days={withPlaces.map((c, i) => day(i + 1, c.name))} cities={MOROCCO_CITIES} />);
    for (const c of withPlaces) expect(screen.getByRole('link', { name: new RegExp(c.name) })).toBeTruthy();
  });

  it('MSJ-384: helpers match accents and districts, and cap each kind at 3', () => {
    expect(cityForStage('Fes', MOROCCO_CITIES)?.name).toBe('Fès');
    expect(cityForStage('Marrakech medina', MOROCCO_CITIES)?.name).toBe('Marrakech');
    expect(cityForStage('', MOROCCO_CITIES)).toBeUndefined();
    const place = (id: string, category: Place['category']): Place => ({ id, name: id, description: '', price: 0, category });
    const many = {
      ...byName('Rabat'),
      places: [0, 1, 2, 3, 4].flatMap((i) => [place(`h${i}`, 'Hotel'), place(`r${i}`, 'Restaurant')]),
    } as City;
    const { stays, restaurants } = stagePlaces(many);
    expect(stays).toHaveLength(STAGE_LIMIT);
    expect(restaurants).toHaveLength(STAGE_LIMIT);
    expect(stagePlaces(undefined)).toEqual({ stays: [], restaurants: [] });
  });

  it('MSJ-384: the saved-trip modal closes before opening the city page', () => {
    const onClose = vi.fn();
    const trip: SavedItinerary = {
      id: 't1', userId: 'u1', createdAt: '2026-12-01T10:00:00Z', style: 'culture', title: 'Coast', summary: '',
      itinerary: [day(1, 'Casablanca')], culturalAdvice: [],
    };
    render(<SavedTripModal trip={trip} cities={MOROCCO_CITIES} onClose={onClose} onDeleted={() => {}} />);
    fireEvent.click(screen.getByRole('link', { name: /Casablanca/ }));
    expect(onClose).toHaveBeenCalled();
    expect(window.location.pathname).toBe('/destinations/casablanca');
  });

  it('MSJ-384: the enriched stages are axe clean and every control is a 44px target', async () => {
    const { container } = render(<ItineraryDays days={[day(1, 'Rabat'), day(2, 'Tangier')]} cities={MOROCCO_CITIES} />);
    expect(await axeViolations(container)).toEqual([]);
    container.querySelectorAll('[data-stage-places] button, [data-stage-city]').forEach((el) => {
      expect(el.className).toMatch(/min-h-\[44px\]/);
    });
  });
});
