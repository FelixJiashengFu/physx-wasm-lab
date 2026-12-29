import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { launch, serve } from '../scripts/compare-browser.mjs';
import { sweepSeconds } from '../src/sweep.js';
import { referenceCases } from '../src/references.js';

const server = await serve(new URL('../dist/', import.meta.url));
const file = new URL('../dist/PhysX-Lab.html', import.meta.url).href;
const browser = await launch();

async function verify(offline) {
  const errors = [];
  const page = await browser.newPage({ viewport: { width: 1290, height: 900 }, acceptDownloads: true });
  page.setDefaultTimeout(60000);
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 160)); });
  page.on('request', r => {
    if (/^https?:/.test(r.url()) && (offline || !r.url().startsWith(server.base))) errors.push(r.url());
  });
  if (offline) await page.context().setOffline(true);
  const click = selector => page.locator(selector).click();
  const scenes = offline ? ['wave', 'incline', 'bridge'] : Object.keys(sweepSeconds);
  for (const scene of scenes) {
    await page.goto((offline ? file : server.base + 'measure.html') + '?scene=' + scene +
      '&paused=1&lang=' + (offline ? 'zh' : 'en'));
    await page.locator('#loadingOverlay').waitFor({ state: 'hidden' });
    await click('#sweepOpen');
    await page.locator('#sweepRate').selectOption('both');
    await page.locator('#sweepCount').selectOption('3');
    if (scene === 'incline') await page.locator('#sweepKey').selectOption('frictionA');
    if (scene === 'wave') {
      await page.locator('#sweepFrom').fill('3.3');
      await page.locator('#sweepTo').fill('4.7');
      await click('#sweepShare');
      const address = await page.locator('#link').inputValue();
      assert.equal(address.startsWith('?'), offline);
      assert.match(address, /sweep=length/);
      assert.match(address, /sweepRate=both/);
      await Promise.all([page.waitForURL(/sweep=length/), click('#loadLink')]);
      await page.locator('#sweepDialog[open]').waitFor();
      assert.equal(await page.locator('#sweepFrom').inputValue(), '3.3');
      assert.equal(await page.locator('#sweepTo').inputValue(), '4.7');
      assert.equal(await page.locator('#sweepCount').inputValue(), '3');
      assert.ok(await page.locator('#sweepResults').isHidden());
    }
    await click('#sweepRun');
    await page.locator('#sweepCsv:enabled').waitFor();
    const [asset] = await Promise.all([page.waitForEvent('download'), click('#sweepCsv')]);
    const content = await readFile(await asset.path(), 'utf8');
    assert.doesNotMatch(content, /null|NaN|undefined|Infinity/);
    const [head, ...records] = content.trim().split('\r\n').map(line => line.split(','));
    assert.equal(records.length, 12);
    assert.ok(records.every(row => row.length === head.length));
    const rows = records.map(row => Object.fromEntries(head.map((name, i) => [name, row[i]])));
    const metric = head.at(-6);
    const ideal = referenceCases.includes(scene);
    assert.equal(await page.locator('[data-plot=residual]').isVisible(), ideal);
    let validPairs = 0;
    for (const row of rows) {
      assert.equal(+row.steps, sweepSeconds[scene] * +row.hz);
      const y = row[metric], ref = row['ideal_' + metric];
      const residual = row['measured_minus_ideal_' + metric], delta = row['hz120_minus_60_' + metric];
      if (ideal && y && ref) assert.equal(+residual, +y - +ref);
      else assert.equal(residual, '');
      if (!ideal) assert.equal(ref, '');
      const previous = rows.find(r => r.hz === '60' && r.solver === row.solver && r[r.swept_key] === row[row.swept_key]);
      if (row.hz === '120' && y && previous[metric]) {
        assert.notEqual(delta, '');
        assert.equal(+delta, +y - +previous[metric]);
        validPairs++;
      } else assert.equal(delta, '');
      if (scene === 'incline' && +row.frictionA === 1) assert.equal(y, '');
      if (scene === 'collision') assert.ok(Math.abs(+residual) < .06);
      if (scene === 'wave') assert.ok(Math.abs(+residual) < .05);
    }
    assert.ok(validPairs >= 2, scene);
    if (ideal) {
      await click('[data-plot=residual]');
      assert.equal(await page.locator('#sweepPlot circle').count(),
        rows.filter(row => row['measured_minus_ideal_' + metric] !== '').length);
    }
    await click('[data-plot=step]');
    assert.equal(await page.locator('#sweepPlot circle').count(), validPairs);
    assert.equal(await page.locator('#sweepTable tbody tr').count(), 3);
    assert.equal(await page.locator('#sweepTable th').count(), 3);
    if (scene === 'wave') {
      for (const width of [320, 390, 768, 960, 1290]) {
        await page.setViewportSize({ width, height: 840 });
        assert.ok(await page.locator('#sweepDialog').evaluate(el => el.scrollWidth <= el.clientWidth));
      }
    }
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#clock').innerText(), '0.00 s');
    console.log(offline ? 'file' : 'HTTP', scene, rows.length, 'trials,', validPairs, 'complete rate pairs');
  }
  assert.deepEqual(errors, []);
  await page.close();
}

try {
  await verify(false);
  await verify(true);
} finally {
  await browser.close();
  server.close();
}
