import { describe, it, expect, beforeEach } from 'vitest';
import {
  REQUEST_COPY, emptyForm, readBookingRequests, requestButtonLabel, submitBookingRequest, validateRequest,
} from '../services/bookingRequest';

const good = () => ({ ...emptyForm(), startDate: '2027-03-10', endDate: '2027-03-14', guests: 2, fullName: 'Amina B', email: 'amina@example.com', phone: '+212 600 000 000' });

beforeEach(() => {
  const store: Record<string, string> = {};
  (globalThis as any).window = { localStorage: { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; } } };
});

describe('validateRequest', () => {
  it('accepts a complete request', () => {
    expect(validateRequest(good())).toEqual({});
  });
  it('requires dates, name, email and phone', () => {
    const e = validateRequest(emptyForm());
    expect(e.startDate).toBe('required');
    expect(e.fullName).toBe('required');
    expect(e.email).toBe('required');
    expect(e.phone).toBe('required');
  });
  it('rejects a bad email, a short phone and reversed dates', () => {
    const e = validateRequest({ ...good(), email: 'nope', phone: '123', endDate: '2027-03-01' });
    expect(e.email).toBe('email');
    expect(e.phone).toBe('phone');
    expect(e.endDate).toBe('dates');
  });
  it('limits guests to 1-20', () => {
    expect(validateRequest({ ...good(), guests: 0 }).guests).toBe('guests');
    expect(validateRequest({ ...good(), guests: 21 }).guests).toBe('guests');
  });
  it('allows an empty end date', () => {
    expect(validateRequest({ ...good(), endDate: '' })).toEqual({});
  });
});

describe('submitBookingRequest', () => {
  it('stores a pending request and returns it', () => {
    const rec = submitBookingRequest({ kind: 'riad', id: 'r1', name: 'Riad Noor', city: 'Fes' }, good(), 'fr');
    expect(rec.status).toBe('pending');
    expect(rec.id.startsWith('REQ-')).toBe(true);
    expect(rec.items).toEqual([{ id: 'r1', name: 'Riad Noor', type: 'riad', city: 'Fes' }]);
    expect(readBookingRequests()).toHaveLength(1);
  });
  it('refuses an invalid request and stores nothing', () => {
    expect(() => submitBookingRequest({ kind: 'experience', id: 'e1', name: 'Trek' }, emptyForm(), 'en')).toThrow();
    expect(readBookingRequests()).toHaveLength(0);
  });
  it('never stores card or password fields', () => {
    const rec = submitBookingRequest({ kind: 'experience', id: 'e1', name: 'Trek' }, good(), 'en');
    expect(Object.keys(rec.form).sort()).toEqual(['email', 'endDate', 'fullName', 'guests', 'notes', 'phone', 'startDate']);
  });
});

describe('copy', () => {
  it('has every key in EN, FR and AR', () => {
    const keys = Object.keys(REQUEST_COPY.en).sort();
    expect(Object.keys(REQUEST_COPY.fr).sort()).toEqual(keys);
    expect(Object.keys(REQUEST_COPY.ar).sort()).toEqual(keys);
    for (const l of ['fr', 'ar'] as const) {
      expect(Object.keys(REQUEST_COPY[l].errors).sort()).toEqual(Object.keys(REQUEST_COPY.en.errors).sort());
      expect(REQUEST_COPY[l].reassurance.length).toBeGreaterThan(10);
    }
  });
  it('picks the button label by kind', () => {
    expect(requestButtonLabel('experience', 'en')).toBe('Request Spot');
    expect(requestButtonLabel('riad', 'en')).toBe('Check Availability');
    expect(requestButtonLabel('trip', 'en')).toBe('Request Full Trip');
  });
});
