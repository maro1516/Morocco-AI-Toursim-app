// MSJ-163: no analytics before consent, none after "Essential only", analytics after "Accept".
// Analytics: first-party rows in Supabase `analytics_events`, plus Google Analytics 4 when the build
// has VITE_GA_MEASUREMENT_ID (script loaded only after Accept). Other trackers are listed too, so
// adding one later without consent gating fails this test.
import { test, expect, type Page, type Request } from '@playwright/test';

const ANALYTICS = [
  /google-analytics\.com/, /googletagmanager\.com/, /plausible\.io/, /posthog\.com/,
  /firebaselogging|app-measurement\.com|firebase\.googleapis\.com\/.*analytics/,
  /\/rest\/v1\/analytics_events/,
];
const isAnalytics = (r: Request) => ANALYTICS.some((re) => re.test(r.url()));

async function record(page: Page) {
  const hits: string[] = [];
  page.on('request', (r) => { if (isAnalytics(r)) hits.push(`${r.method()} ${r.url()}`); });
  return hits;
}

test.describe('consent gating', () => {
  test('nothing before a choice, nothing after Essential only', async ({ page }) => {
    const hits = await record(page);
    await page.goto('/');
    const banner = page.getByRole('dialog', { name: 'Privacy choices' });
    await expect(banner).toBeVisible();
    await page.waitForTimeout(10_000);
    expect(hits, 'analytics before any choice').toEqual([]);

    // Decline is as visible as Accept: both shown, same row, similar size, readable.
    const accept = banner.getByRole('button', { name: 'Accept analytics' });
    const decline = banner.getByRole('button', { name: 'Essential only' });
    await expect(accept).toBeVisible();
    await expect(decline).toBeVisible();
    const [a, d] = [await accept.boundingBox(), await decline.boundingBox()];
    expect(a && d).toBeTruthy();
    expect(Math.abs(a!.width - d!.width) / a!.width).toBeLessThan(0.15);
    expect(Math.abs(a!.height - d!.height)).toBeLessThan(4);

    await decline.click();
    await expect(banner).toBeHidden();
    // Navigate around: each screen would send a page_view if tracking were on.
    await page.getByRole('button', { name: 'City Guides' }).first().click();
    await page.waitForTimeout(10_000);
    expect(hits, 'analytics after Essential only').toEqual([]);
  });

  test('Accept starts analytics', async ({ page }) => {
    const hits = await record(page);
    await page.goto('/');
    await page.getByRole('button', { name: 'Accept analytics' }).click();
    await expect.poll(() => hits.some((h) => /POST .*\/rest\/v1\/analytics_events/.test(h)), { timeout: 10_000 }).toBe(true);
  });
});
