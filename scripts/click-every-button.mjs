#!/usr/bin/env node
// MSJ-386 (b): click every visible button of the main screens and fail if one changes nothing.
// "Something changed" = the URL, a dialog, a popup/download, or any DOM mutation within 400 ms of the click.
// Usage: npm run build && npx vite preview --port 4173 &  then  node scripts/click-every-button.mjs
//        CLICK_BASE=https://moroccoaitour.com node scripts/click-every-button.mjs
// Exit 1 and one line per dead button. Failure library: a button that does nothing is MSJ-386.
import { chromium } from 'playwright';

const BASE = process.env.CLICK_BASE ?? 'http://localhost:4173';
const PAGES = (process.env.CLICK_PAGES ?? '/,/destinations,/destinations/marrakech,/planner').split(',');
const MAX_PER_PAGE = Number(process.env.CLICK_MAX ?? 30);

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
// No real outbound actions while clicking: mailto/WhatsApp/maps links and API calls are answered locally.
await context.route(/^(?!http:\/\/localhost|http:\/\/127\.0\.0\.1).*/, (route) => route.fulfill({ status: 204, body: '' }));
const page = await context.newPage();
page.on('dialog', (d) => d.dismiss().catch(() => {}));

const dead = [];
let clicked = 0;
let skipped = 0;

async function open(path) {
  await page.goto(BASE + path, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!document.querySelector('#root nav, #root header'), null, { timeout: 20000 });
  await page.waitForTimeout(300);
}

/** Visible, enabled buttons, identified by their order and label (re-resolved after each reset). */
async function listButtons() {
  return page.$$eval('button', (els) => els.map((b, i) => {
    const r = b.getBoundingClientRect();
    const style = getComputedStyle(b);
    const visible = r.width > 0 && r.height > 0 && style.visibility !== 'hidden' && style.display !== 'none';
    const label = (b.getAttribute('aria-label') || b.textContent || b.title || '').replace(/\s+/g, ' ').trim().slice(0, 60);
    return { i, visible, disabled: b.disabled || b.getAttribute('aria-disabled') === 'true', label };
  }).filter((b) => b.visible && !b.disabled));
}

for (const path of PAGES) {
  await open(path);
  console.log(`${path}: ${(await listButtons()).length} visible buttons`);
  const buttons = (await listButtons()).slice(0, MAX_PER_PAGE);
  for (const b of buttons) {
    const before = page.url();
    await page.evaluate(() => {
      window.__msj386 = false;
      const mark = () => { window.__msj386 = true; };
      window.__msj386obs?.disconnect();
      window.__msj386obs = new MutationObserver(mark);
      window.__msj386obs.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
      window.__msj386open = window.open;
      window.open = (...a) => { mark(); return null; };
    });
    const handle = (await page.$$('button'))[b.i];
    if (!handle) continue;
    let popup = false;
    const onPopup = () => { popup = true; };
    page.once('popup', onPopup);
    page.once('download', onPopup);
    try {
      await handle.scrollIntoViewIfNeeded({ timeout: 2000 });
      await handle.click({ timeout: 3000 });
    } catch {
      // Covered by an overlay, or moved: not a dead button. Reset and go on.
      skipped++;
      await open(path);
      continue;
    }
    clicked++;
    await page.waitForTimeout(400);
    const changed = popup || page.url() !== before
      || await page.evaluate(() => window.__msj386 === true).catch(() => true); // navigation destroyed the context
    if (!changed) dead.push(`${path} · button #${b.i} "${b.label}"`);
    // Reset: close dialogs, come back if the click navigated.
    if (page.url() !== before) await open(path);
    else {
      await page.keyboard.press('Escape').catch(() => {});
      await page.evaluate(() => { window.__msj386obs?.disconnect(); if (window.__msj386open) window.open = window.__msj386open; }).catch(() => {});
      if ((await page.$$('[role="dialog"], [aria-modal="true"]')).length) await open(path);
    }
  }
}

await browser.close();
console.log(`clicked ${clicked} buttons on ${PAGES.length} screens (${skipped} not clickable: covered or moved)`);
if (dead.length) {
  console.error(`dead buttons: ${dead.length} (MSJ-386: the click changed nothing)`);
  for (const d of dead) console.error('  ' + d);
  process.exit(1);
}
console.log('dead buttons: 0');
