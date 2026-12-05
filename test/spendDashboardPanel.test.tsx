import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { SpendDashboardPanel } from '../components/business/SpendDashboardPanel';
import { spendApi, toDashboard } from '../services/businessService';
import { axeViolations } from './axeHelper';
import type { User } from '../types';

vi.mock('../services/telemetry', () => ({ reportError: vi.fn(), track: vi.fn() }));
vi.mock('../services/supabaseClient', () => ({ supabase: {}, unwrap: (r: any) => r.data }));
vi.mock('../services/dataService', () => ({ dataService: { getExpenses: vi.fn(async () => []) } }));

const finance: User = { id: 'f1', email: 'f@x.ma', name: 'Fiona', role: 'finance_manager', companyId: 'co1' };
// Same shape as public.spend_dashboard returns (see cost_centres_msj222_test.sql).
const sql = { total: 2000, claims: 3, compliance_rate: 67, other_currencies: { EUR: 1 },
  by_category: [{ key: 'Hotel', total: 1200 }, { key: 'Transport', total: 500 }, { key: 'Meals', total: 300 }],
  by_cost_centre: [{ key: 'PRJ-042 · Riad launch', total: 1200 }], top_spenders: [{ key: 'Eve', total: 1500 }],
  by_month: [{ key: '2026-10', total: 300 }, { key: '2026-11', total: 1700 }] };

beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(spendApi, 'dashboard').mockResolvedValue(toDashboard(sql));
  vi.spyOn(spendApi, 'listCostCentres').mockResolvedValue([{ id: 'cc1', code: 'PRJ-042', name: 'Riad launch', kind: 'project', active: true }]);
  vi.spyOn(spendApi, 'listSchedules').mockResolvedValue([]);
});

describe('SpendDashboardPanel (MSJ-222)', () => {
  it('shows the SQL figures as they are, keeps other currencies apart, and offers a table', async () => {
    render(<SpendDashboardPanel user={finance} />);
    expect(await screen.findByText(/MAD\s?2,000\.00/)).toBeInTheDocument();
    expect(screen.getByText('67%')).toBeInTheDocument();
    expect(screen.getByText(/Not included: 1 × EUR/)).toBeInTheDocument();
    const table = screen.getByRole('table', { name: 'By cost centre or project' });
    expect(within(table).getByText('PRJ-042 · Riad launch')).toBeInTheDocument();
  });

  it('a new period reloads the figures for those dates', async () => {
    render(<SpendDashboardPanel user={finance} />);
    await screen.findByText('67%');
    fireEvent.change(screen.getAllByLabelText('From')[0], { target: { value: '2026-11-01' } });
    fireEvent.change(screen.getAllByLabelText('To')[0], { target: { value: '2026-11-30' } });
    fireEvent.click(screen.getByRole('button', { name: 'Show' }));
    await waitFor(() => expect(spendApi.dashboard).toHaveBeenLastCalledWith('2026-11-01', '2026-11-30'));
  });

  it('cost centre codes are checked before saving; archiving keeps history', async () => {
    const add = vi.spyOn(spendApi, 'addCostCentre').mockResolvedValue({ id: 'cc2', code: '6125-SALES', name: 'Sales', kind: 'cost_centre', active: true });
    const setActive = vi.spyOn(spendApi, 'setCostCentreActive').mockResolvedValue();
    render(<SpendDashboardPanel user={finance} />);
    await screen.findByText('PRJ-042', { selector: 'span' });
    fireEvent.change(screen.getByLabelText(/ERP code/), { target: { value: '61 25;' } });
    expect(screen.getByText('Use letters, digits and . _ / - only.')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/ERP code/), { target: { value: '6125-SALES' } });
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Sales' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    await waitFor(() => expect(add).toHaveBeenCalledWith('co1', { code: '6125-SALES', name: 'Sales', kind: 'cost_centre' }));
    fireEvent.click(screen.getAllByRole('button', { name: 'Archive' })[0]);
    await waitFor(() => expect(setActive).toHaveBeenCalled());
  });

  it('schedules a report only to a valid address and says it is not sent yet', async () => {
    vi.spyOn(spendApi, 'addSchedule').mockResolvedValue({ id: 's1', frequency: 'weekly', recipientEmail: 'finance@acme.ma', lastSentAt: null });
    render(<SpendDashboardPanel user={finance} />);
    await screen.findByText('67%');
    const email = screen.getByLabelText('Send to');
    fireEvent.change(email, { target: { value: 'nope' } });
    expect(screen.getByRole('button', { name: 'Schedule' })).toBeDisabled();
    fireEvent.change(email, { target: { value: 'finance@acme.ma' } });
    fireEvent.click(screen.getByRole('button', { name: 'Schedule' }));
    expect(await screen.findByText('Report scheduled for finance@acme.ma.')).toBeInTheDocument();
    expect(screen.getByText(/Not sent yet: it goes out at the next server run/)).toBeInTheDocument();
  });

  it('has no axe violations', async () => {
    const { container } = render(<SpendDashboardPanel user={finance} />);
    await screen.findByText('67%');
    expect(await axeViolations(container)).toEqual([]);
  });
});
