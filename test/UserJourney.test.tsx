import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';

// Mock apiService to prevent network layer bleed-through & undici WebSocket conflicts
vi.mock('../services/apiService', () => {
  return {
    apiCall: vi.fn().mockImplementation((endpoint: string) => {
      if (endpoint.includes('/expenses/')) return Promise.resolve([]);
      if (endpoint.includes('/cards/')) return Promise.resolve([]);
      return Promise.resolve({});
    }),
    aiApiService: {
      getDashboardStats: vi.fn().mockResolvedValue({
        totalSpend: 0,
        activeBookings: 0,
        complianceScore: 100,
        loyaltyPoints: 0,
      }),
      optimizeRoute: vi.fn().mockResolvedValue({ keywords: [], summary: 'Mock route details' }),
      cityInsights: vi.fn().mockResolvedValue([]),
      parseReceipt: vi.fn().mockResolvedValue({}),
      cityPlaces: vi.fn().mockResolvedValue([]),
      cityDetails: vi.fn().mockResolvedValue({}),
      searchCities: vi.fn().mockResolvedValue([]),
      chat: vi.fn().mockResolvedValue({ reply: 'Marhaban! Mocked chat response works.' }),
    },
    API_BASE_URL: 'http://mock-api/',
  };
});

// Mock Leaflet and map-based dependencies to prevent JSDOM layer rendering crashes
vi.mock('react-leaflet', () => ({
  MapContainer: ({ children }: any) => <div data-testid="mock-map">{children}</div>,
  TileLayer: () => <div />,
  Marker: ({ children }: any) => <div data-testid="mock-marker">{children}</div>,
  Popup: ({ children }: any) => <div data-testid="mock-popup">{children}</div>,
  Polyline: () => <div />,
  useMap: vi.fn().mockReturnValue({
    setView: vi.fn(),
  }),
}));

// Mock framer-motion to render elements immediately without asynchronous animations
vi.mock('framer-motion', () => {
  const React = require('react');
  const DummyComponent = React.forwardRef(({ children, className, style, onClick, ...props }: any, ref: any) => {
    return (
      <div ref={ref} className={className} style={style} onClick={onClick} {...props}>
        {children}
      </div>
    );
  });
  DummyComponent.displayName = 'DummyComponent';

  return {
    motion: {
      div: DummyComponent,
      button: DummyComponent,
      nav: DummyComponent,
      span: DummyComponent,
      h1: DummyComponent,
      h2: DummyComponent,
      p: DummyComponent,
      ul: DummyComponent,
      li: DummyComponent,
    },
    AnimatePresence: ({ children }: any) => <>{children}</>,
  };
});

import App from '../App';
import { NotificationProvider } from '../components/NotificationProvider';

// Mock window.scrollTo to prevent errors in JSDOM environment
window.scrollTo = vi.fn();

describe('Morocco AI TravelTour - Full User Journey Integrations', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  const renderApp = () => {
    return render(
      <NotificationProvider>
        <App />
      </NotificationProvider>
    );
  };

  const openMoreMenu = () => {
    const moreBtn = screen.getByTitle('More Services');
    expect(moreBtn).toBeDefined();
    fireEvent.click(moreBtn);
  };

  it('renders the welcome hero carousel of the Explore view by default', () => {
    renderApp();
    expect(screen.getAllByText(/TravelTour/i)).toBeDefined();
    expect(screen.getByText(/Iconic Destinations/i)).toBeDefined();
    expect(screen.getByText(/Recommended for You/i)).toBeDefined();
  });

  it('navigates to Trip Planner and verifies elements', () => {
    renderApp();
    const plannerBtns = screen.getAllByRole('button', { name: /Trip Planner/i });
    expect(plannerBtns.length).toBeGreaterThan(0);
    fireEvent.click(plannerBtns[0]);
    expect(screen.getAllByText(/AI Trip Planner/i)[0]).toBeDefined();
  });

  it('navigates to Tour Architect and verifies elements', () => {
    renderApp();
    const builderBtns = screen.getAllByRole('button', { name: /Tour Architect/i });
    expect(builderBtns.length).toBeGreaterThan(0);
    fireEvent.click(builderBtns[0]);
    expect(screen.getAllByText(/Tour Architect/i)[0]).toBeDefined();
  });

  it('navigates to Spend Management and verifies elements', () => {
    renderApp();
    const spendBtns = screen.getAllByRole('button', { name: /Spend/i });
    expect(spendBtns.length).toBeGreaterThan(0);
    fireEvent.click(spendBtns[0]);
    expect(screen.getAllByText(/Spend Management/i)[0]).toBeDefined();
  });

  it('navigates to Eco-Tour dashboard from More Services', () => {
    renderApp();
    openMoreMenu();
    const ecoBtn = screen.getByRole('button', { name: /Eco-Tour/i });
    fireEvent.click(ecoBtn);

    expect(screen.getAllByText(/Eco-Tour/i)[0]).toBeDefined();
    expect(screen.getAllByText(/Carbon Offset/i)[0]).toBeDefined();
  });

  it('navigates to Corporate Event Hub from More Services', () => {
    renderApp();
    openMoreMenu();
    const corpBtn = screen.getByRole('button', { name: /Corp Events/i });
    fireEvent.click(corpBtn);
    expect(screen.getAllByText(/Event Hub/i)[0]).toBeDefined();
  });

  it('navigates to VAT Recovery from More Services', () => {
    renderApp();
    openMoreMenu();
    const vatBtn = screen.getByRole('button', { name: /VAT Recovery/i });
    fireEvent.click(vatBtn);
    expect(screen.getAllByText(/VAT Recovery & TVA Automator/i)[0]).toBeDefined();
  });

  it('navigates to Virtual Cards panel from More Services', () => {
    renderApp();
    openMoreMenu();
    const cardBtn = screen.getByRole('button', { name: /Virtual Cards/i });
    fireEvent.click(cardBtn);
    expect(screen.getAllByText(/Virtual Corporate Cards/i)[0]).toBeDefined();
  });

  it('navigates to Team Onboarding from More Services', () => {
    renderApp();
    openMoreMenu();
    const teamBtn = screen.getByRole('button', { name: /Team/i });
    fireEvent.click(teamBtn);
    expect(screen.getAllByText(/Team Onboarding/i)[0]).toBeDefined();
  });

  it('navigates to Carbon Offset status Tracker from More Services', () => {
    renderApp();
    openMoreMenu();
    const carbonBtn = screen.getByRole('button', { name: /Carbon Offset/i });
    fireEvent.click(carbonBtn);
    expect(screen.getAllByText(/Carbon Offset Tracker/i)[0]).toBeDefined();
  });

  it('navigates to Travel Policy Builder from More Services', () => {
    renderApp();
    openMoreMenu();
    const policyBtn = screen.getByRole('button', { name: /Policy Builder/i });
    fireEvent.click(policyBtn);
    expect(screen.getAllByText(/Travel Policy Builder/i)[0]).toBeDefined();
  });

  it('navigates to Multi-currency Wallet from More Services', () => {
    renderApp();
    openMoreMenu();
    const walletBtn = screen.getByRole('button', { name: /Wallet/i });
    fireEvent.click(walletBtn);
    expect(screen.getAllByText(/Available Balance/i)[0]).toBeDefined();
  });

  it('navigates to Flight Status tracker from More Services', () => {
    renderApp();
    openMoreMenu();
    const flightBtn = screen.getByRole('button', { name: /Flight Status/i });
    fireEvent.click(flightBtn);
    expect(screen.getAllByText(/Real-Time Flight Status/i)[0]).toBeDefined();
  });

  it('navigates to Grand Bazaar Marketplace from More Services', () => {
    renderApp();
    openMoreMenu();
    const bazaarBtn = screen.getByRole('button', { name: /Grand Bazaar/i });
    fireEvent.click(bazaarBtn);
    expect(screen.getAllByText(/Artisan Marketplace/i)[0]).toBeDefined();
  });

  it('navigates to the user stats Dashboard from More Services', () => {
    renderApp();
    openMoreMenu();
    const dashboardBtn = screen.getByRole('button', { name: /Dashboard/i });
    fireEvent.click(dashboardBtn);
    expect(screen.getAllByText(/Welcome to Your Dashboard/i)[0]).toBeDefined();
  });

  it('toggles Sahara Off-Grid simulation control', () => {
    renderApp();

    const simToggleBtn = screen.getByText(/Sahara Cache Armed|Sahara Simulation Active|Sahara Off-Grid/i);
    expect(simToggleBtn).toBeDefined();

    // Open the simulation panel
    fireEvent.click(simToggleBtn);

    // Click the toggle switch
    const switchBtn = screen.getByLabelText('Simulate Sahara Off-Grid Switch');
    expect(switchBtn).toBeDefined();
    fireEvent.click(switchBtn);

    // Verify localStorage set to true
    expect(localStorage.getItem('sahara_offline_sim')).toBe('true');
  });

  it('interacts with the AI Travel Assistant floating widget and sends messages', async () => {
    const { container } = renderApp();

    // Find the floating chat button and click it to open the panel
    const chatBtn = container.querySelector('#floating-travel-assistant-btn');
    expect(chatBtn).toBeTruthy();
    fireEvent.click(chatBtn!);

    // Verify initial greeting is present
    expect(screen.getAllByText(/AI Travel Assistant/i)[0]).toBeDefined();
    expect(screen.getAllByText(/Salam! I am your AI Travel Assistant/i)[0]).toBeDefined();

    // Type a test prompt
    const chatInput = container.querySelector('#chat-input');
    expect(chatInput).toBeTruthy();
    fireEvent.change(chatInput!, { target: { value: 'What should I eat in Morocco?' } });

    // Submit the form
    fireEvent.submit(chatInput!);

    // Wait for the state update and mocked response to be injected
    await waitFor(() => {
      expect(screen.getByText(/Marhaban! Mocked chat response works./i)).toBeDefined();
    });

    // Close the chat
    const closeBtn = container.querySelector('#close-chat-btn');
    if (closeBtn) {
      fireEvent.click(closeBtn);
    }
  });
});
