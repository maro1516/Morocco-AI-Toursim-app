// MSJ-332: public contact form (/faq and the help chat). submit_lead is the only write; the database
// routes the lead, sets the SLA and enforces the abuse limit, and the form says so when it is hit.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { supabaseMock } from './supabaseMock';
import { axeViolations } from './axeHelper';

vi.mock('../services/supabaseClient', async () => (await import('./supabaseMock')).supabaseClientModule);

import { ContactForm } from '../components/ContactForm';
import { submitArgs, leadError } from '../services/leads';
import { setLang } from '../services/i18n';

const fill = (label: RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe('ContactForm (MSJ-332)', () => {
  beforeEach(() => {
    setLang('en');
    supabaseMock.rpc.mockReset();
    supabaseMock.rpc.mockImplementation(() => Promise.resolve({ data: 'lead-1', error: null }) as never);
  });

  it('calls submit_lead with the sender type, message and contact, then thanks the sender', async () => {
    render(<ContactForm />);
    fireEvent.click(screen.getByLabelText(/A business/));
    fill(/Your message/, '  We run a riad in Fès and would like to list it.  ');
    fill(/^Email$/, ' Owner@Riad.ma ');
    fill(/Your name/, 'Samira');
    fireEvent.click(screen.getByRole('button', { name: /Send message/ }));

    await screen.findByText(/Your message has reached our team/);
    expect(supabaseMock.rpc).toHaveBeenCalledTimes(1);
    expect(supabaseMock.rpc).toHaveBeenCalledWith('submit_lead', {
      p_sender: 'b2b',
      p_message: 'We run a riad in Fès and would like to list it.',
      p_email: 'Owner@Riad.ma',
      p_phone: null,
      p_name: 'Samira',
      p_locale: 'en',
      p_path: '/',
    });
  });

  it('maps the three choices to the sender types the database routes on', () => {
    const base = { message: 'Hi', email: 'a@b.ma', lang: 'fr' as const };
    expect(submitArgs({ ...base, sender: 'traveller' }).p_sender).toBe('tourist');
    expect(submitArgs({ ...base, sender: 'business' }).p_sender).toBe('b2b');
    expect(submitArgs({ ...base, sender: 'data' }).p_sender).toBe('data_request');
    expect(submitArgs({ ...base, sender: 'data' }).p_locale).toBe('fr');
    // The leads table accepts en, fr and ar only.
    expect(submitArgs({ ...base, sender: 'traveller', lang: 'es' }).p_locale).toBeNull();
  });

  it('shows the rate-limit message when the database refuses with "Too many messages"', async () => {
    supabaseMock.rpc.mockImplementation(() => Promise.resolve({ data: null, error: { message: 'Too many messages, try again later', code: 'P0001' } }) as never);
    render(<ContactForm />);
    fill(/Your message/, 'Hello again');
    fill(/^Phone$/, '+212 600 000 000');
    fireEvent.click(screen.getByRole('button', { name: /Send message/ }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toMatch(/Too many messages were sent from this contact/);
    expect(alert.textContent).toMatch(/support@moroccoaitour\.com/);
    expect(screen.queryByText(/Your message has reached our team/)).toBeNull();
  });

  it('asks for an email or a phone before calling the database', async () => {
    render(<ContactForm />);
    fill(/Your message/, 'Where do I meet the guide?');
    fireEvent.click(screen.getByRole('button', { name: /Send message/ }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/Give an email or a phone number/);
    expect(supabaseMock.rpc).not.toHaveBeenCalled();
  });

  it('classifies database errors', () => {
    expect(leadError({ message: 'Too many messages, try again later', code: 'P0001' }).code).toBe('rateLimited');
    expect(leadError({ message: 'Give an email or a phone number', code: '22023' }).code).toBe('contactNeeded');
    expect(leadError({ message: 'new row violates check constraint "leads_email_check"', code: '23514' }).code).toBe('invalid');
    expect(leadError({ message: 'Could not find the function public.submit_lead', code: 'PGRST202' }).code).toBe('unavailable');
    expect(leadError({ message: 'Lead not found', code: 'P0002' }).code).toBe('forbidden');
  });

  it('speaks French and Arabic', () => {
    setLang('fr');
    const { unmount } = render(<ContactForm />);
    expect(screen.getByRole('button', { name: /Envoyer le message/ })).toBeDefined();
    unmount();
    setLang('ar');
    render(<ContactForm />);
    expect(screen.getByRole('button', { name: /إرسال الرسالة/ })).toBeDefined();
    setLang('en');
  });

  it('has labelled fields and named buttons (axe)', async () => {
    const { container } = render(<ContactForm />);
    expect(await axeViolations(container)).toEqual([]);
    await waitFor(() => expect(screen.getByRole('group', { name: /I am writing as/ })).toBeDefined());
  });
});
