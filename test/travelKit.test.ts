import { describe, it, expect, beforeEach } from 'vitest';
import { doseStatus, esimStatus, loadKit, saveKit, clearKit } from '../services/travelKit';

const today = new Date('2026-12-02T10:00:00');

describe('vaccination reminders', () => {
  it('classifies the next dose', () => {
    const v = { id: '1', name: 'Hepatitis A', date: '2026-01-10' };
    expect(doseStatus(v, today)).toBe('none');
    expect(doseStatus({ ...v, nextDue: '2026-11-30' }, today)).toBe('overdue');
    expect(doseStatus({ ...v, nextDue: '2026-12-02' }, today)).toBe('soon');
    expect(doseStatus({ ...v, nextDue: '2026-12-20' }, today)).toBe('soon');
    expect(doseStatus({ ...v, nextDue: '2027-06-01' }, today)).toBe('ok');
  });
});

describe('eSIM plans', () => {
  const e = { id: 'e', provider: 'P', plan: '10 GB', dataGb: 10, usedGb: 8.5, start: '2026-11-25', end: '2026-12-25' };
  it('computes data and days left', () => {
    expect(esimStatus(e, today)).toEqual({ leftGb: 1.5, usedPct: 85, daysLeft: 23, expired: false, notStarted: false, low: true });
  });
  it('flags expired and not-started plans', () => {
    expect(esimStatus({ ...e, end: '2026-12-01' }, today).expired).toBe(true);
    expect(esimStatus({ ...e, start: '2026-12-10' }, today).notStarted).toBe(true);
  });
});

describe('device storage', () => {
  beforeEach(() => clearKit());
  it('round-trips and ignores corrupt data', () => {
    expect(loadKit()).toEqual({ vaccinations: [], esims: [] });
    saveKit({ vaccinations: [{ id: '1', name: 'Typhoid', date: '2026-10-01' }], esims: [] });
    expect(loadKit().vaccinations).toHaveLength(1);
    localStorage.setItem('mat_travel_kit_v1', '{bad');
    expect(loadKit()).toEqual({ vaccinations: [], esims: [] });
  });
});
