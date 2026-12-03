import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { VatRecovery } from '../components/VatRecovery';

describe('VatRecovery Component', () => {
  it('renders the VAT recovery header', () => {
    render(<VatRecovery />);
    expect(screen.getByText('VAT Recovery & TVA Automator')).toBeDefined();
    expect(screen.getByText('Finance & Compliance')).toBeDefined();
  });

  it('displays mock expenses', () => {
    render(<VatRecovery />);
    expect(screen.getByText('Riad El Fenn')).toBeDefined();
    expect(screen.getByText('Nomad Restaurant')).toBeDefined();
    expect(screen.getByText('ONCF Train')).toBeDefined();
  });

  it('handles report generation click', () => {
    render(<VatRecovery />);
    
    const generateBtn = screen.getByRole('button', { name: /Generate Tax Report/i });
    fireEvent.click(generateBtn);
    
    // Button text should change to Generating Claim...
    expect(screen.getByText('Generating Claim...')).toBeDefined();
  });
});
