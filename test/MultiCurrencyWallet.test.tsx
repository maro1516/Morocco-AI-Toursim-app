import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MultiCurrencyWallet } from '../components/MultiCurrencyWallet';

describe('MultiCurrencyWallet Component', () => {
  it('renders the MultiCurrencyWallet header', () => {
    render(<MultiCurrencyWallet />);
    expect(screen.getByText('Multi-Currency Wallet')).toBeDefined();
    expect(screen.getByText('Treasury Management')).toBeDefined();
  });

  it('displays currency balances', () => {
    render(<MultiCurrencyWallet />);
    expect(screen.getByText('MAD')).toBeDefined();
    expect(screen.getByText('EUR')).toBeDefined();
    expect(screen.getByText('USD')).toBeDefined();
    expect(screen.getByText('GBP')).toBeDefined();
  });

  it('opens exchange modal when clicking Exchange Currency', () => {
    render(<MultiCurrencyWallet />);
    
    const exchangeBtn = screen.getByRole('button', { name: /Exchange Currency/i });
    fireEvent.click(exchangeBtn);
    
    expect(screen.getAllByText('Exchange Currency').length).toBeGreaterThan(0);
    expect(screen.getByLabelText('Amount to Exchange')).toBeDefined();
  });
});
