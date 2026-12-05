import React, { useState } from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { useMenu, resetMenus, getActiveMenu } from '../hooks/useMenu';

function Menu({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  const ref = useMenu(id, open, setOpen);
  return (
    <div ref={ref}>
      <button onClick={() => setOpen((o) => !o)}>{id}-trigger</button>
      {open && (
        <div>
          <span>{id}-panel</span>
          <button>{id}-item</button>
        </div>
      )}
    </div>
  );
}

function Page() {
  return (
    <>
      <p>outside text</p>
      <Menu id="alpha" />
      <Menu id="beta" />
    </>
  );
}

describe('useMenu: one open menu at a time', () => {
  beforeEach(() => resetMenus());

  it('opening a second menu closes the first', () => {
    render(<Page />);
    fireEvent.click(screen.getByText('alpha-trigger'));
    expect(screen.getByText('alpha-panel')).toBeInTheDocument();

    fireEvent.click(screen.getByText('beta-trigger'));
    expect(screen.queryByText('alpha-panel')).not.toBeInTheDocument();
    expect(screen.getByText('beta-panel')).toBeInTheDocument();
    expect(getActiveMenu()).toBe('beta');
  });

  it('never shows two panels at once when switching back and forth', () => {
    render(<Page />);
    fireEvent.click(screen.getByText('alpha-trigger'));
    fireEvent.click(screen.getByText('beta-trigger'));
    fireEvent.click(screen.getByText('alpha-trigger'));
    expect(screen.getByText('alpha-panel')).toBeInTheDocument();
    expect(screen.queryByText('beta-panel')).not.toBeInTheDocument();
  });
});

describe('useMenu: closing', () => {
  beforeEach(() => resetMenus());

  it('a click outside the menu closes it', () => {
    render(<Page />);
    fireEvent.click(screen.getByText('alpha-trigger'));
    fireEvent.pointerDown(screen.getByText('outside text'));
    expect(screen.queryByText('alpha-panel')).not.toBeInTheDocument();
    expect(getActiveMenu()).toBeNull();
  });

  it('a click inside the menu (panel or trigger) keeps it open', () => {
    render(<Page />);
    fireEvent.click(screen.getByText('alpha-trigger'));
    fireEvent.pointerDown(screen.getByText('alpha-item'));
    fireEvent.pointerDown(screen.getByText('alpha-trigger'));
    expect(screen.getByText('alpha-panel')).toBeInTheDocument();
  });

  it('Escape closes the open menu', () => {
    render(<Page />);
    fireEvent.click(screen.getByText('beta-trigger'));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByText('beta-panel')).not.toBeInTheDocument();
  });

  it('other keys leave the menu open', () => {
    render(<Page />);
    fireEvent.click(screen.getByText('beta-trigger'));
    fireEvent.keyDown(document, { key: 'Enter' });
    expect(screen.getByText('beta-panel')).toBeInTheDocument();
  });

  it('unmounting an open menu releases the slot', () => {
    const { unmount } = render(<Menu id="solo" />);
    fireEvent.click(screen.getByText('solo-trigger'));
    expect(getActiveMenu()).toBe('solo');
    unmount();
    expect(getActiveMenu()).toBeNull();
  });
});
