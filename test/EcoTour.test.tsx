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
    const alertMock = vi.spyOn(window, 'alert').mockImplementation(() => {});
    
    render(<EcoTour />);
    
    // Initial state check
    expect(screen.getAllByText(/12/)[0]).toBeDefined(); // 12 Trees
    
    // Find and click the first contribute button
    const contributeBtns = screen.getAllByText('Contribute Now');
    fireEvent.click(contributeBtns[0]);
    
    // Verify alert was called
    expect(alertMock).toHaveBeenCalledWith(expect.stringContaining('Thank you for contributing'));
    
    // Verify state updated (12 -> 13 trees)
    expect(screen.getByText(/13/)).toBeDefined();
    
    alertMock.mockRestore();
  });
});
