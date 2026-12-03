import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const saveBooking = vi.fn().mockResolvedValue({});
vi.mock('../services/dataService', () => ({
  dataService: { saveBooking: (b: unknown) => saveBooking(b), getTravelPolicy: () => Promise.resolve(null) },
}));
vi.mock('../hooks/useAuth', () => ({
  useAuth: () => ({ currentUser: { id: 'u1', name: 'Test Traveller', email: 't@x.ma', role: 'user' } }),
}));

import { BookingModal } from '../components/BookingModal';

describe('BookingModal 18+ confirmation (MSJ-161)', () => {
  it('cannot send until the 18+ box is ticked, then sends adultConfirmed: true', async () => {
    render(<BookingModal item={{ id: 'p1', name: 'Camel trek', price: 50, duration: '2h' } as never} onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Next Step' }));
    fireEvent.click(screen.getByRole('button', { name: 'Next Step' }));
    const send = screen.getByRole('button', { name: 'Send request' });
    expect((send as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(await screen.findByRole('checkbox', { name: /18 or older/ }, { timeout: 3000 }));
    expect((send as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(send);
    await waitFor(() => expect(saveBooking).toHaveBeenCalledWith(expect.objectContaining({ adultConfirmed: true })));
  });
});
