import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { PerDiemPanel } from '../components/business/PerDiemPanel';
import { rateApi } from '../services/businessService';
import { axeViolations } from './axeHelper';
import type { User } from '../types';

vi.mock('../services/telemetry', () => ({ reportError: vi.fn(), track: vi.fn() }));
vi.mock('../services/supabaseClient', () => ({ supabase: {}, unwrap: (r: any) => r.data }));

const staff: User = { id: 'e1', email: 'e@x.ma', name: 'Eve', role: 'employee', companyId: 'co1' };
const finance: User = { id: 'f1', email: 'f@x.ma', name: 'Fiona', role: 'finance_manager', companyId: 'co1' };

beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(rateApi, 'listPerDiemRates').mockResolvedValue([
    { id: 'c', country: 'Morocco', city: 'Casablanca', dailyRate: 450, currency: 'MAD', source: 'Acme policy §4' },
  ]);
  vi.spyOn(rateApi, 'getMileageRate').mockResolvedValue({ rate: 2.5, currency: 'MAD', source: 'Acme policy §5' });
  vi.spyOn(rateApi, 'listMyTrips').mockResolvedValue([
    { id: 't1', userId: 'e1', country: 'Morocco', city: 'Casablanca', start: '2026-11-10', end: '2026-11-12', purpose: 'Client visit', perDiemExpenseId: null },
    { id: 't2', userId: 'e1', country: 'Morocco', city: 'Fes', start: '2026-11-20', end: '2026-11-20', purpose: '', perDiemExpenseId: null },
  ]);
});

describe('PerDiemPanel (MSJ-221)', () => {
  it('shows days × rate = total with the rate source, and claims in one tap', async () => {
    const claim = vi.spyOn(rateApi, 'claimPerDiem').mockResolvedValue('x1');
    render(<PerDiemPanel user={staff} />);
    expect(await screen.findByText(/3 days × MAD\s?450\.00 = MAD\s?1,350\.00/)).toBeInTheDocument();
    expect(screen.getByText(/Rate source: Acme policy §4/)).toBeInTheDocument();
    const buttons = screen.getAllByRole('button', { name: 'Claim per diem' });
    fireEvent.click(buttons[0]);
    await waitFor(() => expect(claim).toHaveBeenCalledWith('t1'));
    expect(await screen.findByText('Per diem for Casablanca sent for approval.')).toBeInTheDocument();
    expect(screen.getByText('Per diem claimed')).toBeInTheDocument();
  });

  it('never guesses a rate: a city without one says who must add it and cannot be claimed', async () => {
    render(<PerDiemPanel user={staff} />);
    expect(await screen.findByText(/No company rate for Fes yet/)).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Claim per diem' })[1]).toBeDisabled();
  });

  it('mileage: previews km × rate and validates the distance before sending', async () => {
    const claim = vi.spyOn(rateApi, 'claimMileage').mockResolvedValue('m1');
    render(<PerDiemPanel user={staff} />);
    const km = await screen.findByLabelText('Distance (km)');
    fireEvent.change(screen.getAllByLabelText('From')[1], { target: { value: 'Rabat' } });
    fireEvent.change(screen.getAllByLabelText('To')[1], { target: { value: 'Casablanca' } });
    fireEvent.change(km, { target: { value: '9000' } });
    expect(screen.getByText('Enter a distance between 0 and 5000 km.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Claim mileage' })).toBeDisabled();
    fireEvent.change(km, { target: { value: '87.36' } });
    expect(screen.getByText(/87\.4 km × MAD\s?2\.50\/km = MAD\s?218\.50/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Claim mileage' }));
    await waitFor(() => expect(claim).toHaveBeenCalledWith(87.36, 'Rabat', 'Casablanca', expect.any(String)));
  });

  it('a trip cannot end before it starts', async () => {
    render(<PerDiemPanel user={staff} />);
    await screen.findByText(/Client visit/);
    fireEvent.change(screen.getAllByLabelText('City')[0], { target: { value: 'Rabat' } });
    fireEvent.change(screen.getAllByLabelText('From')[0], { target: { value: '2026-12-10' } });
    fireEvent.change(screen.getAllByLabelText('To')[0], { target: { value: '2026-12-09' } });
    expect(screen.getByText('The trip must end on or after its first day.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add the trip' })).toBeDisabled();
  });

  it('only finance sees and edits the rates; a rate needs its source', async () => {
    const { unmount } = render(<PerDiemPanel user={staff} />);
    await screen.findByText(/Client visit/);
    expect(screen.queryByRole('heading', { name: 'Company rates' })).toBeNull();
    unmount();
    render(<PerDiemPanel user={finance} />);
    expect(await screen.findByRole('heading', { name: 'Company rates' })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Per day'), { target: { value: '300' } });
    const add = screen.getAllByRole('button', { name: 'Add a per diem rate' })[0];
    expect(add).toBeDisabled();
  });

  it('has no axe violations (finance view)', async () => {
    const { container } = render(<PerDiemPanel user={finance} />);
    await screen.findByRole('heading', { name: 'Company rates' });
    expect(await axeViolations(container)).toEqual([]);
  });
});
