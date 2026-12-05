import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { PolicyGroupsPanel } from '../components/business/PolicyGroupsPanel';
import { BusinessHub } from '../components/business/BusinessHub';
import { parseCategories, policyApi } from '../services/businessService';
import { axeViolations } from './axeHelper';
import type { User } from '../types';

vi.mock('../services/telemetry', () => ({ reportError: vi.fn(), track: vi.fn() }));
vi.mock('../services/supabaseClient', () => ({ supabase: {}, unwrap: (r: any) => r.data }));

const manager: User = { id: 't1', email: 't@x.ma', name: 'Tara', role: 'travel_manager', companyId: 'co1' };
const staff: User = { id: 'e1', email: 'e@x.ma', name: 'Eve', role: 'employee', companyId: 'co1' };

beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(policyApi, 'listGroups').mockResolvedValue([
    { id: 'g1', name: 'Executives', maxHotelPricePerNight: 2000, maxFlightPrice: 9000, allowedCategories: [] },
  ]);
  vi.spyOn(policyApi, 'listMembers').mockResolvedValue([{ id: 'x1', name: 'Xavier', email: null, policyGroupId: null }]);
  vi.spyOn(policyApi, 'listBlocked').mockResolvedValue([{ id: 'b1', name: 'Hotel Atlas Noisy', reason: 'Safety complaints' }]);
});

describe('parseCategories (MSJ-219)', () => {
  it('trims, drops blanks and duplicates', () => {
    expect(parseCategories('Hotel, Meals , ,Transport,Hotel')).toEqual(['Hotel', 'Meals', 'Transport']);
    expect(parseCategories('')).toEqual([]);
  });
});

describe('PolicyGroupsPanel (MSJ-219)', () => {
  it('a travel manager creates a group; the button stays disabled until the limits are valid', async () => {
    const create = vi.spyOn(policyApi, 'createGroup').mockResolvedValue(
      { id: 'g2', name: 'Staff', maxHotelPricePerNight: 800, maxFlightPrice: 3000, allowedCategories: ['Hotel'] });
    render(<PolicyGroupsPanel user={manager} />);
    await screen.findByText('Xavier');
    const submit = screen.getByRole('button', { name: 'New group' });
    expect(submit).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Name', { selector: 'input[placeholder="e.g. Executives"]' }), { target: { value: 'Staff' } });
    fireEvent.change(screen.getByLabelText('Hotel, per night (MAD)'), { target: { value: '-5' } });
    fireEvent.change(screen.getByLabelText('Flight (MAD)'), { target: { value: '3000' } });
    expect(screen.getByText('Enter limits of 0 or more.')).toBeInTheDocument();
    expect(submit).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Hotel, per night (MAD)'), { target: { value: '800' } });
    fireEvent.change(screen.getByLabelText(/Allowed categories/), { target: { value: 'Hotel' } });
    fireEvent.click(submit);
    await waitFor(() => expect(create).toHaveBeenCalledWith('co1', { name: 'Staff', maxHotelPricePerNight: 800, maxFlightPrice: 3000, allowedCategories: ['Hotel'] }));
    expect(await screen.findByRole('status')).toHaveTextContent('Group "Staff" created.');
  });

  it('assigning a member confirms who follows which policy', async () => {
    const assign = vi.spyOn(policyApi, 'assignGroup').mockResolvedValue();
    render(<PolicyGroupsPanel user={manager} />);
    await screen.findByText('Xavier');
    const row = screen.getByText('Xavier').closest('li')!;
    fireEvent.change(screen.getByLabelText('Xavier'), { target: { value: 'g1' } });
    await waitFor(() => expect(assign).toHaveBeenCalledWith('x1', 'g1'));
    expect(await screen.findByText('Xavier now follows: Executives.')).toBeInTheDocument();
  });

  it('unblocking asks first and names the place', async () => {
    const remove = vi.spyOn(policyApi, 'removeBlocked').mockResolvedValue();
    render(<PolicyGroupsPanel user={manager} />);
    await screen.findByText('Hotel Atlas Noisy');
    fireEvent.click(screen.getByRole('button', { name: 'Unblock' }));
    expect(remove).not.toHaveBeenCalled();
    const ask = screen.getByRole('group', { name: 'Unblock "Hotel Atlas Noisy"?' });
    fireEvent.click(within(ask).getByRole('button', { name: 'Unblock' }));
    await waitFor(() => expect(remove).toHaveBeenCalledWith('b1'));
    expect(await screen.findByText('"Hotel Atlas Noisy" is no longer blocked.')).toBeInTheDocument();
  });

  it('staff see the rules and the blocked places, read-only, with the reason why', async () => {
    render(<PolicyGroupsPanel user={staff} />);
    await screen.findByText('Hotel Atlas Noisy');
    expect(screen.getByText(/Only travel or finance managers can change this/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'New group' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Unblock' })).toBeNull();
    expect(policyApi.listMembers).not.toHaveBeenCalled();
  });

  it('has no axe violations', async () => {
    const { container } = render(<PolicyGroupsPanel user={manager} />);
    await screen.findByText('Xavier');
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe('BusinessHub (MSJ-217)', () => {
  it('lists tools with who they are for, opens one, and offers the way back', async () => {
    render(<BusinessHub user={manager} />);
    const card = screen.getByRole('button', { name: /Policy groups and blocked places/ });
    expect(card).not.toHaveTextContent('For everyone'); // only restricted tools carry a label
    expect(screen.queryByText('For everyone')).toBeNull();
    expect(screen.queryByRole('button', { name: /Spend dashboard and reports/ })).toBeNull(); // finance only
    fireEvent.click(card);
    expect(await screen.findByRole('heading', { name: 'Policy groups and blocked places' })).toHaveFocus();
    fireEvent.click(screen.getByRole('button', { name: 'All company tools' }));
    expect(screen.getByRole('heading', { name: 'Company tools' })).toHaveFocus();
  });

  it('explains what to do without a company, and asks guests to sign in', () => {
    const { rerender } = render(<BusinessHub user={{ ...staff, companyId: undefined }} />);
    expect(screen.getByText(/Join or create a company/)).toBeInTheDocument();
    rerender(<BusinessHub user={{ ...staff, id: 'guest' }} />);
    expect(screen.getByText('Sign in to use the company tools.')).toBeInTheDocument();
  });

  it('has no axe violations', async () => {
    const { container } = render(<BusinessHub user={manager} />);
    expect(await axeViolations(container)).toEqual([]);
  });
});
