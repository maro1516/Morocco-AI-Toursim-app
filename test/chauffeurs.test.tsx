// Car rental with a chauffeur: catalogue mapping, honest numbers (price, reviews, external ratings), console rules
// and the four languages. The database rules themselves are tested in supabase/tests/chauffeur_rentals_test.sql.
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import {
  answerProblem, isShowableExternal, parseLanguages, platformLabel, reviewSummary, toChauffeurItems, vehicleText,
  CHAUFFEUR_FALLBACK_IMAGE, type ChauffeurCardInfo,
} from '../services/chauffeurs';
import { CHAUFFEUR_DICTS } from '../services/i18nChauffeur';
import { CATALOG_CATEGORIES, parseCatalogQuery } from '../services/catalog';
import { FLOW_DICTS } from '../services/i18nFlow';
import { requestButtonLabel, REQUEST_COPY } from '../services/bookingRequest';
import { ChauffeurCardFacts } from '../components/molecules/ChauffeurCardFacts';
import { USER_ROLES } from '../types';

const cities = [{ id: 'marrakech', name: 'Marrakech' }];
const row = (over: Record<string, unknown> = {}, partner: Record<string, unknown> = {}) => ({
  id: 'L1', name: 'Marrakech day with driver', capacity: 6, price_mad: null,
  partner: {
    id: 'P1', name: 'Youssef Transport', kind: 'chauffeur', city_id: 'marrakech',
    chauffeur_profiles: { partner_id: 'P1', bio: null, languages: ['Arabic', 'French'], vehicle_make: 'Dacia', vehicle_model: 'Lodgy', vehicle_year: 2022, air_conditioning: true, licence_checked_at: '2026-12-01T10:00:00Z', insurance_checked_at: null },
    external_ratings: [], partner_reviews: [],
    ...partner,
  },
  ...over,
});

describe('chauffeur catalogue items', () => {
  it('maps a published offer to a "chauffeurs" card the request flow can link', () => {
    const [item] = toChauffeurItems([row()], cities, 'Private car');
    expect(item.id).toBe('chauffeur-L1');
    expect(item.category).toBe('chauffeurs');
    expect(item.city).toBe('Marrakech');
    expect(item.citySlug).toBe('marrakech');
    expect(item.description).toBe('Private car');
    expect(item.image).toBe(CHAUFFEUR_FALLBACK_IMAGE);
    expect(item.chauffeur.vehicle).toBe('Dacia Lodgy (2022)');
    expect(item.chauffeur.licenceChecked).toBe(true);
    expect(item.chauffeur.insuranceChecked).toBe(false);
  });

  it('never invents a price, a review score or an external rating', () => {
    const [item] = toChauffeurItems([row()], cities);
    expect(item.chauffeur.priceMad).toBeNull();
    expect(item.chauffeur.reviews).toBeNull();
    expect(item.chauffeur.external).toEqual([]);
    expect(item.price).toBeUndefined();
  });

  it('keeps only complete external ratings with an https source', () => {
    const ok = { id: 'x', partner_id: 'P1', platform: 'trustpilot', score: 4.6, scale: 5, review_count: 120, source_url: 'https://www.trustpilot.com/review/example.ma', checked_on: '2026-12-10' };
    const insecure = { ...ok, id: 'y', platform: 'google', source_url: 'http://example.com' };
    const [item] = toChauffeurItems([row({}, { external_ratings: [ok, insecure] })], cities);
    expect(item.chauffeur.external.map((r) => r.platform)).toEqual(['trustpilot']);
  });

  it('skips rows that are not chauffeurs', () => {
    expect(toChauffeurItems([row({}, { kind: 'riad' })], cities)).toEqual([]);
    expect(toChauffeurItems([{ id: 'L2', name: 'x', capacity: 2, partner: null }], cities)).toEqual([]);
  });

  it('is a catalogue category with a name in every language', () => {
    expect(CATALOG_CATEGORIES).toContain('chauffeurs');
    expect(parseCatalogQuery('?category=chauffeurs').category).toBe('chauffeurs');
    for (const d of Object.values(FLOW_DICTS)) expect(d['exp.cat.chauffeurs']).toBeTruthy();
  });
});

describe('numbers shown on a chauffeur', () => {
  it('averages only valid published ratings', () => {
    expect(reviewSummary([])).toBeNull();
    expect(reviewSummary([5, 4, 4])).toEqual({ average: 4.3, count: 3 });
    expect(reviewSummary([5, 0, 9])).toEqual({ average: 5, count: 1 });
  });

  it('labels platforms by name, and "other" by the admin text', () => {
    expect(platformLabel({ platform: 'trustpilot', platformName: null })).toBe('Trustpilot');
    expect(platformLabel({ platform: 'other', platformName: 'Booking.com' })).toBe('Booking.com');
    expect(platformLabel({ platform: 'other', platformName: null }, 'Autre')).toBe('Autre');
  });

  it('refuses incomplete external ratings', () => {
    const base = { partnerId: 'P1', platform: 'trustpilot' as const, platformName: null, score: 4, scale: 5 as const, reviewCount: null, sourceUrl: 'https://x.test', checkedOn: '2026-12-01' };
    const now = new Date('2026-12-11T12:00:00Z');
    expect(isShowableExternal(base, now)).toBe(true);
    expect(isShowableExternal({ ...base, score: 6 }, now)).toBe(false);
    expect(isShowableExternal({ ...base, sourceUrl: 'http://x.test' }, now)).toBe(false);
    expect(isShowableExternal({ ...base, checkedOn: '' }, now)).toBe(false);
    expect(isShowableExternal({ ...base, platform: 'other' }, now)).toBe(false);
  });

  it('hides an external score once its copy is older than 90 days', () => {
    const base = { partnerId: 'P1', platform: 'trustpilot' as const, platformName: null, score: 4, scale: 5 as const, reviewCount: null, sourceUrl: 'https://x.test', checkedOn: '2026-09-01' };
    expect(isShowableExternal(base, new Date('2026-11-29T00:00:00Z'))).toBe(true);
    expect(isShowableExternal(base, new Date('2026-12-11T00:00:00Z'))).toBe(false);
    expect(isShowableExternal({ ...base, checkedOn: 'not a date' }, new Date('2026-09-02T00:00:00Z'))).toBe(false);
  });

  it('formats the vehicle only from what the driver entered', () => {
    expect(vehicleText({ vehicleMake: null, vehicleModel: null, vehicleYear: 2020 })).toBeNull();
    expect(vehicleText({ vehicleMake: 'Toyota', vehicleModel: null, vehicleYear: null })).toBe('Toyota');
  });
});

describe('chauffeur card', () => {
  const info: ChauffeurCardInfo = {
    partnerId: 'P1', partnerName: 'Youssef', listingId: 'L1', seats: 6, priceMad: null, languages: ['French'], vehicle: null,
    airConditioning: true, licenceChecked: false, insuranceChecked: false, reviews: null, external: [],
  };

  it('says "price on request" and "no reviews yet" when nothing was entered', () => {
    render(<ChauffeurCardFacts info={info} />);
    expect(screen.getByText('Price on request')).toBeTruthy();
    expect(screen.getByText('No traveller reviews yet')).toBeTruthy();
    expect(screen.queryByText(/External rating/)).toBeNull();
  });

  it('shows the driver price, verified reviews and a labelled external rating with its source', () => {
    render(<ChauffeurCardFacts info={{
      ...info, priceMad: 900, reviews: { average: 4.5, count: 2 },
      external: [{ partnerId: 'P1', platform: 'trustpilot', platformName: null, score: 4.6, scale: 5, reviewCount: 120, sourceUrl: 'https://www.trustpilot.com/review/example.ma', checkedOn: '2026-12-10' }],
    }} />);
    expect(screen.getByText('900 MAD per day, set by the driver')).toBeTruthy();
    expect(screen.getByText('4.5/5 from 2 verified travellers')).toBeTruthy();
    expect(screen.getByText('External rating, Trustpilot: 4.6/5')).toBeTruthy();
    const link = screen.getByRole('link', { name: /See it on Trustpilot/ });
    expect(link.getAttribute('href')).toBe('https://www.trustpilot.com/review/example.ma');
    expect(link.getAttribute('rel')).toContain('nofollow');
    expect(screen.getByText(/not a Morocco AI Tour review/)).toBeTruthy();
  });
});

describe('chauffeur console rules', () => {
  it('needs a message to decline or propose, and a date to propose', () => {
    expect(answerProblem('approve', {})).toBeNull();
    expect(answerProblem('decline', {})).toBe('note');
    expect(answerProblem('propose', { note: 'Busy that day' })).toBe('date');
    expect(answerProblem('propose', { note: 'Busy that day', proposedStart: '2027-01-02' })).toBeNull();
  });

  it('cleans the languages list', () => {
    expect(parseLanguages(' Arabic, french , French,,English ')).toEqual(['Arabic', 'french', 'English']);
  });

  it('has its own request button and role', () => {
    expect(requestButtonLabel('chauffeur', 'en')).toBe('Request this driver');
    for (const l of Object.keys(REQUEST_COPY) as (keyof typeof REQUEST_COPY)[]) expect(REQUEST_COPY[l].requestDriver).toBeTruthy();
    expect(USER_ROLES).toContain('chauffeur');
  });
});

describe('chauffeur strings', () => {
  const en = CHAUFFEUR_DICTS.en;
  const vars = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();
  it.each(['fr', 'es', 'ar'] as const)('%s has every key with the same placeholders', (l) => {
    const d = CHAUFFEUR_DICTS[l];
    expect(Object.keys(d).sort()).toEqual(Object.keys(en).sort());
    for (const k of Object.keys(en) as (keyof typeof en)[]) {
      expect(d[k].trim(), `${l} ${k}`).not.toBe('');
      expect(vars(d[k]), `${l} ${k}`).toEqual(vars(en[k]));
    }
  });
});
