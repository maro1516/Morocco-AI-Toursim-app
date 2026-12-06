import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';

// Keep the journey test offline: Supabase resolves empty, AI falls back to the guide.
vi.mock('../services/supabaseClient', async () => (await import('./supabaseMock')).supabaseClientModule);

// Mock Leaflet and map-based dependencies to prevent JSDOM layer rendering crashes
vi.mock('react-leaflet', () => ({
  MapContainer: ({ children }: any) => <div data-testid="mock-map">{children}</div>,
  TileLayer: () => <div />,
  Marker: ({ children }: any) => <div data-testid="mock-marker">{children}</div>,
  Popup: ({ children }: any) => <div data-testid="mock-popup">{children}</div>,
  Polyline: () => <div />,
  useMap: vi.fn().mockReturnValue({ setView: vi.fn(), fitBounds: vi.fn() }),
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

// Signed-in state is controlled per test: anonymous by default, a company employee for business tools.
const auth = vi.hoisted(() => ({ currentUser: null as any, activeRole: 'user' as any }));
vi.mock('../hooks/useAuth', () => ({
  useAuth: () => ({ ...auth, permissions: auth.currentUser?.permissions ?? [], setActiveRole: vi.fn(), isLoading: false, logout: vi.fn() }),
}));
const asEmployee = () => {
  auth.currentUser = { id: 'u1', email: 'e@x.ma', name: 'Sara Employee', role: 'employee', roles: ['employee'], favorites: [], profile: { interests: [], preferredLanguage: 'en' } };
  auth.activeRole = 'employee';
};
const asAdmin = () => {
  auth.currentUser = { id: 'a1', email: 'a@x.ma', name: 'Amal Admin', role: 'admin', roles: ['admin'], favorites: [], profile: { interests: [], preferredLanguage: 'en' },
    permissions: ['admin.console', 'admin.audit', 'iam.read', 'iam.manage', 'business_plan.read', 'business_plan.edit', 'view_as.use', 'preview.features'] };
  auth.activeRole = 'admin';
};

import App from '../App';
import { NotificationProvider } from '../components/NotificationProvider';
import { AI_ENABLED } from '../services/brand';

// Mock window.scrollTo to prevent errors in JSDOM environment
window.scrollTo = vi.fn();

describe('Morocco AI TravelTour - Full User Journey Integrations', () => {
  beforeEach(() => {
    auth.currentUser = null;
    auth.activeRole = 'user';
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
    const moreBtn = screen.getByTitle('More');
    expect(moreBtn).toBeDefined();
    fireEvent.click(moreBtn);
  };

  it('renders the welcome hero carousel of the Explore view by default', async () => {
    renderApp();
    expect(screen.getByRole('heading', { level: 1, name: AI_ENABLED ? /Plan Your Trip to Morocco with AI/i : /^Plan Your Trip to Morocco$/i })).toBeDefined();
    expect(screen.getByText(/Where Morocco wins hearts/i)).toBeDefined();
    expect(screen.getByText(/Worth waking up early for/i)).toBeDefined();
  });

  it('navigates to Trip Planner and verifies elements', async () => {
    renderApp();
    const plannerBtns = screen.getAllByRole('button', { name: /Trip Planner/i });
    expect(plannerBtns.length).toBeGreaterThan(0);
    fireEvent.click(plannerBtns[0]);
    expect((await screen.findAllByRole('heading', { name: AI_ENABLED ? /AI Trip Planner/i : /^Trip Planner$/i }))[0]).toBeDefined();
  });

  it('navigates to Tour Architect and verifies elements', async () => {
    renderApp();
    // MSJ-389: the tour builder lives in the "More" menu, not the top bar.
    fireEvent.click(screen.getAllByRole('button', { name: /^More/i })[0]);
    const builderBtns = await screen.findAllByRole('menuitem', { name: /Tour Builder/i }).catch(() => screen.getAllByRole('button', { name: /Tour Builder/i }));
    expect(builderBtns.length).toBeGreaterThan(0);
    fireEvent.click(builderBtns[0]);
    expect((await screen.findAllByText(/Tour Architect/i))[0]).toBeDefined();
  });

  it('hides company tools from travellers', () => {
    renderApp();
    openMoreMenu();
    expect(screen.queryByRole('button', { name: /VAT report/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Expenses/i })).toBeNull();
  });

  it('navigates to Spend Management and verifies elements', async () => {
    asEmployee();
    renderApp();
    openMoreMenu();
    const spendBtns = screen.getAllByRole('button', { name: /Expenses/i });
    expect(spendBtns.length).toBeGreaterThan(0);
    fireEvent.click(spendBtns[0]);
    expect((await screen.findAllByText(/Spend Management/i))[0]).toBeDefined();
  });

  it('navigates to Eco-Tour dashboard from More Services (admin preview)', async () => {
    asAdmin();
    renderApp();
    openMoreMenu();
    const ecoBtn = screen.getByRole('button', { name: /Eco-tourism/i });
    fireEvent.click(ecoBtn);

    expect((await screen.findAllByText(/Eco-Tour/i))[0]).toBeDefined();
    expect((await screen.findAllByText(/Carbon Offset/i))[0]).toBeDefined();
  });

  it('hides prototypes and company tools from visitors (MSJ-157)', () => {
    renderApp();
    openMoreMenu();
    for (const name of [/Eco-tourism/i, /Carbon offset/i, /Expenses/i, /Virtual cards/i, /Wallet/i]) {
      expect(screen.queryByRole('button', { name })).toBeNull();
    }
  });

  it('navigates to Corporate Event Hub from More Services', async () => {
    asEmployee();
    renderApp();
    openMoreMenu();
    const corpBtn = screen.getByRole('button', { name: /Company events/i });
    fireEvent.click(corpBtn);
    expect((await screen.findAllByText(/Event Hub/i))[0]).toBeDefined();
  });

  it('navigates to the VAT report from More Services', async () => {
    asEmployee();
    renderApp();
    openMoreMenu();
    const vatBtn = screen.getByRole('button', { name: /VAT report/i });
    fireEvent.click(vatBtn);
    expect((await screen.findAllByRole('heading', { name: /VAT report/i }))[0]).toBeDefined();
  });

  it('navigates to Virtual Cards panel from More Services', async () => {
    asEmployee();
    renderApp();
    openMoreMenu();
    const cardBtn = screen.getByRole('button', { name: /Virtual cards/i });
    fireEvent.click(cardBtn);
    expect((await screen.findAllByText(/Virtual Corporate Cards/i))[0]).toBeDefined();
  });

  it('navigates to Team Onboarding from More Services', async () => {
    asEmployee();
    renderApp();
    openMoreMenu();
    const teamBtn = screen.getByRole('button', { name: /^Team$/i });
    fireEvent.click(teamBtn);
    expect((await screen.findAllByText(/Team Onboarding/i))[0]).toBeDefined();
  });

  it('navigates to Carbon Offset status Tracker from More Services (admin preview)', async () => {
    asAdmin();
    renderApp();
    openMoreMenu();
    const carbonBtn = screen.getByRole('button', { name: /Carbon offset/i });
    fireEvent.click(carbonBtn);
    expect((await screen.findAllByText(/Carbon Offset Tracker/i))[0]).toBeDefined();
  });

  it('keeps the business plan and "view as" out of an employee menu (MSJ-291)', () => {
    asEmployee();
    renderApp();
    openMoreMenu();
    expect(screen.queryByRole('button', { name: /Business plan/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /View as a profile/i })).toBeNull();
  });

  it('shows the business plan and "view as" to the admin (MSJ-291)', () => {
    asAdmin();
    renderApp();
    openMoreMenu();
    expect(screen.getByRole('button', { name: /Business plan/i })).toBeDefined();
    expect(screen.getByRole('button', { name: /View as a profile/i })).toBeDefined();
  });

  it('navigates to Travel Policy Builder from More Services', async () => {
    asEmployee();
    renderApp();
    openMoreMenu();
    const policyBtn = screen.getByRole('button', { name: /Travel policy/i });
    fireEvent.click(policyBtn);
    expect((await screen.findAllByText(/Travel Policy Builder/i))[0]).toBeDefined();
  });

  it('navigates to Multi-currency Wallet from More Services', async () => {
    asEmployee();
    renderApp();
    openMoreMenu();
    const walletBtn = screen.getByRole('button', { name: /^Wallet$/i });
    fireEvent.click(walletBtn);
    expect((await screen.findAllByText(/Available Balance/i))[0]).toBeDefined();
  });

  it('navigates to Flight Status tracker from More Services', async () => {
    asEmployee();
    renderApp();
    openMoreMenu();
    const flightBtn = screen.getByRole('button', { name: /Flight status/i });
    fireEvent.click(flightBtn);
    expect((await screen.findAllByText(/Real-Time Flight Status/i))[0]).toBeDefined();
  });

  it('navigates to Grand Bazaar Marketplace from More Services', async () => {
    renderApp();
    const bazaarBtn = screen.getAllByRole('button', { name: /^Bazaar$/i })[0];
    fireEvent.click(bazaarBtn);
    expect(await screen.findByRole('heading', { name: /Grand Bazaar/i })).toBeDefined();
  });

  it('navigates to the user stats Dashboard from More Services', async () => {
    asEmployee();
    renderApp();
    openMoreMenu();
    const dashboardBtn = screen.getAllByRole('button', { name: /^Dashboard$/i })[0];
    fireEvent.click(dashboardBtn);
    expect((await screen.findAllByText(/Dashboard/i))[0]).toBeDefined();
  });

  it('opens Sahara mode and saves an offline trip pack', async () => {
    renderApp();
    openMoreMenu();
    fireEvent.click(screen.getAllByRole('button', { name: /Sahara mode/i })[0]);
    expect(await screen.findByRole('heading', { name: 'Sahara mode' })).toBeDefined();
    expect(screen.getByRole('link', { name: /177/ })).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: /Save trip pack/i }));
    expect(await screen.findByText(/Saved \d+ destination/)).toBeDefined();
    const pack = JSON.parse(localStorage.getItem('mat_trip_pack_v1') ?? 'null');
    expect(pack?.cities.length).toBeGreaterThan(0);
  });

  it('assistant button shows a label that states the mode, and desktop nav puts "More" last (MSJ-309)', () => {
    const { container } = renderApp();
    const fab = container.querySelector('#floating-travel-assistant-btn') as HTMLElement;
    const label = AI_ENABLED ? 'Ask the guide' : 'Travel guide (offline answers)';
    expect(fab.textContent).toContain(label);
    expect(fab.getAttribute('aria-label')).toBe(label);
    const more = screen.getByTitle('More');
    const nav = more.closest('.hidden.md\\:flex') as HTMLElement;
    const buttons = Array.from(nav.querySelectorAll('button'));
    expect(buttons.indexOf(more as HTMLButtonElement)).toBe(buttons.length - 1);
  });

  it('interacts with the AI Travel Assistant floating widget and sends messages', async () => {
    const { container } = renderApp();

    // Find the floating chat button and click it to open the panel
    const chatBtn = container.querySelector('#floating-travel-assistant-btn');
    expect(chatBtn).toBeTruthy();
    fireEvent.click(chatBtn!);

    // Verify initial greeting is present
    expect((await screen.findAllByText(/Travel advisor/i))[0]).toBeDefined();
    expect((await screen.findAllByText(/your Morocco travel advisor/i))[0]).toBeDefined();

    // Type a test prompt
    const chatInput = container.querySelector('#chat-input');
    expect(chatInput).toBeTruthy();
    fireEvent.change(chatInput!, { target: { value: 'What should I eat in Morocco?' } });

    // Submit the form
    fireEvent.submit(chatInput!);

    // AI is offline in tests, so the Morocco guide answers and says so.
    await waitFor(() => {
      expect(screen.getByText(/Try tagine/i)).toBeDefined();
    });
    expect(screen.getAllByText(/(built-in Morocco guide|our Morocco guide)/i).length).toBeGreaterThan(0);

    // A city question gets that city's guide entry, with its region.
    fireEvent.change(chatInput!, { target: { value: 'What can I see in Fes?' } });
    fireEvent.submit(chatInput!);
    await waitFor(() => {
      expect(screen.getAllByText(/Fès-Meknès/).length).toBeGreaterThan(0);
    });

    // Close the chat
    const closeBtn = container.querySelector('#close-chat-btn');
    if (closeBtn) {
      fireEvent.click(closeBtn);
    }
  });
});
