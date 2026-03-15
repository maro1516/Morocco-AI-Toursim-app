import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { EcoSojourn } from '../components/EcoSojourn';

describe('EcoSojourn Component', () => {
  it('renders the sustainability dashboard', () => {
    render(<EcoSojourn />);
    expect(screen.getByText('Eco-Sojourn')).toBeDefined();
    expect(screen.getByText('Carbon Offset')).toBeDefined();
    expect(screen.getByText('Trees Planted')).toBeDefined();
  });

  it('displays local projects', () => {
    render(<EcoSojourn />);
    expect(screen.getAllByText('Atlas Mountain Reforestation')[0]).toBeDefined();
    expect(screen.getByText('Sahara Water Conservation')).toBeDefined();
  });

  it('allows contributing to a project', () => {
    const alertMock = vi.spyOn(window, 'alert').mockImplementation(() => {});
    
    render(<EcoSojourn />);
    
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
