import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { OnboardingTips } from '../components/OnboardingTips';
import { setConsent } from '../services/telemetry';

describe('OnboardingTips', () => {
  beforeEach(() => { localStorage.removeItem('mat_onboarded_v1'); });

  it('waits for the privacy choice, then walks through three steps', () => {
    const onStart = vi.fn();
    setConsent('denied');
    render(<OnboardingTips onStart={onStart} />);
    expect(screen.getByRole('dialog', { name: 'Pick your places' })).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByText('Get a day-by-day plan')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    fireEvent.click(screen.getByRole('button', { name: 'Plan my trip' }));
    expect(onStart).toHaveBeenCalled();
    expect(localStorage.getItem('mat_onboarded_v1')).toBe('1');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('skipping is remembered', () => {
    setConsent('denied');
    const { unmount } = render(<OnboardingTips onStart={() => {}} />);
    fireEvent.click(screen.getAllByRole('button', { name: 'Skip' })[0]);
    unmount();
    render(<OnboardingTips onStart={() => {}} />);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
