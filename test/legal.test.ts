import { describe, it, expect } from 'vitest';
import { hasLegalIdentity, legalIdentityLine, LEGAL } from '../config/legal';

describe('legal identity (MSJ-159)', () => {
  it('shows nothing while the company details are empty', () => {
    expect(LEGAL.companyName).toBe('');
    expect(hasLegalIdentity()).toBe(false);
  });
  it('builds one line from the parts that are filled in', () => {
    const e = { ...LEGAL, companyName: 'Example', legalForm: 'SARL', rcNumber: '123', iceNumber: '', address: 'Rabat' };
    expect(hasLegalIdentity(e)).toBe(true);
    expect(legalIdentityLine(e)).toBe('Example SARL · RC 123 · Rabat');
  });
  it('contact addresses are the support and privacy mailboxes', () => {
    expect(LEGAL.supportEmail).toBe('support@moroccoaitour.com');
    expect(LEGAL.privacyEmail).toBe('privacy@moroccoaitour.com');
  });
});
