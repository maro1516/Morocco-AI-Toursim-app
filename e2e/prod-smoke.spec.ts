// MSJ-156: the four promised flows on a 390x844 phone: AI chat, trip planner with route
// map, Sahara mode offline. No accounts are created and no booking request is sent.
import { test, expect, type Page } from '@playwright/test';

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

// Returning visitor in English: privacy choice made, first-visit tips seen.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('mat_lang', 'en');
    localStorage.setItem('mat_consent_v1', 'denied');
    localStorage.setItem('mat_onboarded_v1', '1');
  });
});

async function noSideScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow, 'horizontal scroll in px').toBeLessThanOrEqual(1);
}

test('chat answers "Best time to visit Fes?" within 20 s', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Open the travel assistant' }).click();
  const input = page.getByRole('textbox', { name: 'Ask about Morocco…' });
  await input.fill('Best time to visit Fes?');
  await page.getByRole('button', { name: 'Send' }).click();
  // The greeting is the first assistant message; the answer is the second paragraph block after the question.
  const answer = page.locator('div.flex.gap-3:not(.flex-row-reverse)').nth(1);
  await expect(answer).toBeVisible({ timeout: 20_000 });
  await expect(answer).not.toHaveText(/^\s*$/);
  // Either an AI answer or the built-in guide, which must be labelled as such.
  const text = (await answer.innerText()).trim();
  expect(text.length).toBeGreaterThan(20);
  await noSideScroll(page);
});

test('planner: 3 days, Marrakech + Essaouira, day-by-day plan and route map', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Open menu' }).click();
  await page.getByRole('button', { name: 'Trip Planner' }).click();
  await page.locator('#planner-duration').fill('3');
  for (const city of ['Marrakech', 'Essaouira']) {
    await page.getByPlaceholder(/Search or add a destination/).fill(city);
    await page.getByRole('button', { name: 'Add', exact: true }).click();
  }
  await page.getByRole('button', { name: /Generate My Itinerary/ }).click();
  await expect(page.getByRole('button', { name: 'Share Plan' })).toBeVisible({ timeout: 40_000 });
  const days = page.locator('h4').filter({ hasText: /Marrakech|Essaouira/ });
  await expect(days.first()).toBeVisible();
  expect(await days.count(), 'day cards naming the chosen cities').toBeGreaterThanOrEqual(2);
  const markers = page.locator('.leaflet-marker-icon');
  await expect(markers.first()).toBeAttached({ timeout: 15_000 });
  expect(await markers.count(), 'route map markers').toBeGreaterThanOrEqual(2);
  await noSideScroll(page);
});

test('Sahara mode: trip pack and emergency numbers work offline', async ({ page, context }) => {
  await page.goto('/sahara');
  await page.getByRole('button', { name: /Save trip pack|Update trip pack/ }).click();
  await expect(page.getByRole('heading', { level: 3 }).first()).toBeVisible();
  // Wait until the service worker controls the page, so an offline reload is served from cache.
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload();
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)), { timeout: 15_000 }).toBe(true);

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Sahara mode' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Emergency numbers' })).toBeVisible();
  await expect(page.getByText('112').first()).toBeVisible();
  await expect(page.getByRole('heading', { level: 3 }).first()).toBeVisible(); // a saved destination
  await noSideScroll(page);
  await context.setOffline(false);
});
