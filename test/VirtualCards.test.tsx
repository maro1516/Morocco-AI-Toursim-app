import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { VirtualCards } from '../components/VirtualCards';

describe('VirtualCards Component', () => {
  it('renders the Virtual Cards header', () => {
    render(<VirtualCards />);
    expect(screen.getByText('Virtual Corporate Cards')).toBeDefined();
    expect(screen.getByText('Corporate Finance')).toBeDefined();
  });

  it('displays mock cards', () => {
    render(<VirtualCards />);
    expect(screen.getByText('4242')).toBeDefined();
    expect(screen.getByText('8891')).toBeDefined();
    expect(screen.getByText('1123')).toBeDefined();
  });

  it('handles issue new card click', () => {
    render(<VirtualCards />);
    
    const issueBtn = screen.getByRole('button', { name: /Issue New Card/i });
    fireEvent.click(issueBtn);
    
    // Button text should change to Issuing Card...
    expect(screen.getByText('Issuing Card...')).toBeDefined();
  });
});
