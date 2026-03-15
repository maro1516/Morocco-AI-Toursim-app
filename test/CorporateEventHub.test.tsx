import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { CorporateEventHub } from '../components/CorporateEventHub';

describe('CorporateEventHub Component', () => {
  it('renders the event hub header', () => {
    render(<CorporateEventHub />);
    expect(screen.getByText('Event Hub')).toBeDefined();
    expect(screen.getByText('Corporate Travel')).toBeDefined();
  });

  it('displays mock events', () => {
    render(<CorporateEventHub />);
    expect(screen.getByText('Annual Leadership Retreat')).toBeDefined();
    expect(screen.getByText('Tech Team Offsite')).toBeDefined();
  });

  it('opens and closes the create event modal', () => {
    render(<CorporateEventHub />);
    
    // Modal shouldn't be visible initially
    expect(screen.queryByText('Create Corporate Event')).toBeNull();
    
    // Click create button
    const createBtn = screen.getByRole('button', { name: /Create New Event/i });
    fireEvent.click(createBtn);
    
    // Modal should be visible
    expect(screen.getByText('Create Corporate Event')).toBeDefined();
    
    // Click cancel
    const cancelBtn = screen.getByRole('button', { name: /Cancel/i });
    fireEvent.click(cancelBtn);
    
    // Modal should be closed
    expect(screen.queryByText('Create Corporate Event')).toBeNull();
  });
});
