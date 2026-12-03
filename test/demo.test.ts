import { describe, expect, it } from 'vitest';
import { getDemoRole, isDemo, setDemoRole, DemoWriteBlocked } from '../services/demo';

describe('demo profiles', () => {
  it('switches on and off, and remembers the profile for the tab', () => {
    setDemoRole('finance_manager');
    expect(isDemo()).toBe(true);
    expect(getDemoRole()).toBe('finance_manager');
    expect(sessionStorage.getItem('mat_demo_role_v1')).toBe('finance_manager');
    setDemoRole(null);
    expect(isDemo()).toBe(false);
    expect(sessionStorage.getItem('mat_demo_role_v1')).toBeNull();
  });
  it('blocks writes with a clear message', () => {
    expect(new DemoWriteBlocked().message).toMatch(/nothing is saved/);
  });
});
