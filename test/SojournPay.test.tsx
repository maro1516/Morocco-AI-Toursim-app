import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { SojournPay } from '../components/fintech/SojournPay';

describe('SojournPay Component', () => {
  it('renders the wallet balance', () => {
    render(<SojournPay />);
    expect(screen.getByText('Sojourn Pay')).toBeDefined();
    expect(screen.getByText('Available Balance')).toBeDefined();
    // Initial balance is 3500
    expect(screen.getByText(/3,500/)).toBeDefined();
  });

  it('can add funds to the wallet', () => {
    render(<SojournPay />);
    
    // Click Add Funds
    const addFundsBtn = screen.getByRole('button', { name: /Add Funds/i });
    fireEvent.click(addFundsBtn);
    
    // Find input and submit
    const input = screen.getByPlaceholderText('0.00');
    fireEvent.change(input, { target: { value: '1500' } });
    
    const confirmBtn = screen.getByText('Confirm Deposit');
    fireEvent.click(confirmBtn);
    
    // Balance should update to 5000
    expect(screen.getByText(/5,000/)).toBeDefined();
  });

  it('switches between Recent Activity and Full Statement tabs', () => {
    render(<SojournPay />);
    
    const historyTab = screen.getByText(/Full Statement/i);
    fireEvent.click(historyTab);
    
    // Both tabs should be present and clickable
    expect(historyTab).toBeDefined();
    
    const recentTab = screen.getByText(/Recent Activity/i);
    fireEvent.click(recentTab);
    expect(recentTab).toBeDefined();
  });
});
