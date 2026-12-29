import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { launch, serve } from '../scripts/compare-browser.mjs';

const server = await serve(new URL('../dist/', import.meta.url));
const file = new URL('../dist/PhysX-Lab.html', import.meta.url).href;
const browser = await launch();

async function verify(offline) {
  const page = await browser.newPage({ viewport: { width: 1344, height: 900 }, acceptDownloads: true });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', e => { if (e.type() === 'error') errors.push(e.text().slice(0, 160)); });
  page.on('request', r => {
    if (/^https?:/.test(r.url()) && (offline || !r.url().startsWith(server.base))) errors.push(r.url());
  });
  if (offline) await page.context().setOffline(true);
  const click = selector => page.locator(selector).click();
  const text = selector => page.locator(selector).innerText();
  const input = selector => page.locator(selector).inputValue();
  const find = async (term, id) => {
    await page.keyboard.press('/');
    const search = page.locator('#sceneSearch');
    assert.ok(await search.evaluate(el => el === document.activeElement));
    await search.fill(term);
    await search.press('Enter');
    await page.locator('#stage[data-experiment=' + id + ']').waitFor();
    await page.waitForFunction(() => +document.querySelector('#timeline').max >= 12);
  };
  async function download() {
    const [asset] = await Promise.all([page.waitForEvent('download'), click('#csvModal')]);
    assert.match(asset.suggestedFilename(), /interval\.csv$/);
    const data = await readFile(await asset.path(), 'utf8');
    assert.doesNotMatch(data, /undefined|NaN|Infinity/);
    const [head, ...rows] = data.trim().split(/\r?\n/).map(row => row.split(','));
    assert.ok(rows.every(row => row.length === head.length));
    return rows.map(row => Object.fromEntries(row.map((v, i) => [head[i], v])));
  }

  await page.goto((offline ? file : server.base) + '#loop');
  await page.locator('#loadingOverlay').waitFor({ state: 'hidden' });
  await page.locator('#sceneSearch').fill('no match for this');
  assert.equal(await page.locator('[data-scene]:visible').count(), 0);
  await page.locator('#sceneSearch').press('Escape');
  assert.ok(await page.locator('[data-scene=loop]').isVisible());
  await find('双星', 'binary');
  await click('#pauseBtn');
  await page.locator('#timeline').press('ArrowLeft');
  const selected = +await input('#timeline');
  assert.ok(await page.locator('#returnLive').isVisible());
  await click('#expandGraph');
  await click('#rangeMode');
  assert.equal(+await input('#sampleB'), selected);
  await page.locator('#sampleA').fill('2');
  await page.locator('#sampleB').fill('8');
  const data = await download();
  assert.equal(data.length, 7);
  assert.equal(data[0].scale_mode, 'celestial');
  assert.ok(Math.abs(data.at(-1).sim_time_s - 8 / 60 * 2e6) < 1e-7);
  assert.equal(await text('#valid'), '7 / 7');
  const delta = +data.at(-1).total_J - +data[0].total_J;
  assert.ok(Math.abs(+await text('#intervalDelta') - delta) <= Math.max(1e-8, Math.abs(delta) * .00001));
  await page.locator('#channel').selectOption('metric:barycenter_error_au');
  assert.equal(await text('#valid'), '7 / 7');
  await click('#allSamples');
  assert.equal((await download()).length, selected + 1);
  await click('#liveMode');
  assert.ok(await page.locator('#bodyTable').isHidden());
  await click('#closeData');

  await click('#langToggleBtn');
  await find('筛', 'sieve');
  await click('#expandGraph');
  await click('#rangeMode');
  const fixed = await download();
  assert.equal(fixed[0].scale_mode, 'micro');
  assert.ok(Math.abs(fixed[1].sim_time_s - Math.sqrt(.001) / 60) < 1e-9);
  await page.waitForFunction(n => +document.querySelector('#timeline').max > n, fixed.length);
  assert.deepEqual(await download(), fixed);
  await click('#refreshSamples');
  assert.ok((await download()).length > fixed.length);
  const box = await page.locator('#rangeChart').boundingBox();
  await page.mouse.move(box.x + box.width * .8, box.y + 55);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * .4, box.y + 60, { steps: 5 });
  await page.mouse.up();
  const [a, b] = [+await input('#sampleA'), +await input('#sampleB')];
  assert.ok(a > 0 && b > a);
  assert.equal((await download()).length, b - a + 1);
  await click('#closeData');

  await find('articulation', 'articulation');
  await click('#expandGraph');
  await click('#rangeMode');
  assert.equal(await input('#channel'), 'J1_q');
  assert.ok((await download()).every(row => row.j4_velocity_rad_s !== undefined));
  for (const width of [320, 390, 760, 1280]) {
    await page.setViewportSize({ width, height: 770 });
    assert.ok(await page.locator('#dataModal').evaluate(el => el.scrollWidth <= el.clientWidth));
    assert.ok(await page.locator('#rangeChart').isVisible());
  }
  await click('#closeData');
  await page.setViewportSize({ width: 390, height: 844 });
  await find('gyro', 'gyroscopes');
  assert.ok(await page.locator('#library').isHidden());
  assert.deepEqual(errors, []);
  console.log(offline ? 'file' : 'HTTP', 'Bilingual search, replay, frozen intervals, pointer selection, units and CSV OK');
  await page.close();
}

try {
  await verify(false);
  await verify(true);
} finally {
  await browser.close();
  server.close();
}
