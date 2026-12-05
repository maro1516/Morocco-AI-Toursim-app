import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { SecurityPanel } from '../components/business/SecurityPanel';
import { MfaChallenge } from '../components/business/MfaChallenge';
import { mfa, codeLooksValid, cleanCode } from '../services/mfa';
import { axeViolations } from './axeHelper';
import type { User } from '../types';

vi.mock('../services/telemetry', () => ({ reportError: vi.fn(), track: vi.fn() }));
vi.mock('../services/supabaseClient', () => ({ supabase: {}, unwrap: (r: any) => r.data }));

const owner: User = { id: 'a1', email: 'm.chaabani@enim.ac.ma', name: 'Marouane', role: 'super_admin', roles: ['super_admin', 'admin'] };
const finance: User = { id: 'f1', email: 'f@x.ma', name: 'Fiona', role: 'finance_manager', companyId: 'co1' };

beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(mfa, 'factors').mockResolvedValue([]);
  vi.spyOn(mfa, 'status').mockResolvedValue({ required: false, aal2: false, privileged: true });
});

describe('codes (MSJ-226)', () => {
  it('accepts 6 digits, spaces allowed while typing', () => {
    expect(codeLooksValid('123 456')).toBe(true);
    expect(cleanCode('123 456')).toBe('123456');
    expect(codeLooksValid('12345')).toBe(false);
    expect(codeLooksValid('12a456')).toBe(false);
  });
});

describe('SecurityPanel (MSJ-226)', () => {
  it('sets up an authenticator: QR + key, then a 6-digit code confirms it', async () => {
    vi.spyOn(mfa, 'enroll').mockResolvedValue({ factorId: 'fa1', qrCode: 'data:image/svg+xml;utf8,<svg/>', secret: 'JBSWY3DPEHPK3PXP' });
    const verify = vi.spyOn(mfa, 'verify').mockResolvedValue();
    render(<SecurityPanel user={finance} />);
    expect(await screen.findByText('Two-step sign-in is off for your account.')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Name for this device'), { target: { value: 'My phone' } });
    fireEvent.click(screen.getByRole('button', { name: 'Start set-up' }));
    expect(await screen.findByRole('img', { name: /QR code/ })).toBeInTheDocument();
    expect(screen.getByText('JBSWY3DPEHPK3PXP')).toBeInTheDocument();
    const confirm = screen.getByRole('button', { name: 'Confirm' });
    fireEvent.change(screen.getByLabelText('6-digit code from the app'), { target: { value: '12' } });
    expect(screen.getByText('Enter the 6 digits shown in your app.')).toBeInTheDocument();
    expect(confirm).toBeDisabled();
    fireEvent.change(screen.getByLabelText('6-digit code from the app'), { target: { value: '123 456' } });
    fireEvent.click(confirm);
    await waitFor(() => expect(verify).toHaveBeenCalledWith('fa1', '123 456'));
    expect(await screen.findByText(/Done\. From now on you will enter a code/)).toBeInTheDocument();
  });

  it('admins cannot require it before their own session passed the second step', async () => {
    render(<SecurityPanel user={owner} />);
    expect(await screen.findByRole('button', { name: 'Require it' })).toBeDisabled();
  });

  it('admins with the second step can require it', async () => {
    vi.spyOn(mfa, 'status').mockResolvedValue({ required: false, aal2: true, privileged: true });
    const set = vi.spyOn(mfa, 'setEnforcement').mockResolvedValue();
    render(<SecurityPanel user={owner} />);
    const btn = await screen.findByRole('button', { name: 'Require it' });
    await waitFor(() => expect(btn).toBeEnabled());
    fireEvent.click(btn);
    await waitFor(() => expect(set).toHaveBeenCalledWith(true));
  });

  it('tells a finance manager what is needed when the company requires it', async () => {
    vi.spyOn(mfa, 'status').mockResolvedValue({ required: true, aal2: false, privileged: true });
    render(<SecurityPanel user={finance} />);
    expect(await screen.findByRole('alert')).toHaveTextContent(/requires a second step for finance and admin work/);
  });

  it('has no axe violations', async () => {
    const { container } = render(<SecurityPanel user={owner} />);
    await screen.findByRole('button', { name: 'Require it' });
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe('MfaChallenge (MSJ-226)', () => {
  it('asks for the code only when the session can be raised to aal2', async () => {
    vi.spyOn(mfa, 'level').mockResolvedValue({ current: 'aal1', next: 'aal2' });
    vi.spyOn(mfa, 'factors').mockResolvedValue([{ id: 'fa1', name: 'Phone', status: 'verified', createdAt: '' }]);
    const verify = vi.spyOn(mfa, 'verify').mockResolvedValue();
    const done = vi.fn();
    render(<MfaChallenge userId="u1" onDone={done} />);
    const dialog = await screen.findByRole('dialog', { name: 'Enter your sign-in code' });
    expect(screen.getByLabelText('6-digit code from the app')).toHaveFocus();
    fireEvent.change(screen.getByLabelText('6-digit code from the app'), { target: { value: '654321' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    await waitFor(() => expect(verify).toHaveBeenCalledWith('fa1', '654321'));
    expect(done).toHaveBeenCalledWith('Signed in with your second step.');
    expect(dialog).not.toBeInTheDocument();
  });

  it('stays hidden for accounts without a device, and for visitors', async () => {
    vi.spyOn(mfa, 'level').mockResolvedValue({ current: 'aal1', next: 'aal1' });
    const { rerender } = render(<MfaChallenge userId="u1" />);
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByRole('dialog')).toBeNull();
    rerender(<MfaChallenge userId={null} />);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
