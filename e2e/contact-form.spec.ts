// MSJ-332: contact form journey on /faq and in the "Help & support" chat tab.
// The form is switched on where migration 033 is applied (feature `contact_form`: development and preprod),
// so this spec skips itself on a build without it (production today). submit_lead is answered by a stub
// here: the journey never writes a real lead, and the rate-limit message can be checked without sending 4 messages.
//   E2E_BASE=https://pp.moroccoaitour.com npx playwright test e2e/contact-form.spec.ts
//   or a local `npm run build:preprod && npx vite preview --port 4173` with E2E_BASE=http://localhost:4173
import { test, expect, type Page } from '@playwright/test';

async function returningVisitor(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem('mat_lang', 'en');
    localStorage.setItem('mat_consent_v1', 'denied');
    localStorage.setItem('mat_onboarded_v1', '1');
  });
}

/** Answers submit_lead with the given status and body; returns the request bodies it received. */
async function stubSubmitLead(page: Page, status: number, body: unknown) {
  const calls: Record<string, unknown>[] = [];
  await page.route('**/rest/v1/rpc/submit_lead', async (route) => {
    calls.push(JSON.parse(route.request().postData() ?? '{}'));
    await route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
  });
  return calls;
}

test.describe('contact form (MSJ-332)', () => {
  test.beforeEach(async ({ page }) => {
    await returningVisitor(page);
  });

  test('a traveller writes from /faq and the lead is sent with the right arguments', async ({ page }) => {
    const calls = await stubSubmitLead(page, 200, '00000000-0000-0000-0000-000000000001');
    await page.goto('/faq');
    const form = page.getByRole('form', { name: 'Write to our team' });
    test.skip(!(await form.count()), 'contact form not switched on in this build (needs migration 033)');

    await form.getByLabel('A traveller').check();
    await form.getByLabel('Your message').fill('Is a riad in the Fès medina reachable by taxi?');
    await form.getByLabel('Email').fill('traveller@example.com');
    await form.getByRole('button', { name: 'Send message' }).click();

    await expect(page.getByRole('status').filter({ hasText: 'Your message has reached our team' })).toBeVisible();
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({ p_sender: 'tourist', p_email: 'traveller@example.com', p_phone: null, p_locale: 'en', p_path: '/faq' });
  });

  test('the help chat tab opens the form and shows the rate-limit message', async ({ page }) => {
    await stubSubmitLead(page, 400, { code: 'P0001', message: 'Too many messages, try again later', details: null, hint: null });
    await page.goto('/');
    await page.getByRole('button', { name: /Travel guide|Your Morocco host|Ask/ }).first().click();
    await page.getByRole('tab', { name: 'Help & support' }).click();
    const open = page.getByRole('button', { name: 'Write to our team' });
    test.skip(!(await open.count()), 'contact form not switched on in this build (needs migration 033)');

    await open.click();
    const form = page.getByRole('form', { name: 'Write to our team' });
    await form.getByLabel('A business (agency, riad, shop)').check();
    await form.getByLabel('Your message').fill('We are a travel agency in Agadir.');
    await form.getByLabel('Phone').fill('+212 600 000 000');
    await form.getByRole('button', { name: 'Send message' }).click();
    await expect(form.getByRole('alert')).toContainText('Too many messages were sent from this contact');
  });
});
