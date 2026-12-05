import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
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

  it('on a phone, waits for the first scroll so the mood chips stay free (MSJ-329)', () => {
    setConsent('denied');
    const width = window.innerWidth;
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 390 });
    render(<OnboardingTips onStart={() => {}} />);
    expect(screen.queryByRole('dialog', { name: 'Pick your places' })).toBeNull();
    act(() => { Object.defineProperty(window, 'scrollY', { configurable: true, value: 400 }); window.dispatchEvent(new Event('scroll')); });
    expect(screen.getByRole('dialog', { name: 'Pick your places' })).toBeDefined();
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
  });
});
