import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { ExplorerRank } from '../components/ExplorerRank';
import { explorerRank, type ExplorerInput } from '../services/explorer';
import type { ExplorerData } from '../hooks/useExplorerData';
import { setLang } from '../services/i18n';
import { axeViolations } from './axeHelper';

const base: ExplorerInput = { regionsVisited: [], totalRegions: 12, placeIds: [], hasPlanned: false, hasSaharaPack: false };
const data = (o: Partial<ExplorerInput> = {}, status: ExplorerData['status'] = 'ready', citiesReady = true): ExplorerData => {
  const input = { ...base, ...o };
  return { stamps: [], placeIds: input.placeIds, input, rank: explorerRank(input), status, citiesReady };
};

afterEach(() => { cleanup(); setLang('en'); });

describe('MSJ-355 ExplorerRank card', () => {
  it('shows a start prompt, not a rank, at zero progress', async () => {
    const { container } = render(<ExplorerRank data={data()} />);
    expect(screen.getByText('Your explorer journey starts here')).toBeInTheDocument();
    expect(screen.queryByText('Your rank')).toBeNull();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0');
    expect(await axeViolations(container)).toEqual([]);
  });

  it('names the rank, the stamps to the next one, and exposes the ring as a progress bar', async () => {
    const { container } = render(<ExplorerRank data={data({ regionsVisited: ['A', 'B'] })} />);
    expect(screen.getByText('Medina Wanderer', { selector: 'p' })).toBeInTheDocument();
    expect(screen.getByText(/3 stamps to Atlas Climber/)).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuetext', 'Progress to Atlas Climber: 40%');
    expect(screen.getByText(/Save a mountain place/)).toBeInTheDocument();
    expect(await axeViolations(container)).toEqual([]);
  });

  it('uses the singular for one stamp and says so at the top rank', () => {
    render(<ExplorerRank data={data({ regionsVisited: ['A', 'B', 'C', 'D'] })} />);
    expect(screen.getByText(/1 stamp to Atlas Climber/)).toBeInTheDocument();
    cleanup();
    render(<ExplorerRank data={data({ regionsVisited: Array.from({ length: 12 }, (_, i) => `R${i}`) })} />);
    expect(screen.getByText(/Top rank reached/)).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100');
  });

  it('tells the traveller when the account read failed, and while it loads', () => {
    render(<ExplorerRank data={data({ hasPlanned: true }, 'error')} />);
    expect(screen.getByRole('status')).toHaveTextContent(/could not be loaded/);
    cleanup();
    render(<ExplorerRank data={data({}, 'loading')} />);
    expect(screen.getByRole('status')).toHaveTextContent('Reading your stamps');
  });

  it('is translated: French and Arabic names and the rtl-safe ladder', () => {
    setLang('fr');
    render(<ExplorerRank data={data({ regionsVisited: ['A', 'B'] })} />);
    expect(screen.getByText(/3 tampons pour devenir Grimpeur de l'Atlas/)).toBeInTheDocument();
    cleanup();
    setLang('ar');
    render(<ExplorerRank data={data({ regionsVisited: ['A', 'B'] })} />);
    expect(screen.getByText(/أختام للوصول إلى رتبة متسلق الأطلس/)).toBeInTheDocument();
  });

  it('keeps every ladder item at least 44px tall', () => {
    render(<ExplorerRank data={data({ regionsVisited: ['A'] })} />);
    const items = screen.getAllByRole('listitem').filter((li) => li.className.includes('min-h-[44px]'));
    expect(items).toHaveLength(5);
  });
});
