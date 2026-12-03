import { describe, expect, it } from 'vitest';
import { AI_ENABLED, aiGate, siteDescription } from '../services/brand';

describe('AI flag (MSJ-181)', () => {
  it('shows only the sentence that matches the flag', () => {
    expect(aiGate('plain')).toBe('plain');
    expect(aiGate('[ai-off] off text')).toBe(AI_ENABLED ? null : 'off text');
    expect(aiGate('[ai-on] on text')).toBe(AI_ENABLED ? 'on text' : null);
  });
  it('never claims an AI assistant while the AI is off', () => {
    const d = siteDescription(40);
    expect(d).toContain('40 destinations');
    if (!AI_ENABLED) expect(d).not.toMatch(/AI assistant/i);
  });
});
