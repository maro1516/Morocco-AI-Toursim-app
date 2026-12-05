import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, cleanup, fireEvent, within } from '@testing-library/react';
import { ExplorerQuests } from '../components/ExplorerQuests';
import { explorerRank, type ExplorerInput } from '../services/explorer';
import type { ExplorerData } from '../hooks/useExplorerData';
import { setLang } from '../services/i18n';
import { axeViolations } from './axeHelper';

vi.mock('../services/cityService', () => ({
  useCities: () => [
    { id: 'chf-03', name: 'Chefchaouen' }, { id: 'fes-02', name: 'Fès' }, { id: 'mek-11', name: 'Meknès' },
    { id: 'rab-06', name: 'Rabat' }, { id: 'mar-01', name: 'Marrakech' }, { id: 'ess-05', name: 'Essaouira' },
    { id: 'iml-19', name: 'Imlil & Toubkal' },
  ],
}));

const base: ExplorerInput = { regionsVisited: [], totalRegions: 12, placeIds: [], hasPlanned: false, hasSaharaPack: false };
const data = (o: Partial<ExplorerInput> = {}, status: ExplorerData['status'] = 'ready', citiesReady = true): ExplorerData => {
  const input = { ...base, ...o };
  return { stamps: [], placeIds: input.placeIds, input, rank: explorerRank(input), status, citiesReady };
};

afterEach(() => { cleanup(); setLang('en'); });

describe('MSJ-356 ExplorerQuests', () => {
  it('shows five quests with a progress bar and a 44px+ button each, and passes axe', async () => {
    const { container } = render(<ExplorerQuests data={data()} />);
    expect(screen.getAllByRole('progressbar')).toHaveLength(5);
    expect(screen.getByText('0 of 5 quests complete')).toBeInTheDocument();
    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(5);
    links.forEach((a) => expect(a.className).toContain('min-h-[44px]'));
    expect(await axeViolations(container)).toEqual([]);
  });

  it('links each quest to the place that advances it, Sahara Mode for the dunes', () => {
    render(<ExplorerQuests data={data({ placeIds: ['fes-02'] })} />);
    expect(screen.getByRole('link', { name: 'Explore Chefchaouen' })).toHaveAttribute('href', '/destinations/chefchaouen');
    expect(screen.getByRole('link', { name: 'Explore Meknès' })).toHaveAttribute('href', '/destinations/meknes');
    expect(screen.getByRole('link', { name: 'Explore Essaouira' })).toHaveAttribute('href', '/destinations/essaouira');
    expect(screen.getByRole('link', { name: 'Explore Imlil & Toubkal' })).toHaveAttribute('href', '/destinations/imlil-toubkal');
    expect(screen.getByRole('link', { name: 'Open Sahara Mode' })).toHaveAttribute('href', '/sahara');
  });

  it('navigates in the app without a reload when the link is pressed', () => {
    const pop = vi.fn();
    window.addEventListener('popstate', pop);
    render(<ExplorerQuests data={data()} />);
    fireEvent.click(screen.getByRole('link', { name: 'Open Sahara Mode' }));
    expect(window.location.pathname).toBe('/sahara');
    expect(pop).toHaveBeenCalled();
    window.removeEventListener('popstate', pop);
    window.history.pushState(null, '', '/');
  });

  it('shows progress text and the imperial steps, and a completed state without a button', async () => {
    const { container } = render(<ExplorerQuests data={data({ placeIds: ['fes-02', 'rab-06', 'chf-03'], hasSaharaPack: true })} />);
    const imperial = screen.getByRole('heading', { name: 'Imperial Cities' }).closest('li')!;
    expect(within(imperial).getByText('2 of 4')).toBeInTheDocument();
    expect(within(imperial).getByRole('progressbar')).toHaveAttribute('aria-valuenow', '2');
    const step = (n: string) => within(imperial).getAllByRole('listitem').find((x) => x.textContent?.startsWith(n))!;
    expect(step('Fès').textContent).toBe('Fès: saved');
    expect(step('Meknès').textContent).toBe('Meknès: not yet saved');
    const pearl = screen.getByRole('heading', { name: 'The Blue Pearl' }).closest('li')!;
    expect(within(pearl).getByText('Quest complete')).toBeInTheDocument();
    expect(within(pearl).queryByRole('link')).toBeNull();
    expect(screen.getByText('2 of 5 quests complete')).toBeInTheDocument();
    expect(await axeViolations(container)).toEqual([]);
  });

  it('has loading and error states', () => {
    render(<ExplorerQuests data={data({}, 'loading')} />);
    expect(screen.getByRole('status')).toHaveTextContent('Reading your quests');
    expect(screen.queryAllByRole('progressbar')).toHaveLength(0);
    cleanup();
    render(<ExplorerQuests data={data({ hasPlanned: true }, 'error')} />);
    expect(screen.getByRole('status')).toHaveTextContent(/could not be loaded/);
    expect(screen.getAllByRole('progressbar')).toHaveLength(5);
  });

  it('is translated in French and Arabic (axe clean)', async () => {
    setLang('fr');
    render(<ExplorerQuests data={data({ placeIds: ['fes-02'] })} />);
    expect(screen.getByText('Villes impériales')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Découvrir Chefchaouen' })).toBeInTheDocument();
    cleanup();
    setLang('ar');
    const { container } = render(<ExplorerQuests data={data({ placeIds: ['fes-02'] })} />);
    expect(screen.getByText('المدن الإمبراطورية')).toBeInTheDocument();
    expect(screen.getByText('1 من 4')).toBeInTheDocument();
    expect(await axeViolations(container)).toEqual([]);
  });
});
