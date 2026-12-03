import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';

const signIn = vi.fn();
const signUp = vi.fn();
const googleOn = vi.fn(async () => false);
vi.mock('../services/session', () => ({ signIn: (...a: unknown[]) => signIn(...a), signUp: (...a: unknown[]) => signUp(...a), signInWithGoogle: vi.fn(), isGoogleSignInEnabled: () => googleOn() }));
vi.mock('framer-motion', () => ({ motion: { div: ({ children, ...p }: any) => <div className={p.className}>{children}</div> } }));

import { AuthModal } from '../components/AuthModal';

describe('AuthModal', () => {
  beforeEach(() => { signIn.mockReset(); signUp.mockReset(); });

  it('shows a readable sign-in error and stays open', async () => {
    signIn.mockRejectedValue(new Error('Sign-in failed: Invalid login credentials'));
    const onClose = vi.fn();
    render(<AuthModal onClose={onClose} />);
    fireEvent.change(screen.getByPlaceholderText('Email Address'), { target: { value: 'a@b.ma' } });
    fireEvent.change(screen.getByPlaceholderText('Password'), { target: { value: 'secret123' } });
    fireEvent.click(screen.getByRole('button', { name: /Sign In/ }));
    await waitFor(() => expect(screen.getByText(/Invalid login credentials/)).toBeDefined());
    expect(onClose).not.toHaveBeenCalled();
  });

  it('after sign-up needing confirmation, explains the email and switches to sign-in', async () => {
    signUp.mockResolvedValue(true);
    render(<AuthModal onClose={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Sign Up' }));
    expect(screen.queryByRole('combobox')).toBeNull(); // no self-chosen role
    fireEvent.change(screen.getByPlaceholderText('Full Name'), { target: { value: 'Amina' } });
    fireEvent.change(screen.getByPlaceholderText('Email Address'), { target: { value: 'amina@example.ma' } });
    fireEvent.change(screen.getByPlaceholderText(/Password/), { target: { value: 'longpassword' } });
    fireEvent.click(screen.getByRole('button', { name: /Create Account/ }));
    await waitFor(() => expect(screen.getByText(/confirmation link to amina@example.ma/)).toBeDefined());
    expect(signUp).toHaveBeenCalledWith('amina@example.ma', 'longpassword', 'Amina');
    expect(screen.getByText('Welcome Back')).toBeDefined();
  });

  it('hides Google sign-in until the provider is enabled, then shows it', async () => {
    const { unmount } = render(<AuthModal onClose={vi.fn()} />);
    await waitFor(() => expect(googleOn).toHaveBeenCalled());
    expect(screen.queryByText('Sign in with Google')).toBeNull();
    unmount();
    googleOn.mockResolvedValueOnce(true);
    render(<AuthModal onClose={vi.fn()} />);
    expect(await screen.findByText('Sign in with Google')).toBeDefined();
  });
});
