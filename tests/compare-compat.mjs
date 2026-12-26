import assert from 'node:assert/strict';
import { chromium, firefox, webkit } from 'playwright';
import { existsSync } from 'node:fs';
import { serve } from '../scripts/compare-browser.mjs';
import { profiles } from '../src/compare/catalog.js';

const names = process.argv.slice(2);
const browsers = { webkit, firefox, chromium };
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const server = await serve(new URL('../dist/', import.meta.url));
const file = new URL('../dist/PhysX-Lab.html', import.meta.url).href;

async function verify(browser, name, offline) {
  const page = await browser.newPage({ viewport: { width: 820, height: 1180 }, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message.slice(0, 160)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 160)); });
  if (offline) {
    // Playwright's WebKit offline emulation blocks file: navigation itself.
    // Deny and record HTTP(S) traffic explicitly on all three engines.
    await page.context().route(/^https?:/, route => {
      errors.push('Unexpected external request ' + route.request().url());
      return route.abort();
    });
    if (name !== 'webkit') await page.context().setOffline(true);
  }
  const start = offline ? file + '?view=compare&' : server.base + 'compare.html?';
  await page.goto(start + 'lang=en&trials=3&count=24');
  const ready = () => page.locator('#all').waitFor({ state: 'visible', timeout: 180000 });
  await page.locator('#rows tr').first().waitFor();
  await ready();
  if (name === 'chromium') {
    assert.ok(await page.locator('#left canvas').evaluate(canvas => !!canvas.getContext('2d')));
  }
  await page.locator('#all').click();
  await ready();
  for (const d of [3, 2]) {
    await page.locator('[data-dim="' + d + '"]').click();
    await ready();
    const expected = profiles.filter(p => p.dimension === d).length;
    const failures = await page.locator('#rows td.failed').evaluateAll(cells =>
      cells.map(c => [c.parentNode.dataset.id, c.title]));
    assert.deepEqual(failures, []);
    assert.equal(await page.locator('#completed').innerText(), expected + ' / ' + expected);
  }
  assert.deepEqual(errors, []);
  console.log(name, browser.version(), offline ? 'standalone' : 'HTTP', profiles.length, 'profiles OK');
  await page.close();
}

try {
  for (const name of names.length ? names : Object.keys(browsers)) {
    if (!Object.hasOwn(browsers, name)) throw Error('Unknown browser');
    // Use fresh browser processes so the file test cannot inherit a cached
    // module, compiled WASM instance or browser state from the hosted test.
    for (const offline of [false, true]) {
      const browser = await browsers[name].launch(name === 'chromium' ? {
        executablePath: process.env.CHROME_PATH || (existsSync(chrome) ? chrome : undefined),
        args: ['--disable-webgl'],
      } : {});
      try {
        await verify(browser, name, offline);
      } finally {
        await browser.close();
      }
    }
  }
} finally {
  server.close();
}
