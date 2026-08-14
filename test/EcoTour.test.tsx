import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { EcoTour } from '../components/EcoTour';

describe('EcoTour Component', () => {
  it('renders the sustainability dashboard', () => {
    render(<EcoTour />);
    expect(screen.getByText('Eco-Tour')).toBeDefined();
    expect(screen.getByText('Carbon Offset')).toBeDefined();
    expect(screen.getByText('Trees Planted')).toBeDefined();
  });

  it('displays local projects', () => {
    render(<EcoTour />);
    expect(screen.getAllByText('Atlas Mountain Reforestation')[0]).toBeDefined();
    expect(screen.getByText('Sahara Water Conservation')).toBeDefined();
  });

  it('allows contributing to a project', () => {
    const notificationMock = vi.fn();
    
    render(<EcoTour onShowNotification={notificationMock} />);
    
    // Initial state check
    expect(screen.getByText('12')).toBeDefined(); 
    expect(screen.getByText('Trees')).toBeDefined();
    
    // Find and click the first contribute button
    const contributeBtns = screen.getAllByText('Contribute Now');
    fireEvent.click(contributeBtns[0]);
    
    // Verify notification was called
    expect(notificationMock).toHaveBeenCalledWith(expect.stringContaining('Thank you for contributing'), 'success');
    
    // Verify state updated (12 -> 13 trees)
    expect(screen.getByText('13')).toBeDefined();
    expect(screen.getByText('Trees')).toBeDefined();
  });
});
