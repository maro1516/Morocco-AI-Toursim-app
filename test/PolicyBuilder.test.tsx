import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { PolicyBuilder } from '../components/PolicyBuilder';

describe('PolicyBuilder Component', () => {
  it('renders the Policy Builder header', () => {
    render(<PolicyBuilder />);
    expect(screen.getByText('Travel Policy Builder')).toBeDefined();
    // The draft is template-based: the screen must not claim AI (MSJ-16).
    expect(screen.queryByText('AI-Powered Tool')).toBeNull();
    expect(screen.getByText('Company limits (applied to expenses)')).toBeDefined();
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
    
    const generateBtn = screen.getByRole('button', { name: /Build draft/i });
    fireEvent.click(generateBtn);

    expect(screen.getByText('Building draft...')).toBeDefined();
  });
});
