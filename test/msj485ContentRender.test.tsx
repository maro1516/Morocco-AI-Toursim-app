// MSJ-485: the destinations grid and an opened trek show French and Spanish text; English stays English.
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, cleanup, act } from '@testing-library/react';
import React from 'react';
import { setLang } from '../services/i18n';
import { Destinations } from '../components/Destinations';
import { ExperienceDetail } from '../components/molecules/ExperienceDetail';
import { SAHARA_TREKS } from '../constants';

vi.mock('../components/organisms/ExploreMap', () => ({ default: () => <div>map</div> }));

afterEach(() => { cleanup(); act(() => setLang('en')); });

const trek = SAHARA_TREKS[0];
const detail = {
  title: trek.title, subtitle: trek.duration, image: trek.image, description: trek.description,
  tags: trek.highlights, itinerary: trek.itinerary,
};

describe('MSJ-485 translated content on screen', () => {
  it('the French destinations grid shows the French description of Marrakech', async () => {
    act(() => setLang('fr'));
    render(<Destinations standalone roadmap={[]} onAddToRoadmap={() => {}} onRemoveFromRoadmap={() => {}} onAddToReservations={() => {}} />);
    expect(await screen.findByText(/La Ville rouge, célèbre pour ses souks/)).toBeTruthy();
    expect(screen.queryByText(/The Red City, famous for its vibrant souks/)).toBeNull();
  });

  it('an opened trek reads in Spanish: title, length, description, highlights and days', async () => {
    act(() => setLang('es'));
    render(<ExperienceDetail item={detail} onClose={() => {}} />);
    expect(await screen.findByText('Odisea en camello por Erg Chebbi')).toBeTruthy();
    expect(screen.getByText('3 días / 2 noches')).toBeTruthy();
    expect(screen.getByText('Paseo en camello al atardecer')).toBeTruthy();
    expect(screen.getByText('Llegada a Merzouga')).toBeTruthy();
  });

  it('English visitors keep the English text', () => {
    render(<ExperienceDetail item={detail} onClose={() => {}} />);
    expect(screen.getByText('Erg Chebbi Camel Odyssey')).toBeTruthy();
    expect(screen.getByText('Arrival in Merzouga')).toBeTruthy();
  });
});
