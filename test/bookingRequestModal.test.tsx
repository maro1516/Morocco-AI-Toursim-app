import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { BookingModal } from '../components/BookingModal';

const saveBooking = vi.hoisted(() => vi.fn());
vi.mock('../hooks/useAuth', () => ({ useAuth: () => ({ currentUser: { id: 'u1', name: 'Amina' } }) }));
vi.mock('../services/dataService', () => ({ dataService: { saveBooking, getTravelPolicy: () => Promise.resolve(null) } }));
vi.mock('../services/telemetry', () => ({ track: vi.fn(), reportError: vi.fn() }));

// Seed product: price not verified by a partner.
const item = { id: 'p1', name: 'Argan oil', price: 120, stall: 'Coopérative Tafraout' };

describe('booking request modal (MSJ-328): a request, not a checkout', () => {
  beforeEach(() => saveBooking.mockReset().mockResolvedValue({}));

  it('uses brand colours, request wording, no "$", no total, no promised reply time', async () => {
    const { container } = render(<BookingModal item={item} onClose={() => {}} />);
    expect(container.innerHTML).not.toMatch(/bg-red-600|text-red-600|shadow-red/);
    expect(container.textContent).not.toMatch(/within 2 hours/i);
    fireEvent.click(screen.getByRole('button', { name: 'Next Step' }));
    await screen.findByText('Your details');
    fireEvent.click(screen.getByRole('button', { name: 'Next Step' }));
    await screen.findByText('Price');
    const text = container.textContent ?? '';
    expect(text).not.toMatch(/\$\s?\d|Total Amount|checkout|pay now/i);
    expect(screen.getByText('Price')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Step 3 of 4' })).toBeInTheDocument();
  });

  it('stores amount 0 for an unverified price (MSJ-297 rule)', async () => {
    render(<BookingModal item={item} onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Next Step' }));
    await screen.findByText('Your details');
    fireEvent.click(screen.getByRole('button', { name: 'Next Step' }));
    fireEvent.click(await screen.findByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Send request' }));
    await waitFor(() => expect(saveBooking).toHaveBeenCalled());
    expect(saveBooking.mock.calls[0][0]).toMatchObject({ amount: 0, adultConfirmed: true });
  });
});
