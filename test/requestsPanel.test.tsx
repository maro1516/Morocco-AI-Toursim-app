import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { ReservationBasket, requestType } from '../components/ReservationBasket';
import type { ReservationItem } from '../types';

const auth = vi.hoisted(() => ({ user: null as null | { id: string; name: string } }));
const saveBooking = vi.hoisted(() => vi.fn());
vi.mock('../hooks/useAuth', () => ({ useAuth: () => ({ currentUser: auth.user }) }));
vi.mock('../services/dataService', () => ({ dataService: { saveBooking } }));
vi.mock('../services/telemetry', () => ({ reportError: vi.fn(), track: vi.fn() }));

const items: ReservationItem[] = [
  { id: 'r1', cityId: 'marrakech', placeId: 'p1', name: 'Hot Air Balloon Flight', price: 220, category: 'Activity', date: '2026-12-20' },
  { id: 'r2', cityId: 'marrakech', placeId: 'p2', name: 'Riad Yasmine', price: 140, category: 'Hotel', date: '2026-12-20' },
];

const open = (over: Partial<React.ComponentProps<typeof ReservationBasket>> = {}) => {
  const props = { isOpen: true, onClose: vi.fn(), reservations: items, onRemove: vi.fn(), onClear: vi.fn(), onSignIn: vi.fn(), onBrowse: vi.fn(), ...over };
  render(<ReservationBasket {...props} />);
  return props;
};

// Failure library (MSJ-308): wording that made a request look like a purchase.
const PURCHASE_WORDS = /checkout|pay now|total amount|total due|basket|cart/i;

describe('Requests panel (MSJ-308): requests, not a cart', () => {
  beforeEach(() => { auth.user = null; saveBooking.mockReset(); });

  it('uses request wording: no checkout, no total, no seed price', () => {
    open();
    const dialog = screen.getByRole('dialog', { name: 'Your requests' });
    expect(dialog.textContent).not.toMatch(PURCHASE_WORDS);
    expect(dialog.textContent).not.toMatch(/\$\s?\d/);
    expect(screen.getAllByText('Price on request')).toHaveLength(2);
    expect(screen.getByText(/Each partner confirms availability and the price/)).toBeInTheDocument();
  });

  it('empty state invites an action', () => {
    const props = open({ reservations: [] });
    expect(screen.getByText('No requests yet')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Browse destinations' }));
    expect(props.onBrowse).toHaveBeenCalled();
  });

  it('a visitor is asked to sign in, and the list is kept', () => {
    const props = open();
    fireEvent.click(screen.getByRole('button', { name: 'Sign in to send' }));
    expect(props.onSignIn).toHaveBeenCalled();
    expect(props.onClear).not.toHaveBeenCalled();
  });

  it('signed in: needs the 18+ confirmation, sends each line as a request without a seed price, then says what happens next', async () => {
    auth.user = { id: 'u1', name: 'Amina' };
    saveBooking.mockResolvedValue({});
    const props = open();
    fireEvent.click(screen.getByRole('button', { name: 'Send requests (2)' }));
    expect(screen.getByRole('alert')).toHaveTextContent('18 or older');
    expect(saveBooking).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Send requests (2)' }));
    await waitFor(() => expect(screen.getByText('Requests sent')).toBeInTheDocument());
    expect(saveBooking).toHaveBeenCalledTimes(2);
    expect(saveBooking.mock.calls.map((c) => c[0].amount)).toEqual([0, 0]);
    expect(saveBooking.mock.calls[1][0]).toMatchObject({ type: 'hotel', itemName: 'Riad Yasmine', adultConfirmed: true });
    expect(screen.getByText(/replies to you by email/)).toBeInTheDocument();
    expect(props.onClear).toHaveBeenCalled();
  });

  it('a failed send keeps the unsent lines and says so', async () => {
    auth.user = { id: 'u1', name: 'Amina' };
    saveBooking.mockResolvedValueOnce({}).mockRejectedValueOnce(new Error('network'));
    const props = open();
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Send requests (2)' }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('1 requests could not be sent'));
    expect(props.onRemove).toHaveBeenCalledWith('r1');
    expect(props.onClear).not.toHaveBeenCalled();
  });

  it('maps place categories to request types', () => {
    expect(requestType('Camp')).toBe('hotel');
    expect(requestType('Restaurant')).toBe('activity');
    expect(requestType('Shop')).toBe('bazaar');
  });
});
