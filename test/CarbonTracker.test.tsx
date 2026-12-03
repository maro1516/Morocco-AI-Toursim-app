import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { CarbonTracker } from '../components/CarbonTracker';

describe('CarbonTracker Component', () => {
  it('renders the Carbon Tracker header', () => {
    render(<CarbonTracker />);
    expect(screen.getByText('Carbon Offset Tracker')).toBeDefined();
    expect(screen.getByText('Sustainability')).toBeDefined();
  });

  it('displays mock emissions', () => {
    render(<CarbonTracker />);
    expect(screen.getAllByText('Executive Summit - Marrakech').length).toBeGreaterThan(0);
    expect(screen.getByText('Client Meeting - Casablanca')).toBeDefined();
  });

  it('opens offset modal when clicking Purchase Offsets', () => {
    render(<CarbonTracker />);
    
    const purchaseBtn = screen.getByRole('button', { name: /Purchase Offsets/i });
    fireEvent.click(purchaseBtn);
    
    expect(screen.getByText('Purchase Carbon Offsets')).toBeDefined();
    expect(screen.getByText('Select a Verified Project')).toBeDefined();
  });
});
