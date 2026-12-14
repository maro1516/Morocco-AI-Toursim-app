// MSJ-108: the crypto screens render nothing while the feature is off, and show status + pay link when on.
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';

const rpc = vi.fn();
let on = false;
vi.mock('../services/supabaseClient', () => ({ supabase: { rpc: (...a: unknown[]) => rpc(...a), functions: { invoke: vi.fn() } }, isSupabaseConfigured: true }));
vi.mock('../config/features', async (orig) => ({ ...(await orig<typeof import('../config/features')>()), featureOn: () => on }));

import { CryptoPayButton } from '../components/CryptoPayButton';
import { CryptoPaymentAdminPanel } from '../components/CryptoPaymentAdminPanel';

const TOKEN = 'a'.repeat(64);

describe('crypto payment screens', () => {
  beforeEach(() => { rpc.mockReset(); on = false; });

  it('show nothing and call nothing while off', () => {
    const { container } = render(<><CryptoPayButton token={TOKEN} refId="MAT-1A2B3C4D" lang="fr" /><CryptoPaymentAdminPanel lang="fr" /></>);
    expect(container.innerHTML).toBe('');
    expect(rpc).not.toHaveBeenCalled();
  });

  it('when on, the traveller sees the status, the amount and the pay link of their request', async () => {
    on = true;
    rpc.mockResolvedValue({ data: [{ ref: 'MAT-1A2B3C4D', status: 'pending', amount: 120, currency: 'EUR', payment_url: 'https://pay.example/inv/1', updated_at: 'x' }], error: null });
    render(<CryptoPayButton token={TOKEN} refId="MAT-1A2B3C4D" lang="fr" />);
    await waitFor(() => expect(screen.getByText('En attente de votre paiement')).toBeTruthy());
    expect(rpc).toHaveBeenCalledWith('payments_by_tokens', { _tokens: [TOKEN] });
    expect(screen.getByRole('link', { name: /Payer en crypto/ }).getAttribute('href')).toBe('https://pay.example/inv/1');
    expect(screen.getByText('Montant: 120 EUR')).toBeTruthy();
  });

  it('when on, nothing shows for a request without a payment', async () => {
    on = true;
    rpc.mockResolvedValue({ data: [], error: null });
    const { container } = render(<CryptoPayButton token={TOKEN} refId="MAT-1A2B3C4D" lang="en" />);
    await waitFor(() => expect(rpc).toHaveBeenCalled());
    expect(container.innerHTML).toBe('');
  });
});
