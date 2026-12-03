import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { FlightStatus } from '../components/FlightStatus';
import { NotificationProvider } from '../components/NotificationProvider';

describe('FlightStatus Component', () => {
  it('renders the FlightStatus header', () => {
    render(
      <NotificationProvider>
        <FlightStatus />
      </NotificationProvider>
    );
    expect(screen.getByText('Real-Time Flight Status')).toBeDefined();
    expect(screen.getByText('Live Tracking')).toBeDefined();
  });

  it('displays mock flights', () => {
    render(
      <NotificationProvider>
        <FlightStatus />
      </NotificationProvider>
    );
    expect(screen.getByText('AT 204')).toBeDefined();
    expect(screen.getByText('AF 1024')).toBeDefined();
    expect(screen.getByText('EK 751')).toBeDefined();
  });

  it('filters flights based on search query', () => {
    render(
      <NotificationProvider>
        <FlightStatus />
      </NotificationProvider>
    );
    
    const searchInput = screen.getByPlaceholderText(/Search by flight number/i);
    fireEvent.change(searchInput, { target: { value: 'Casablanca' } });
    
    // AT 204, EK 751, AT 401 should be visible
    expect(screen.getByText('AT 204')).toBeDefined();
    expect(screen.getByText('EK 751')).toBeDefined();
    
    // AF 1024 should not be visible
    expect(screen.queryByText('AF 1024')).toBeNull();
  });
});
