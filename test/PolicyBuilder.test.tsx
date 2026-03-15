import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { PolicyBuilder } from '../components/PolicyBuilder';

describe('PolicyBuilder Component', () => {
  it('renders the Policy Builder header', () => {
    render(<PolicyBuilder />);
    expect(screen.getByText('Travel Policy Builder')).toBeDefined();
    expect(screen.getByText('AI-Powered Tool')).toBeDefined();
  });

  it('renders the configuration form', () => {
    render(<PolicyBuilder />);
    expect(screen.getByText('Policy Parameters')).toBeDefined();
    expect(screen.getByPlaceholderText('Acme Corp')).toBeDefined();
  });

  it('handles generate policy click', () => {
    render(<PolicyBuilder />);
    
    // Fill in required company name
    const input = screen.getByPlaceholderText('Acme Corp');
    fireEvent.change(input, { target: { value: 'Test Company' } });
    
    const generateBtn = screen.getByRole('button', { name: /Generate Policy/i });
    fireEvent.click(generateBtn);
    
    // Button text should change to Generating Policy...
    expect(screen.getByText('Generating Policy...')).toBeDefined();
  });
});
