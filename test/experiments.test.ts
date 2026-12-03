import { describe, expect, it } from 'vitest';
import { bucket, variantFor } from '../services/experiments';

const reg = { on: { active: true, variants: ['a', 'b'], goal: 'itinerary_generated' }, off: { active: false, variants: ['a', 'b'], goal: 'x' } };

describe('A/B framework (MSJ-79)', () => {
  it('is stable for a device and spreads devices across variants', () => {
    expect(variantFor('on', 'device-1', reg)).toBe(variantFor('on', 'device-1', reg));
    const counts = { a: 0, b: 0 } as Record<string, number>;
    for (let i = 0; i < 2000; i++) counts[variantFor('on', `d${i}`, reg)!]++;
    expect(counts.a).toBeGreaterThan(900);
    expect(counts.b).toBeGreaterThan(900);
  });
  it('shows the control when an experiment is off, nothing when unknown', () => {
    expect(variantFor('off', 'device-1', reg)).toBe('a');
    expect(variantFor('nope', 'device-1', reg)).toBeNull();
    expect(bucket('x', 3)).toBeLessThan(3);
  });
});
