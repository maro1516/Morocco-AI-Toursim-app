// End-to-end check of the core journeys + accessibility scan (axe, WCAG 2.1 A/AA).
// Usage: npm run build && npx vite preview --port 4173 &  then  npm run e2e
//        E2E_BASE=https://moroccoaitour.com npm run e2e   (against the live site)
// Needs Playwright with Chromium (`npx playwright install chromium` on a fresh machine).
import { createRequire } from 'node:module';
import fs from 'node:fs';

const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const BASE = process.env.E2E_BASE ?? 'http://localhost:4173';

const results = [];
const a11y = [];

async function journey(name, ctx, fn) {
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  try {
    await fn(page);
    if (errors.length) throw new Error(`page errors: ${errors.join(' | ')}`);
    results.push({ name, ok: true });
  } catch (err) {
    results.push({ name, ok: false, error: String(err.message ?? err).split('\n')[0] });
    await page.screenshot({ path: `e2e-fail-${name.replace(/\W+/g, '-')}.png` }).catch(() => {});
  } finally {
    await page.close();
  }
}

/** Runs axe on the current page; keeps serious and critical violations. */
async function scan(page, label, context = 'document') {
  await page.waitForTimeout(1500); // let entrance animations finish: half-faded text reads as low contrast
  await page.addScriptTag({ content: AXE });
  const res = await page.evaluate(async (ctx) =>
    // eslint-disable-next-line no-undef
    (await axe.run(ctx === 'document' ? document : document.querySelector(ctx), { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] })).violations
      .filter((v) => v.impact === 'serious' || v.impact === 'critical')
      .map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.slice(0, 3).map((n) => n.target.join(' ')) })),
  context);
  a11y.push({ page: label, violations: res });
}

// MSJ-435: the built page loads the app 600 ms after the window load event (or on the first tap, key or scroll), so wait
// for the app to say it is running (html[data-app=mounted], set by index.tsx), then for the network to settle.
const go = async (page, path) => {
  await page.goto(BASE + path, { waitUntil: 'networkidle', timeout: 45_000 }).catch(() => {});
  await page.waitForSelector('html[data-app="mounted"]', { state: 'attached', timeout: 20_000 }).catch(() => {});
  await page.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => {});
};
const expectVisible = async (locator, what, timeout = 10_000) => {
  await locator.first().waitFor({ state: 'visible', timeout }).catch(() => { throw new Error(`not visible: ${what}`); });
};

const browser = await chromium.launch();
// bypassCSP only lets the test inject axe; the site's own Content-Security-Policy stays as deployed.
const phone = await browser.newContext({ ...devices['Pixel 7'], bypassCSP: true });
// English, privacy choice made, first-visit tips seen: each journey starts like a returning visitor.
await phone.addInitScript(() => {
  if (!sessionStorage.getItem('e2e-init')) {
    localStorage.setItem('mat_lang', 'en');
    localStorage.setItem('mat_consent_v1', 'denied');
    localStorage.setItem('mat_onboarded_v1', '1');
    sessionStorage.setItem('e2e-init', '1');
  }
});

await journey('1 home: hero, explore tabs and first-visit tips', phone, async (page) => {
  await page.addInitScript(() => localStorage.removeItem('mat_onboarded_v1'));
  await go(page, '/');
  await expectVisible(page.getByRole('heading', { level: 1, name: /^Your trip to Morocco, from medina to dunes$/ }), 'H1');
  // MSJ-329: on a phone the first screen stays free: the mood chips take a tap before any tip appears.
  if (await page.getByRole('dialog', { name: 'Pick your places' }).count()) throw new Error('tips cover the first screen on a phone');
  await page.getByRole('button', { name: /Dunes/ }).first().click({ trial: true });
  await page.mouse.wheel(0, 700);
  await expectVisible(page.getByRole('dialog', { name: 'Pick your places' }), 'first-visit tips after scrolling');
  await page.getByRole('button', { name: 'Skip' }).first().click();
  await page.getByRole('button', { name: 'City Guides' }).first().click();
  await scan(page, 'home');
});

await journey('2 destinations: deep link opens a city', phone, async (page) => {
  await go(page, '/destinations/fes');
  await expectVisible(page.getByRole('heading', { name: 'Highlights' }), 'city highlights');
  await expectVisible(page.getByRole('button', { name: /Add to trip|Remove from trip/ }), 'roadmap button');
  // MSJ-167: the map loads when scrolled near, with the destination, landmarks and nearby places.
  await page.locator('[data-map-slot]').first().scrollIntoViewIfNeeded();
  await expectVisible(page.getByRole('region', { name: 'Map of Fès and nearby places' }).locator('.leaflet-container'), 'destination map');
  await expectVisible(page.getByText('Nearby:'), 'nearby list');
  await scan(page, 'destination detail');
});

await journey('3 planner: generate a day-by-day plan', phone, async (page) => {
  await go(page, '/');
  await page.getByRole('button', { name: 'Open menu' }).click();
  await page.getByRole('button', { name: 'Trip Planner' }).click();
  await expectVisible(page.getByRole('heading', { name: /^(AI )?Trip Planner$/ }), 'planner heading');
  await scan(page, 'planner');
  // MSJ-238: the one-tap path is the main one now; the full form stays under "Customise every detail".
  await page.getByRole('button', { name: 'Build my trip now' }).click();
  await expectVisible(page.getByRole('button', { name: 'Share Plan' }), 'generated plan', 40_000);
  await expectVisible(page.getByText('Sign in to save this trip to your account.'), 'guest save hint');
});

await journey('4 help chat answers a platform question offline-style', phone, async (page) => {
  await go(page, '/');
  // MSJ-309: the button names its mode while AI is off.
  await page.getByRole('button', { name: 'Travel guide (offline answers)' }).click();
  await page.getByRole('tab', { name: 'Help & support' }).click();
  await page.getByRole('button', { name: 'How do I pay?' }).click();
  await expectVisible(page.getByText(/No payment is taken on the platform yet/), 'local support answer');
});

await journey('5 FAQ from the footer', phone, async (page) => {
  await go(page, '/');
  await page.locator('footer a[href="/faq"]').click();
  await expectVisible(page.getByRole('heading', { level: 1, name: 'Frequently asked questions' }), 'FAQ H1');
  await page.getByText('How do I book?').click();
  await expectVisible(page.getByText(/sends a request to the provider/), 'FAQ answer');
  await scan(page, 'faq');
});

await journey('6 language switch to French and Arabic', phone, async (page) => {
  await go(page, '/');
  await page.getByRole('button', { name: 'Open menu' }).click();
  await page.getByRole('button', { name: 'Français' }).click();
  await expectVisible(page.getByRole('button', { name: 'Planificateur' }), 'French menu');
  await page.getByRole('button', { name: 'العربية' }).click();
  if ((await page.evaluate(() => document.documentElement.dir)) !== 'rtl') throw new Error('Arabic is not right-to-left');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (overflow > 1) throw new Error(`page scrolls sideways by ${overflow}px in Arabic`);
  await page.getByRole('button', { name: 'English' }).click();
});

await journey('7 Sahara mode page', phone, async (page) => {
  await go(page, '/sahara');
  await expectVisible(page.getByRole('heading', { level: 1 }), 'Sahara H1');
  await scan(page, 'sahara');
});

await journey('8 destination CTA opens the planner with that city (3 destinations) and pre-fills the advisor', phone, async (page) => {
  for (const slug of ['fes', 'marrakech', 'chefchaouen']) {
    await go(page, `/destinations/${slug}`);
    const cta = page.getByRole('button', { name: /^Plan a trip to / }).first();
    await expectVisible(cta, `plan CTA on ${slug}`);
    const name = (await cta.innerText()).replace(/^Plan a trip to /, '').trim();
    await cta.click();
    await page.waitForURL((u) => u.pathname === '/planner' && u.searchParams.get('dest') === slug, { timeout: 10_000 });
    await expectVisible(page.getByRole('status').filter({ hasText: `Your trip starts with ${name}` }), `planner pre-selects ${name}`);
    if (await page.getByRole('button', { name: /Book|Pay/ }).count()) throw new Error('booking or payment button on the planner');
  }
  await go(page, '/destinations/fes');
  await page.getByRole('button', { name: /^Ask the advisor about / }).first().click();
  const box = page.locator('#chat-input');
  await expectVisible(box, 'chat input');
  if (!/I'm planning to visit Fès/.test(await box.inputValue())) throw new Error('advisor question not pre-filled');
});

// MSJ-291: "View as" and the business plan are admin only. A visitor must not reach them, not even
// with a demo role left in the tab (the old journey walked visitor → Admin demo → business plan).
await journey('9 visitor: no "View as", no business plan, a stored demo role is ignored (MSJ-291, MSJ-296)', phone, async (page) => {
  await go(page, '/');
  await page.getByRole('button', { name: 'Open menu' }).click();
  await expectVisible(page.getByRole('button', { name: 'Sahara mode' }).filter({ visible: true }).first(), 'menu open');
  for (const name of ['View as a profile', 'Business plan & specs', 'Virtual cards', 'Audit']) {
    if (await page.getByRole('button', { name, exact: true }).filter({ visible: true }).count()) throw new Error(`visitor menu shows "${name}"`);
  }
  await page.evaluate(() => sessionStorage.setItem('mat_demo_role_v1', 'admin'));
  await go(page, '/');
  if (await page.getByText(/^Demo:/).count()) throw new Error('a stored demo role opened a demo profile for a visitor');
  await page.getByRole('button', { name: 'Open menu' }).click();
  if (await page.getByRole('button', { name: 'Business plan & specs', exact: true }).filter({ visible: true }).count()) throw new Error('business plan offered to a visitor with a stored demo role');
  if (await page.evaluate(() => sessionStorage.getItem('mat_demo_role_v1'))) throw new Error('stored demo role not cleared');
});

await journey('10 feedback dialog opens from the footer and validates (nothing is sent)', phone, async (page) => {
  await go(page, '/');
  await page.locator('footer').getByRole('button', { name: 'Rate Morocco AI Tour' }).click();
  const dlg = page.getByRole('dialog', { name: 'How is Morocco AI Tour working for you?' });
  await expectVisible(dlg, 'feedback dialog');
  // MSJ-351: nothing (the assistant button) may sit over the dialog: its Send button is hit-testable along its whole width.
  const covered = await page.evaluate(() => {
    const d = document.querySelector('[role="dialog"][aria-modal="true"]');
    const b = [...d.querySelectorAll('button')].find((x) => /send feedback/i.test(x.textContent || ''));
    const r = b.getBoundingClientRect();
    return [0.1, 0.5, 0.9].filter((f) => !b.contains(document.elementFromPoint(r.left + r.width * f, r.top + r.height / 2))).length;
  });
  if (covered) throw new Error('something covers the Send feedback button (MSJ-351)');
  await dlg.getByRole('button', { name: 'Send feedback' }).click();
  await expectVisible(dlg.getByRole('alert').filter({ hasText: 'Pick a rating' }), 'rating required');
  // The page behind the dimmed overlay is scanned on its own in journey 1.
  await scan(page, 'feedback dialog', '[role="dialog"][aria-modal="true"]');
  await dlg.getByRole('button', { name: 'Close' }).first().click();
});

await journey('11 planner: split costs with your group, live exchange-rate credit', phone, async (page) => {
  await go(page, '/planner');
  await page.getByRole('button', { name: 'Customise every detail' }).click();
  await page.getByRole('button', { name: 'Split costs with your group' }).click();
  const dlg = page.getByRole('dialog', { name: 'Split costs with your group' });
  await expectVisible(dlg, 'split dialog');
  const names = dlg.getByLabel('Name');
  const paid = dlg.getByLabel(/^Paid/);
  await names.nth(0).fill('Amina'); await paid.nth(0).fill('900');
  await names.nth(1).fill('Ben'); await paid.nth(1).fill('300');
  await expectVisible(dlg.getByText('Ben pays Amina'), 'settlement');
  await scan(page, 'split dialog', '[role="dialog"][aria-modal="true"]');
  await dlg.getByRole('button', { name: 'Close' }).click();
  await expectVisible(page.getByText(/Exchange rates:/), 'exchange-rate line');
});

await journey('12 travel kit: vaccination and eSIM kept on the device', phone, async (page) => {
  await go(page, '/');
  await page.getByRole('button', { name: 'Open menu' }).click();
  await page.getByRole('button', { name: 'Travel kit' }).filter({ visible: true }).first().click();
  await expectVisible(page.getByRole('heading', { level: 1, name: 'Travel kit' }), 'travel kit');
  await expectVisible(page.getByText(/Stored on this device only/), 'device-only notice');
  await page.getByLabel('Vaccine').fill('Hepatitis A');
  await page.getByLabel('Date given').fill('2026-10-01');
  await page.getByRole('button', { name: 'Add' }).first().click();
  await expectVisible(page.getByText('Hepatitis A'), 'vaccination listed');
  await page.getByLabel('Provider').fill('Test eSIM');
  await page.getByLabel('Data (GB)').fill('10');
  await page.getByLabel('Starts').fill('2026-12-01');
  await page.getByLabel('Ends').fill('2027-01-01');
  await page.getByRole('button', { name: 'Add' }).nth(1).click();
  await expectVisible(page.getByText(/10 GB left \/ 10 GB/), 'eSIM balance');
  await scan(page, 'travel kit');
  await page.reload();
  await page.getByRole('button', { name: 'Open menu' }).click();
  await page.getByRole('button', { name: 'Travel kit' }).filter({ visible: true }).first().click();
  await expectVisible(page.getByText('Hepatitis A'), 'kept after reload');
});

await journey('13 decide fast: home → ready-made trip → itinerary with route, in 2 taps (MSJ-238/242)', phone, async (page) => {
  await go(page, '/');
  const t0 = Date.now();
  await page.getByRole('button', { name: /7 days: the imperial cities/ }).click(); // tap 1
  await page.waitForURL((u) => u.pathname === '/planner' && u.searchParams.get('trip') === 'imperial-7', { timeout: 10_000 });
  await expectVisible(page.getByRole('button', { name: 'Share Plan' }), 'itinerary built without a second tap', 40_000);
  // MSJ-384: the stage city is a link whose name adds ", city guide" for screen readers (flex items may add a space).
  for (const city of ['Rabat', 'Meknès', 'Fès']) await expectVisible(page.getByRole('heading', { name: new RegExp(`^${city}\\s*(,\\s*city guide)?$`) }).first(), `itinerary visits ${city}`);
  await expectVisible(page.locator('.day-pin').first(), 'numbered stop pins on the map');
  if (await page.locator('.leaflet-overlay-pane path').count() < 1) throw new Error('route line missing');
  const secs = (Date.now() - t0) / 1000;
  if (secs > 30) throw new Error(`took ${secs.toFixed(1)} s (target < 30 s)`);
  await scan(page, 'planner after quick trip');
  // MSJ-244: the postcard is made in the browser and saved (headless Chromium has no share sheet).
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 20_000 }),
    page.getByRole('button', { name: 'Share as postcard' }).click(),
  ]);
  const file = await download.path();
  const size = (await import('node:fs')).statSync(file).size;
  if (size > 400_000 || size < 20_000) throw new Error(`postcard size ${size} bytes (expected 20-400 KB)`);
  // A mood from home works the same way.
  await go(page, '/');
  await page.getByRole('button', { name: /Build a 7-day trip for Ocean/ }).click();
  await expectVisible(page.getByRole('button', { name: 'Share Plan' }), 'mood trip built', 40_000);
  // Surprise me reveals a destination.
  await go(page, '/');
  await page.getByRole('button', { name: 'Surprise me' }).click();
  await expectVisible(page.getByText('How about…'), 'surprise card');
});

// MSJ-256: the map is the main way to explore. Ask it a trip, see the route, add it to the trip, tap a city.
await journey('14 map: home card → starter chip → dates → ask the map → route → add to trip', phone, async (page) => {
  // MSJ-258: home "Where to?" opens the map; a starter chip answers in one tap; dates and travellers are kept.
  await go(page, '/');
  await page.locator('[data-where-to]').click();
  await page.waitForURL('**/destinations');
  await page.locator('[data-explore-map]').scrollIntoViewIfNeeded();
  await page.getByRole('button', { name: 'Desert', exact: true }).click();
  // MSJ-307: the cards below the map are the one city list; a map answer narrows them.
  await expectVisible(page.locator('#dest-grid').getByRole('heading', { name: 'Merzouga' }), 'starter answer');
  await page.getByRole('button', { name: 'This weekend' }).click();
  await page.getByRole('button', { name: 'One more traveller' }).click();
  await expectVisible(page.getByText('3 travellers'), 'traveller count');
  await page.getByLabel('Ask the map').fill('3 days from Fes');
  await page.getByRole('button', { name: 'Show on map' }).click();
  await expectVisible(page.getByText('From our guide'), 'guide label on the answer');
  await expectVisible(page.getByRole('button', { name: 'Add this route to my trip' }), 'route button');
  await page.getByRole('button', { name: 'Add this route to my trip' }).click();
  await expectVisible(page.locator('ol li', { hasText: 'Fès' }), 'route in my trip');
  await page.getByRole('region', { name: 'Interactive map of Morocco' }).scrollIntoViewIfNeeded();
  // MSJ-307: the map has no name list any more (the cards are the list); markers work without tiles.
  await page.locator('.leaflet-marker-icon[title="Fès"]').first().dispatchEvent('click');
  await expectVisible(page.getByRole('article', { name: 'Fès' }), 'guide card');
  await expectVisible(page.getByRole('button', { name: 'In my trip' }), 'city already in trip');
  await scan(page, 'map');
});

// MSJ-307: one city list with filters, 12 cards first, a sticky trip bar that leads to the route.
await journey('15 destinations (MSJ-307): filter → add to trip → sticky bar → route', phone, async (page) => {
  await page.addInitScript(() => localStorage.removeItem('mat_roadmap_v1'));
  await go(page, '/destinations');
  const grid = page.locator('#dest-grid');
  const count = async () => grid.locator(':scope > *').count();
  if ((await count()) !== 12) throw new Error(`expected 12 cards first, got ${await count()}`);
  await expectVisible(page.getByRole('button', { name: /^Show all \d+ destinations$/ }), 'show all');
  await page.getByRole('group', { name: 'Type of place' }).getByRole('button', { name: /^Coast \d+$/ }).click();
  await expectVisible(grid.getByRole('heading', { name: 'Essaouira' }), 'coast filter');
  await page.getByRole('group', { name: 'Type of place' }).getByRole('button', { name: /^All \d+$/ }).click();
  if (await page.locator('[data-trip-bar]').count()) throw new Error('trip bar shown with an empty trip');
  await grid.getByRole('button', { name: 'Add to trip: Fès' }).click();
  await grid.getByRole('button', { name: 'Add to trip: Marrakech' }).click();
  await expectVisible(page.getByText('Your trip: 2 cities'), 'sticky trip bar');
  await page.getByRole('button', { name: /See route/ }).click();
  await expectVisible(page.locator('#trip-route li', { hasText: 'Marrakech' }), 'route has the card city');
  await scan(page, 'destinations');
});

// MSJ-308: booking an activity is a request, not a purchase: "Requests" in the header, no checkout, no total.
await journey('16 book an activity (MSJ-308): add to requests → Requests (1) → sign in to send, no checkout', phone, async (page) => {
  // Clear the list once (not on the reload below, which checks the list is kept).
  await page.addInitScript(() => { if (!sessionStorage.getItem('e2e_req')) { localStorage.removeItem('mat_requests_v1'); sessionStorage.setItem('e2e_req', '1'); } });
  await go(page, '/destinations/marrakech');
  await page.getByRole('button', { name: /^Add to requests: / }).first().click();
  const header = page.getByRole('button', { name: 'Requests (1)' });
  await expectVisible(header, 'header Requests (1)');
  await page.getByRole('button', { name: 'Close' }).first().click();
  await header.click();
  const panel = page.getByRole('dialog', { name: 'Your requests' });
  await expectVisible(panel.getByText('Price on request'), 'no seed price');
  await expectVisible(panel.getByRole('button', { name: 'Sign in to send' }), 'sign-in to send');
  const text = await panel.innerText();
  if (/checkout|pay now|total amount|total due|basket|\$\s?\d/i.test(text)) throw new Error(`purchase wording in the requests panel: ${text.slice(0, 200)}`);
  await scan(page, 'requests');
  // Kept on this device: a reload does not lose the list.
  await page.reload({ waitUntil: 'networkidle' });
  await expectVisible(page.getByRole('button', { name: 'Requests (1)' }), 'requests kept after reload');
});

await journey('17 map page (MSJ-209): list beside the map → pick → card → add its city; Arabic, no sideways scroll', phone, async (page) => {
  await page.addInitScript(() => { if (!sessionStorage.getItem('e2e_map')) { localStorage.removeItem('mat_roadmap_v1'); sessionStorage.setItem('e2e_map', '1'); } });
  await go(page, '/map');
  await expectVisible(page.getByRole('heading', { level: 1, name: 'Map of Morocco' }), 'map page title');
  const list = page.getByRole('list', { name: 'Places on the map' });
  await expectVisible(list, 'list of places');
  if ((await list.getByRole('button').count()) < 10) throw new Error('the list beside the map is nearly empty');
  await page.getByRole('button', { name: /^Cities \(\d+\)$/ }).click();
  await page.getByRole('checkbox', { name: 'Only list what the map shows' }).uncheck();
  const row = list.getByRole('button').first();
  await row.click();
  if ((await row.getAttribute('aria-pressed')) !== 'true') throw new Error('the picked row is not marked as selected');
  const card = page.getByRole('article');
  await card.getByRole('button', { name: 'Add to my trip' }).click();
  await expectVisible(card.getByRole('button', { name: 'In my trip' }), 'city added to the trip');
  const wide = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  if (wide) throw new Error('the map page scrolls sideways on a phone');
  await scan(page, 'map page');
  await page.evaluate(() => localStorage.setItem('mat_lang', 'ar'));
  await page.reload({ waitUntil: 'networkidle' });
  await expectVisible(page.getByRole('heading', { level: 1, name: 'خريطة المغرب' }), 'Arabic map page');
  if ((await page.evaluate(() => document.documentElement.dir)) !== 'rtl') throw new Error('Arabic map page is not right-to-left');
  if (await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) throw new Error('the Arabic map page scrolls sideways');
  await scan(page, 'map page (Arabic)');
  await page.evaluate(() => localStorage.setItem('mat_lang', 'en'));
});

await browser.close();

let failed = 0;
for (const r of results) {
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.ok ? '' : `  → ${r.error}`}`);
  if (!r.ok) failed++;
}
for (const p of a11y) {
  console.log(`a11y ${p.page}: ${p.violations.length ? p.violations.map((v) => `${v.impact} ${v.id} (${v.help}) ${v.nodes.join(', ')}`).join('\n    ') : 'no serious issues'}`);
  failed += p.violations.length ? 1 : 0;
}
process.exit(failed ? 1 : 0);
