import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { WorldExplorer } from '../components/WorldExplorer';
import { parsePath } from '../services/route';
import { MOROCCAN_REALMS } from '../src/game/destinations';

afterEach(cleanup);

describe('/game route', () => {
  it('opens the explorer game at /game', () => {
    expect(parsePath('/game')).toEqual({ tab: 'game' });
  });
});

describe('WorldExplorer', () => {
  it('starts on a title screen and shows the map after Start', () => {
    render(<WorldExplorer />);
    expect(screen.queryByRole('img', { name: /map of morocco/i })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Start expedition' }));
    expect(screen.getByRole('img', { name: /map of morocco/i })).toBeTruthy();
    expect(screen.getByText('Steps').nextSibling?.textContent).toBe('0');
  });

  it('counts a step when the arrow key moves the explorer', () => {
    render(<WorldExplorer />);
    fireEvent.click(screen.getByRole('button', { name: 'Start expedition' }));
    fireEvent.keyDown(window, { code: 'ArrowUp' });
    expect(screen.getByText('Steps').nextSibling?.textContent).toBe('1');
  });

  it('does not move while paused', () => {
    render(<WorldExplorer />);
    fireEvent.click(screen.getByRole('button', { name: 'Start expedition' }));
    fireEvent.keyDown(window, { code: 'Escape' });
    fireEvent.keyDown(window, { code: 'ArrowUp' });
    expect(screen.getByText('Steps').nextSibling?.textContent).toBe('0');
    expect(screen.getByText(/Paused/)).toBeTruthy();
  });

  it('unlocks a discovery when the explorer is at a landmark', () => {
    const erg = MOROCCAN_REALMS.find((r) => r.id === 'sahara-merzouga')!;
    render(<WorldExplorer start={erg.coordinates} />);
    fireEvent.click(screen.getByRole('button', { name: 'Start expedition' }));
    expect(screen.getByRole('heading', { level: 2, name: erg.name })).toBeTruthy();
    fireEvent.keyDown(window, { code: 'Space' });
    expect(screen.getByRole('status').textContent).toContain(erg.discoveries[0].label);
    expect(screen.getByText('Done')).toBeTruthy();
    expect(screen.getByText('Stamps').nextSibling?.textContent).toMatch(/^1 \/ /);
  });
});
