// MSJ-511 (cancellation terms), MSJ-512 (practical facts) and MSJ-514 (review texts), from the Viator benchmark.
// Failure library: nothing is shown that the partner did not enter, and no default cancellation policy is invented.
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import {
  cancellationText, durationText, hasPracticalFacts, isFreeCancellation, minutesFromHours, offerFactsColumns, toOfferFacts, NO_FACTS,
} from '../services/offerTerms';
import { latestReviews, toChauffeurItems, type ChauffeurCardInfo } from '../services/chauffeurs';
import { requestCancellation, requestItems } from '../services/bookingRequest';
import { CHAUFFEUR_DICTS } from '../services/i18nChauffeur';
import { ChauffeurCardFacts } from '../components/molecules/ChauffeurCardFacts';

describe('offer facts from a listings row', () => {
  it('keeps only valid values and hides everything else', () => {
    expect(toOfferFacts({})).toEqual(NO_FACTS);
    expect(toOfferFacts({ cancellation_policy: 'free_forever', group_type: 'vip', duration_minutes: 5, included: '   ' })).toEqual(NO_FACTS);
    expect(toOfferFacts({
      cancellation_policy: 'free_24h', duration_minutes: 480, included: ' Fuel, driver ', not_included: 'Lunch', group_type: 'private', accessibility: 'No steps',
    })).toEqual({ cancellation: 'free_24h', durationMinutes: 480, included: 'Fuel, driver', notIncluded: 'Lunch', groupType: 'private', accessibility: 'No steps' });
  });

  it('writes empty text as null, so clearing a field clears the column', () => {
    expect(offerFactsColumns({ ...NO_FACTS, included: '  ' })).toMatchObject({ included: null, cancellation_policy: null, duration_minutes: null });
    expect(hasPracticalFacts(NO_FACTS)).toBe(false);
    expect(hasPracticalFacts({ ...NO_FACTS, groupType: 'shared' })).toBe(true);
  });

  it('turns typed hours into minutes within the database range', () => {
    expect(minutesFromHours('')).toBeNull();
    expect(minutesFromHours('2,5')).toBe(150);
    expect(minutesFromHours('0.1')).toBeNull();
    expect(minutesFromHours('400')).toBeNull();
  });

  it('formats durations in each language', () => {
    expect(durationText(150)).toBe('2 h 30 min');
    expect(durationText(480)).toBe('8 h');
    expect(durationText(2 * 1440)).toBe('2 d');
    expect(durationText(1440 + 60, 'fr')).toBe('1 j 1 h');
    expect(durationText(45, 'ar')).toBe('45 دقيقة');
  });
});

describe('cancellation terms', () => {
  it('never picks a policy for the partner', () => {
    expect(cancellationText(null)).toBe('Cancellation terms confirmed by the partner');
    expect(cancellationText(undefined, 'fr')).toBe('Conditions d’annulation confirmées par le partenaire');
    expect(cancellationText('free_24h')).toBe('Free cancellation up to 24 hours before');
    expect(cancellationText('non_refundable', 'es')).toBe('Sin reembolso una vez confirmada la reserva');
    expect(isFreeCancellation('free_72h')).toBe(true);
    expect(isFreeCancellation('non_refundable')).toBe(false);
    expect(isFreeCancellation(null)).toBe(false);
  });

  it('keeps the terms the traveller saw on the request, and nothing for guide places', () => {
    const [chauffeur] = requestItems({ kind: 'chauffeur', id: 'chauffeur-L1', name: 'Day with driver', cancellation: 'free_48h' });
    expect(chauffeur.cancellation).toBe('free_48h');
    expect(requestCancellation([chauffeur])).toEqual({ known: true, policy: 'free_48h' });
    const [unset] = requestItems({ kind: 'chauffeur', id: 'chauffeur-L2', name: 'Other', cancellation: null });
    expect(requestCancellation([unset])).toEqual({ known: true, policy: null });
    const [guide] = requestItems({ kind: 'experience', id: 'x', name: 'Souk walk' });
    expect('cancellation' in guide).toBe(false);
    expect(requestCancellation([guide])).toEqual({ known: false, policy: null });
  });
});

describe('review texts (MSJ-514)', () => {
  it('keeps the newest valid published reviews, at most three', () => {
    const rows = [
      { rating: 5, comment: 'Great', reviewer_name: 'Sara', trip_month: '2026-10-01', published_at: '2026-11-01T10:00:00Z' },
      { rating: 4, comment: null, reviewer_name: 'Tom', trip_month: '2026-11-01', published_at: '2026-12-01T10:00:00Z' },
      { rating: 9, comment: 'Bad row', reviewer_name: 'X', trip_month: '2026-11-01', published_at: '2026-12-02T10:00:00Z' },
      { rating: 3, comment: 'Ok', reviewer_name: '', trip_month: '2026-11-01', published_at: '2026-12-03T10:00:00Z' },
      { rating: 5, comment: 'Old', reviewer_name: 'Lina', trip_month: '2026-01-01', published_at: '2026-02-01T10:00:00Z' },
      { rating: 2, comment: 'Late', reviewer_name: 'Omar', trip_month: '2026-09-01', published_at: '2026-10-01T10:00:00Z' },
    ];
    expect(latestReviews(rows).map((r) => r.reviewerName)).toEqual(['Tom', 'Sara', 'Omar']);
    expect(latestReviews([])).toEqual([]);
  });

  it('maps the facts and review texts onto the catalogue card', () => {
    const [item] = toChauffeurItems([{
      id: 'L1', name: 'Day with driver', capacity: 4, price_mad: null, cancellation_policy: 'free_24h', group_type: 'private',
      partner: { id: 'P1', name: 'Youssef', kind: 'chauffeur', city_id: null, chauffeur_profiles: null, external_ratings: [],
        partner_reviews: [{ rating: 5, comment: 'Kind and on time', reviewer_name: 'Sara', trip_month: '2026-10-01', published_at: '2026-11-01T10:00:00Z' }] },
    }], []);
    expect(item.chauffeur.facts).toMatchObject({ cancellation: 'free_24h', groupType: 'private', durationMinutes: null });
    expect(item.chauffeur.latestReviews).toHaveLength(1);
    expect(item.chauffeur.reviews).toEqual({ average: 5, count: 1 });
  });
});

describe('chauffeur card with terms, facts and reviews', () => {
  const info: ChauffeurCardInfo = {
    partnerId: 'P1', partnerName: 'Youssef', listingId: 'L1', seats: 6, priceMad: null, languages: [], vehicle: null,
    airConditioning: true, licenceChecked: false, insuranceChecked: false, reviews: null, external: [],
  };

  it('shows only the facts the driver entered', () => {
    render(<ChauffeurCardFacts info={{ ...info, facts: { ...NO_FACTS, durationMinutes: 480, groupType: 'private', included: 'Fuel' } }} />);
    expect(screen.getByText('Duration: 8 h · Private: only your group')).toBeTruthy();
    expect(screen.getByText('Included: Fuel')).toBeTruthy();
    expect(screen.queryByText(/Not included/)).toBeNull();
    expect(screen.queryByText(/Access:/)).toBeNull();
    expect(screen.getByText('Cancellation terms confirmed by the partner')).toBeTruthy();
  });

  it('shows free cancellation and the published review texts', () => {
    render(<ChauffeurCardFacts info={{
      ...info, reviews: { average: 5, count: 1 }, facts: { ...NO_FACTS, cancellation: 'free_24h' },
      latestReviews: [{ rating: 5, comment: 'Kind and on time', reviewerName: 'Sara', tripMonth: '2026-10-01' }],
    }} />);
    expect(screen.getByText('Free cancellation up to 24 hours before')).toBeTruthy();
    expect(screen.getByText('Read the reviews (1)')).toBeTruthy();
    expect(screen.getByText('Kind and on time')).toBeTruthy();
    expect(screen.getByText(/5\/5 · Sara, trip in October 2026/)).toBeTruthy();
  });

  it('adds no review list when there is none', () => {
    const { container } = render(<ChauffeurCardFacts info={info} />);
    expect(container.querySelector('[data-chauffeur-review-list]')).toBeNull();
    expect(container.querySelector('[data-offer-facts]')).toBeNull();
  });
});

describe('strings', () => {
  it('has every new key in the four languages', () => {
    const keys = Object.keys(CHAUFFEUR_DICTS.en).filter((k) => /^(card\.(duration|group|included|notIncluded|access|readReviews|reviewLine)|con\.(cancel|durationHours|group|included|notIncluded|access))/.test(k));
    expect(keys.length).toBeGreaterThan(15);
    for (const l of ['fr', 'es', 'ar'] as const) for (const k of keys) expect(CHAUFFEUR_DICTS[l][k as keyof typeof CHAUFFEUR_DICTS.en], `${l} ${k}`).toBeTruthy();
  });
});
