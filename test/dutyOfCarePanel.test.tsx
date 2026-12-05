import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { DutyOfCarePanel } from '../components/business/DutyOfCarePanel';
import { dutyApi, groupByCity } from '../services/businessService';
import advisories from '../data/advisories.json';
import { axeViolations } from './axeHelper';
import type { User } from '../types';

vi.mock('../services/telemetry', () => ({ reportError: vi.fn(), track: vi.fn() }));
vi.mock('../services/supabaseClient', () => ({ supabase: {}, unwrap: (r: any) => r.data }));
vi.mock('../services/cityService', () => ({ useCities: () => [] }));

const manager: User = { id: 't1', email: 't@x.ma', name: 'Tara', role: 'travel_manager', companyId: 'co1' };
const staff: User = { id: 'e1', email: 'e@x.ma', name: 'Eve', role: 'employee', companyId: 'co1' };
const trip = (o: Record<string, string>) => ({ tripId: o.id, userId: 'u', traveller: o.who, country: 'Morocco', city: o.city, start: '2026-12-08', end: '2026-12-10' });

beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(dutyApi, 'travellers').mockResolvedValue([trip({ id: '1', who: 'Eve', city: 'Casablanca' }), trip({ id: '2', who: 'Xena', city: 'Fes' }), trip({ id: '3', who: 'Sam', city: 'Casablanca' })]);
  vi.spyOn(dutyApi, 'getOptOut').mockResolvedValue(false);
});

describe('groupByCity (MSJ-225)', () => {
  it('groups trips by city, busiest first', () => {
    const g = groupByCity([trip({ id: '1', who: 'A', city: 'Fes' }), trip({ id: '2', who: 'B', city: ' casablanca' }), trip({ id: '3', who: 'C', city: 'Casablanca' })]);
    expect(g.map((x) => [x.city.toLowerCase(), x.trips.length])).toEqual([['casablanca', 2], ['fes', 1]]);
  });
});

describe('DutyOfCarePanel (MSJ-225)', () => {
  it('managers see who travels where, by city, with an accessible map label', async () => {
    render(<DutyOfCarePanel user={manager} />);
    expect(await screen.findByText(/Casablanca, Morocco/)).toHaveTextContent('2 people');
    expect(screen.getByText((_, el) => el?.tagName === 'LI' && el.textContent === 'Eve · 2026-12-08 → 2026-12-10')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /Map of Morocco/ })).toBeInTheDocument();
    expect(screen.getByText(/There is no live location tracking/)).toBeInTheDocument();
  });

  it('employees get no traveller list, but emergency numbers to tap and official advice', async () => {
    render(<DutyOfCarePanel user={staff} />);
    await screen.findByRole('checkbox');
    expect(dutyApi.travellers).not.toHaveBeenCalled();
    expect(screen.getByRole('link', { name: /Emergency from a mobile phone/ })).toHaveAttribute('href', 'tel:112');
    for (const l of advisories.links) expect(screen.getByRole('link', { name: (n) => n.startsWith(l.publisher) })).toHaveAttribute('href', l.url);
  });

  it('advisory links are official government sites only', () => {
    expect(advisories.links.map((l) => new URL(l.url).hostname)).toEqual(['www.gov.uk', 'travel.state.gov', 'www.diplomatie.gouv.fr']);
  });

  it('a traveller can hide their trips, and is told so', async () => {
    const set = vi.spyOn(dutyApi, 'setOptOut').mockResolvedValue();
    render(<DutyOfCarePanel user={staff} />);
    const box = await screen.findByRole('checkbox', { name: /Show my work trips/ });
    expect(box).toBeChecked();
    fireEvent.click(box);
    await waitFor(() => expect(set).toHaveBeenCalledWith(true));
    expect(await screen.findByText('Your trips are hidden from the duty-of-care list.')).toBeInTheDocument();
  });

  it('has no axe violations (manager view)', async () => {
    const { container } = render(<DutyOfCarePanel user={manager} />);
    await screen.findByText(/Casablanca, Morocco/);
    expect(await axeViolations(container)).toEqual([]);
  });
});
