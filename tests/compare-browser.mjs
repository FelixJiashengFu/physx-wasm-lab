import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { launch, serve } from '../scripts/compare-browser.mjs';
import { inspectReplay } from './inspect-replay.mjs';
import { profiles } from '../src/compare/catalog.js';

const browser = await launch();
const server = await serve(new URL('../dist/', import.meta.url));
const standalone = new URL('../dist/PhysX-Lab.html', import.meta.url).href;
const errors = [];
await mkdir('output', { recursive: true });

async function download(page, selector) {
  const [file] = await Promise.all([page.waitForEvent('download'), page.locator(selector).click()]);
  return readFile(await file.path(), 'utf8');
}

async function exercise(offline) {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce', acceptDownloads: true,
  });
  page.setDefaultTimeout(45000);
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  page.on('request', req => {
    if (/^https?:/.test(req.url()) && (offline || !req.url().startsWith(server.base))) errors.push('External request ' + req.url());
  });
  if (offline) await page.context().setOffline(true);
  const start = offline ? standalone + '?view=compare&' : server.base + 'compare.html?';
  const ready = () => page.locator('#all').waitFor({ state: 'visible', timeout: 180000 });
  const click = selector => page.locator(selector).click();
  await page.goto(start + 'lang=en&trials=3&count=48');
  await page.locator('#rows tr').first().waitFor();
  await ready();
  const currentGroup = dimension => profiles.filter(p => p.dimension === dimension).length;
  assert.equal(await page.locator('#completed').innerText(), '2 / ' + currentGroup(3), await page.locator('.views').innerText());
  assert.equal(await page.locator('#a').inputValue(), 'physx');
  assert.equal(await page.locator('#b').inputValue(), 'rapier3d');
  await inspectReplay(page, download);
  await click('[data-case="flight"]');
  await page.locator('#time').focus();
  await page.keyboard.press('End');
  assert.match(await page.locator('#clock').innerText(), /1.00 \/ 1.00/);
  assert.match(await page.locator('#valA').innerText(), /1\.087/);
  await click('#restart');
  assert.equal(await page.locator('#time').inputValue(), '0');
  await click('#play');
  await page.waitForFunction(() => +document.querySelector('#time').value > 0);
  await click('[data-case="collision"]');
  await click('[data-case="bounce"]');
  await click('[data-case="stack"]');
  await click('#lang');
  assert.equal(await page.locator('h1').innerText(), '物理引擎对比');
  await click('#group');
  await click('#stop');
  await ready();
  assert.match(await page.locator('#status').innerText(), /已停止/);
  assert.ok(parseInt(await page.locator('#completed').innerText()) >= 2, 'previously recorded profiles lost');
  const stopped = JSON.parse(await download(page, '#json'));
  const kept = stopped.rows.filter(r => r.retained);
  assert.ok(kept.length > 0 && kept.every(r => Number.isFinite(Date.parse(r.recordedAt))));
  assert.equal(await page.locator('.name .retained').count(), kept.length);
  assert.match(await download(page, '#csv'), /,recordedAt,retained\r?\n/);
  await click('#all');
  await ready();
  const data = JSON.parse(await download(page, '#json'));
  const csv = await download(page, '#csv');
  assert.equal(data.rows.length, profiles.length);
  assert.ok(data.rows.every(row => row.retained === false));
  assert.equal(csv.trim().split('\n').length, profiles.length + 1);
  assert.deepEqual(data.rows.filter(r => r.error), []);
  for (const row of data.rows) {
    const { id, timing: a, metrics: m } = row;
    assert.equal(a.totalsMs.length, 3, id);
    assert.ok(a.totalsMs.every(x => x > 0), id);
    assert.ok(a.q1Ms <= a.medianMs && a.medianMs <= a.q3Ms, id);
    assert.equal(a.steps, 180);
    assert.ok(Number.isFinite(m.finalRmsSpeed));
    if (id === 'flare') {
      assert.equal(m.endX, undefined);
      continue;
    }
    assert.ok(Math.abs(m.endX - 2.5) < 0.01, id + ' flight x ' + m.endX);
    assert.ok(m.flightErrorMm < 110, id + ' flight y ' + m.endY);
    assert.ok(m.lowTime > 0.88 && m.lowTime < 1.15, id + ' first impact ' + m.lowTime);
    assert.ok(m.relativeE > 0 && m.relativeE < 1.2, id + ' collision ' + m.relativeE);
    assert.ok(m.momentumError < 0.1, id + ' momentum ' + m.momentumError);
    if (!['nexus', 'triforge', 'physicsjs', 'bumpr'].includes(id)) {
      assert.equal(m.escaped, 0, id);
      assert.ok(Math.abs(m.meanY - 3) < 0.25, id + ' stack mean ' + m.meanY);
    }
  }
  await click('#sort');
  assert.equal(await page.locator('#sort').locator('..').getAttribute('aria-sort'), 'ascending');
  await click('[data-id="jolt"] button:first-child');
  assert.equal(await page.locator('#a').inputValue(), 'jolt');
  await click('[data-dim="2"]');
  assert.equal(await page.locator('#completed').innerText(), currentGroup(2) + ' / ' + currentGroup(2));
  await page.locator('#b').selectOption('flare');
  await click('[data-case="bounce"]');
  assert.match(await page.locator('#right .message').innerText(), /只支持/);
  assert.ok(await page.locator('#inspector').isHidden());
  assert.ok(await page.locator('[data-chart=gap]').isDisabled());
  await page.locator('#b').selectOption('matter');
  for (const w of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width: w, height: 900 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), w);
    assert.equal(await page.evaluate(() => document.querySelectorAll('canvas').length), 3);
  }
  await click('#lang');
  await page.locator('#hz').selectOption('120');
  await ready();
  assert.equal(await page.locator('#completed').innerText(), '2 / ' + currentGroup(2));
  const fresh = JSON.parse(await download(page, '#json'));
  assert.equal(fresh.rows.length, 2);
  assert.ok(fresh.rows.every(r => r.timing.steps === 360));
  await click('#measure');
  await page.locator('#loadingOverlay').waitFor({ state: 'hidden' });
  await page.locator('#toCompare').waitFor();
  assert.equal(await page.locator('#toCompare').innerText(), 'Compare engines');
  await click('#toCompare');
  await page.locator('#rows tr').first().waitFor();
  await ready();
  await click('#workbench');
  await page.locator('#loadingOverlay').waitFor({ state: 'hidden' });
  await page.locator('#toCompare').waitFor();
  assert.equal(await page.locator('#toCompare').innerText(), 'Compare engines');
  await click('#toCompare');
  await page.locator('#rows tr').first().waitFor();
  await ready();
  assert.equal(await page.locator('#completed').innerText(), '2 / ' + currentGroup(3));
  await page.close();
  console.log(offline ? 'Offline HTML' : 'Nested HTTP', profiles.length, 'profiles, replay, presets, exports, cancellation and navigation OK');
}

try {
  await exercise(false);
  await exercise(true);
  assert.deepEqual(errors, []);
} finally {
  if (errors.length) console.error(errors.slice(0, 8));
  await browser.close();
  server.close();
}
