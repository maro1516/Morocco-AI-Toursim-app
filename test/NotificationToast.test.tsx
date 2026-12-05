import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { NotificationProvider, NotificationBell, useNotifications, TOAST_DURATION_MS } from '../components/NotificationProvider';
import { resetMenus } from '../hooks/useMenu';

// Plain elements, no animation: exit animations would otherwise keep toasts in the DOM under fake timers.
vi.mock('framer-motion', async () => {
  const React = await import('react');
  const cache: Record<string, unknown> = {};
  const passthrough = (tag: string) =>
    React.forwardRef(({ initial, animate, exit, layout, whileHover, whileTap, transition, ...rest }: any, ref: any) =>
      React.createElement(tag, { ...rest, ref }));
  return {
    motion: new Proxy({}, { get: (_t, tag: string) => (cache[tag] ??= passthrough(tag)) }),
    AnimatePresence: ({ children }: { children: React.ReactNode }) => React.createElement(React.Fragment, null, children),
  };
});

vi.mock('../services/supabaseClient', () => ({
  supabase: {
    channel: () => ({ on() { return this; }, subscribe() { return this; } }),
    removeChannel: () => undefined,
  },
}));
vi.mock('../services/session', () => ({ subscribeSession: () => () => undefined }));

function Trigger({ title }: { title: string }) {
  const { addNotification } = useNotifications();
  return <button onClick={() => addNotification({ title, message: `${title} message`, type: 'success' })}>fire {title}</button>;
}

describe('toast notifications', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    resetMenus();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('leaves the screen after 5 seconds', () => {
    render(
      <NotificationProvider>
        <Trigger title="Booked" />
      </NotificationProvider>,
    );
    fireEvent.click(screen.getByText('fire Booked'));
    expect(screen.getByText('Booked')).toBeInTheDocument();

    act(() => { vi.advanceTimersByTime(TOAST_DURATION_MS - 1); });
    expect(screen.getByText('Booked')).toBeInTheDocument();

    act(() => { vi.advanceTimersByTime(1); });
    expect(screen.queryByText('Booked')).not.toBeInTheDocument();
  });

  it('each toast runs its own 5 second timer', () => {
    render(
      <NotificationProvider>
        <Trigger title="First" />
        <Trigger title="Second" />
      </NotificationProvider>,
    );
    fireEvent.click(screen.getByText('fire First'));
    act(() => { vi.advanceTimersByTime(3000); });
    fireEvent.click(screen.getByText('fire Second'));

    act(() => { vi.advanceTimersByTime(2000); });
    expect(screen.queryByText('First')).not.toBeInTheDocument();
    expect(screen.getByText('Second')).toBeInTheDocument();

    act(() => { vi.advanceTimersByTime(3000); });
    expect(screen.queryByText('Second')).not.toBeInTheDocument();
  });

  it('the close button removes the toast immediately', () => {
    render(
      <NotificationProvider>
        <Trigger title="Saved" />
      </NotificationProvider>,
    );
    fireEvent.click(screen.getByText('fire Saved'));
    fireEvent.click(screen.getByRole('button', { name: /: Saved$/ }));
    expect(screen.queryByText('Saved')).not.toBeInTheDocument();
  });

  it('keeps the bell history after the toast has left', () => {
    render(
      <NotificationProvider>
        <Trigger title="History" />
        <NotificationBell />
      </NotificationProvider>,
    );
    fireEvent.click(screen.getByText('fire History'));
    act(() => { vi.advanceTimersByTime(TOAST_DURATION_MS); });
    expect(screen.queryByText('History', { selector: 'h4' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /notifications/i }));
    expect(screen.getByText('History', { selector: 'h4' })).toBeInTheDocument();
  });
});

describe('notification bell menu', () => {
  beforeEach(() => resetMenus());

  it('closes when the user clicks away', () => {
    render(
      <NotificationProvider>
        <p>page content</p>
        <NotificationBell />
      </NotificationProvider>,
    );
    const bell = screen.getByRole('button', { name: /notifications/i });
    fireEvent.click(bell);
    expect(screen.getByText('All caught up!')).toBeInTheDocument();

    fireEvent.pointerDown(screen.getByText('page content'));
    expect(screen.queryByText('All caught up!')).not.toBeInTheDocument();
  });
});
