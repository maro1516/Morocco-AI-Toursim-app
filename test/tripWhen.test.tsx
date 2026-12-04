import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { thisWeekend, nextWeek, sanitize, nights } from '../services/tripWhen';
import { WhenWho } from '../components/molecules/WhenWho';
import { project } from '../components/molecules/WhereToCard';

// Dates in local time; 2026-12-02 is a Wednesday.
const wed = new Date(2026, 11, 2, 10);
const sat = new Date(2026, 11, 5, 10);
const sun = new Date(2026, 11, 6, 10);

describe('trip dates (MSJ-258)', () => {
  it('this weekend and next week from any day', () => {
    expect(thisWeekend(wed)).toEqual({ start: '2026-12-05', end: '2026-12-06' });
    expect(thisWeekend(sat)).toEqual({ start: '2026-12-05', end: '2026-12-06' });
    expect(thisWeekend(sun)).toEqual({ start: '2026-12-06', end: '2026-12-06' });
    expect(nextWeek(wed)).toEqual({ start: '2026-12-07', end: '2026-12-13' });
    expect(nextWeek(sun)).toEqual({ start: '2026-12-07', end: '2026-12-13' });
  });

  it('drops past, reversed or malformed dates and clamps travellers', () => {
    expect(sanitize({ start: '2026-11-01', end: '2026-11-03', travellers: 3 }, wed)).toEqual({ start: '', end: '', travellers: 3 });
    expect(sanitize({ start: '2026-12-10', end: '2026-12-08', travellers: 2 }, wed).start).toBe('');
    expect(sanitize({ start: 'soon', end: '2026-12-08' }, wed).start).toBe('');
    expect(sanitize({ start: '2026-12-10', end: '2026-12-12', travellers: 40 }, wed)).toEqual({ start: '2026-12-10', end: '2026-12-12', travellers: 12 });
    expect(sanitize(null, wed).travellers).toBe(2);
    expect(nights({ start: '2026-12-10', end: '2026-12-12' })).toBe(2);
  });
});

describe('WhenWho', () => {
  beforeEach(() => localStorage.clear());

  it('picks this weekend, counts travellers and keeps them on the device', () => {
    render(<WhenWho />);
    fireEvent.click(screen.getByRole('button', { name: 'This weekend' }));
    expect(screen.getByRole('button', { name: 'This weekend' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'One more traveller' }));
    expect(screen.getByText('3 travellers')).toBeTruthy();
    const saved = JSON.parse(localStorage.getItem('mat:trip-when')!);
    expect(saved.travellers).toBe(3);
    expect(saved.start).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('never goes below one traveller', () => {
    render(<WhenWho />);
    const fewer = screen.getByRole('button', { name: 'One traveller fewer' });
    fireEvent.click(fewer);
    expect(screen.getByText('1 traveller')).toBeTruthy();
    expect((fewer as HTMLButtonElement).disabled).toBe(true);
  });
});

describe('Where to? card', () => {
  it('places Tangier north of Marrakech and Dakhla inside the box', () => {
    const tangier = project(35.76, -5.83), marrakech = project(31.63, -8.0), dakhla = project(23.68, -15.96);
    expect(tangier.y).toBeLessThan(marrakech.y);
    expect(dakhla.y).toBeGreaterThan(0);
    expect(dakhla.x).toBeGreaterThan(0);
  });
});
