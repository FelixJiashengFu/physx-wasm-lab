import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium, firefox, webkit } from 'playwright';
import { inspectTilts } from './warp-inspector.mjs';
import { launch, serve } from '../scripts/compare-browser.mjs';

const file = new URL('../dist/PhysX-Lab.html', import.meta.url).href;
const server = await serve(new URL('../dist/', import.meta.url));
const engines = { chromium, firefox, webkit };

async function download(page, selector) {
  const [asset] = await Promise.all([page.waitForEvent('download'), page.locator(selector).click()]);
  return readFile(await asset.path());
}

async function verify(browser, offline, full) {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 960 }, reducedMotion: 'reduce', acceptDownloads: true,
  });
  page.setDefaultTimeout(45000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text().slice(0, 200)); });
  page.on('request', req => {
    if (/^https?:/.test(req.url()) && (offline || !req.url().startsWith(server.base))) errors.push(req.url());
  });
  if (offline) {
    await page.context().route(/^https?:/, route => route.abort());
    if (browser.browserType() !== webkit) await page.context().setOffline(true);
  }
  const start = offline ? file + '?view=warp&' : server.base + 'warp.html?';
  const click = s => page.locator(s).click();
  const text = s => page.locator(s).innerText();
  const ready = frame => page.waitForFunction(f => document.querySelector('#loading')?.hidden &&
    document.querySelector('#command').textContent.endsWith('--steps ' + f), frame);
  await page.goto(start + 'lang=zh&paused=1&stars=999999999&tilt=oops');
  await ready(0);
  assert.equal(await page.locator('#stars').inputValue(), '32768');
  assert.equal(await text('#tiltValue'), '25°');
  assert.equal(await text('#aValue'), '0.00%');
  await click('#passage');
  await ready(360);
  assert.equal(await text('#clock'), '0.0 Myr');
  assert.equal(await text('#separation'), '14.00 kpc');
  await click('#tails');
  await ready(600);
  const primary = await text('#aValue'), before = await text('#bValue');
  assert.ok(parseFloat(primary) > 30 && parseFloat(before) > 35);
  await click('[data-tilt="155"]');
  await ready(600);
  assert.equal(await text('#aValue'), primary);
  assert.ok(parseFloat(await text('#bValue')) < 15);
  assert.equal(await page.locator('#tilt').inputValue(), '155');
  await click('#lang');
  assert.equal(await text('h1'), 'Galactic flyby');
  assert.match(await page.locator('#runPair').getAttribute('href'), /lang=en.*a=physx&b=warp/);
  await page.locator('#stars').selectOption('4096');
  await page.locator('#peri').fill('19');
  await page.locator('#ratio').fill('1.2');
  await click('#passage');
  await ready(360);
  assert.equal(await text('#separation'), '19.00 kpc');
  await page.reload();
  await ready(360);
  assert.equal(await text('#ratioValue'), '1.20');
  assert.equal(await text('#tiltValue'), '155°');
  await page.locator('#time').press('ArrowRight');
  await ready(361);
  await page.locator('#space').press('Period');
  await ready(362);
  await click('#paths');
  await click('#topView');
  await click('#resetView');
  await click('#restart');
  await ready(0);
  await click('#play');
  await page.waitForFunction(() => +document.querySelector('#time').value >= 4);
  await click('#play');
  await click('#defaults');
  await page.locator('#time').fill('600');
  await ready(600);
  assert.equal(await text('#bValue'), before);
  if (full) {
    const csv = (await download(page, '#csv')).toString('utf8').trim().split('\r\n');
    assert.equal(csv.length, 102);
    assert.match(csv.at(-1), /^600,.*32768,14,0.8,25$/);
    const png = await download(page, '#png');
    assert.equal(png.readUInt32BE(0), 0x89504e47);
    assert.ok(png.length > 22000, 'Expected a populated image');
    await page.locator('#stars').selectOption('65536');
    await page.locator('#time').press('End');
    await ready(960);
    await click('details summary');
    assert.match(await text('#command'), /--stars 65536.*--steps 960$/);
    await click('details summary');
    await click('#lang');
  }
  await inspectTilts(page, download, ready, full);
  for (const w of [320, 390, 540, 768, 820, 1024, 1440]) {
    await page.setViewportSize({ width: w, height: 850 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), w);
    for (const selector of ['#space', '#time', '#stars', '#tails', '#graph']) {
      const box = await page.locator(selector).boundingBox();
      assert.ok(box && box.width > 20 && box.x >= 0 && box.x + box.width <= w, selector + ' at ' + w);
    }
  }
  await click('#runPair');
  await page.locator('#rows tr').first().waitFor();
  await page.locator('#all').waitFor();
  assert.equal(await page.locator('#b').inputValue(), 'warp');
  assert.equal(await text('#completed'), '2 / 17');
  assert.ok(await page.locator('#warpNote').isVisible());
  for (const trial of ['flight', 'bounce', 'collision', 'stack']) {
    await click('[data-case=' + trial + ']');
    await page.locator('#time').press('End');
    assert.match(await text('#valB'), /^-?\d+\.\d{3} m$/);
  }
  await click('#warpExample');
  await ready(0);
  if (full) {
    await click('#workbench');
    await page.locator('#toWarp').waitFor();
    await page.locator('#loadingOverlay').waitFor({ state: 'hidden' });
    await click('#toWarp');
    await ready(0);
    await click('#measure');
    await page.locator('#loadingOverlay').waitFor({ state: 'hidden' });
    await click('#toWarp');
    await ready(0);
  }
  assert.deepEqual(errors, []);
  console.log(browser.browserType().name(), offline ? 'file' : 'HTTP', 'Warp simulation, navigation, scrubbing and responsive layout OK');
  await page.close();
}

async function withoutWebGL() {
  const browser = await launch({ webgl: false });
  try {
    const page = await browser.newPage({ reducedMotion: 'reduce', viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(server.base + 'warp.html?lang=en&stars=4096&frame=600&paused=1');
    await page.locator('#png:enabled').waitFor();
    assert.ok(await page.locator('#space').evaluate(canvas => Boolean(canvas.getContext('2d'))));
    const before = await download(page, '#png');
    await page.locator('#topView').click();
    const after = await download(page, '#png');
    assert.ok(before.length > 15000 && after.length > 15000);
    assert.notDeepEqual(before, after);
    await page.locator('#paired').click();
    await page.locator('#png:enabled').waitFor();
    assert.match(await page.locator('#runTwo').innerText(), /155°/);
    const both = await download(page, '#png');
    assert.notDeepEqual(both, after);
    await page.route('**/warp.wasm', route => route.fulfill({ status: 404, body: '' }));
    await page.reload();
    await page.getByText(/Could not load Warp/).waitFor();
    assert.ok(await page.locator('#play').isDisabled());
    assert.ok(await page.locator('#stars').isDisabled());
    assert.deepEqual(errors, []);
    console.log('Canvas 2D fallback, camera and missing module state OK');
  } finally { await browser.close(); }
}

try {
  for (const name of process.argv.length > 2 ? process.argv.slice(2) : ['chromium']) {
    const full = name === 'chromium';
    const browser = full ? await launch() : await engines[name].launch();
    try {
      await verify(browser, false, full);
      await verify(browser, true, full);
    } finally { await browser.close(); }
    if (full) await withoutWebGL();
  }
} finally { server.close(); }
