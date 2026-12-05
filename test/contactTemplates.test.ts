import { describe, it, expect } from 'vitest';
import templates from '../data/contact-templates.json';

// MSJ-323: one template set per team and lead state, usable as lead_contacts.template_key.
const entries = Object.entries(templates).filter(([k]) => !k.startsWith('_')) as
  [string, { state: string; en: { subject: string; body: string }; fr: { subject: string; body: string } }][];

describe('contact templates (MSJ-323)', () => {
  it('every key fits the database check on template_key', () => {
    for (const [key] of entries) expect(key).toMatch(/^[a-z]+\.[a-z_]+$/);
  });
  it('covers each team and the states a lead goes through', () => {
    const keys = entries.map(([k]) => k);
    for (const team of ['commercial', 'guide'])
      for (const step of ['first_reply', 'follow_up', 'qualified', 'booked', 'lost'])
        expect(keys).toContain(`${team}.${step}`);
    expect(keys).toEqual(expect.arrayContaining(['privacy.acknowledge', 'founder.triage']));
  });
  it('has English and French subject and body, with the reference', () => {
    for (const [, t] of entries)
      for (const lang of ['en', 'fr'] as const) {
        expect(t[lang].subject.length).toBeGreaterThan(3);
        expect(t[lang].body).toContain('{name}');
        expect(t[lang].subject).toContain('{ref}');
      }
  });
  it('never quotes a price or an amount (bookings are requests until payments exist)', () => {
    const text = JSON.stringify(entries);
    expect(text).not.toMatch(/\b\d+\s?(MAD|DH|dirhams?|€|EUR|USD|\$)/i);
    expect(text).not.toMatch(/\b(pay now|checkout|total due|payer maintenant)\b/i);
  });
});
