import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { verifySweep } from './sweep.mjs';
import { verifyEngine } from './engine.mjs';
import { scales, zeroGravity } from '../src/large/scales.js';

const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || (existsSync(chrome) ? chrome : undefined),
  args: ['--enable-unsafe-swiftshader'],
});
const errors = [];
try {
  await verifyEngine(browser);
  await verifySweep(browser);
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.setDefaultTimeout(40000);
  page.on('pageerror', e => errors.push(e.stack));
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
  const origin = 'http://lab.test';
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) {
      errors.push('Unexpected external request ' + url.href);
      return route.abort();
    }
    const name = url.pathname === '/' ? '/index.html' : url.pathname;
    return route.fulfill({ path: fileURLToPath(new URL('../dist' + name, import.meta.url)) });
  });
  const ready = () => page.locator('#loadingOverlay').waitFor({ state: 'hidden' });
  const click = selector => page.locator(selector).evaluate(el => el.click());
  const steps = n => page.evaluate(count => {
    const step = document.getElementById('stepOnceBtn');
    for (let i = 0; i < count; i++) step.click();
  }, n);
  const download = async selector => {
    const [file] = await Promise.all([page.waitForEvent('download'), click(selector)]);
    return readFile(await file.path());
  };
  const goto = async params => {
    await page.goto(origin + '/measure.html?' + params);
    await ready();
  };
  // Pre-merge shared links use the root path and query-string settings.
  await page.goto(origin + '/?scene=bridge&paused=1');
  await page.waitForURL(origin + '/measure.html?scene=bridge&paused=1');
  await ready();
  assert.equal(await page.locator('#toWorkbench').getAttribute('href'), origin + '/index.html#bridge');
  assert.equal(await page.locator('.preset-btn').count(), 12);
  assert.ok(await page.locator('.preset-btn img').evaluateAll(images => images.every(img => img.naturalWidth > 0)));
  assert.equal(await page.inputValue('#channel'), 'signal');
  await steps(120);
  assert.equal(await page.textContent('#clock'), '2.00 s');
  await click('#states summary');
  await click('#next');
  assert.equal(await page.textContent('#range'), '9–16 / 17');
  await click('#next');
  await click('#telemetryBody button');
  assert.match(await page.textContent('#pickedBadge'), /Rolling_load/);
  await click('#clearPick');
  await click('#states summary');
  await page.locator('#sweepOpen').click();
  await page.locator('#sweepRun').click();
  await page.waitForFunction(() => !document.getElementById('sweepCsv').disabled);
  assert.equal(await page.locator('#sweepPlot circle').count(), 10);
  const sweepCsv = String(await download('#sweepCsv')).trim().split(/\r?\n/);
  assert.equal(sweepCsv.length, 11);
  assert.match(sweepCsv[0], /peak_sag_cm/);
  assert.ok(sweepCsv.every(line => line.split(',').length === sweepCsv[0].split(',').length));
  await page.keyboard.press('Escape');
  assert.equal(await page.textContent('#clock'), '2.00 s');
  await click('#pin');
  await page.locator('[data-param=mass]').fill('38');
  await page.locator('[data-param=mass]').dispatchEvent('change');
  await click('[data-solver=PGS]');
  assert.match(await page.textContent('#reference'), /TGS/);
  assert.equal(await page.textContent('#clock'), '0.00 s');
  await steps(30);
  const csv = String(await download('#csv')).trim().split(/\r?\n/);
  assert.equal(csv.length, 32);
  assert.match(csv[0], /midspan_sag_cm/);
  assert.match(csv.at(-1), /^bridge,PGS,0.5,/);
  const json = JSON.parse(await download('#exportJsonBtn'));
  assert.equal(json.rigidBodies.find(entry => entry.label === 'Rolling_load').mass, 38);
  assert.equal(json.simTimeSec, 0.5);
  assert.equal((await download('#screenshot')).readUInt32BE(0), 0x89504e47);
  await click('#expandScope');
  assert.ok(await page.locator('#scopeModal[open]').count());
  await page.keyboard.press('Escape');
  await page.locator('#scopeHome #scope').waitFor();
  await click('#langToggleBtn');
  await click('#share');
  const url = new URL(await page.inputValue('#link'));
  assert.equal(url.searchParams.get('mass'), '38');
  url.searchParams.set('paused', '1');
  await goto(url.searchParams);
  assert.equal(await page.inputValue('[data-param=mass]'), '38');
  assert.ok(await page.locator('[data-solver=PGS].active').count());
  assert.equal(await page.locator('html').getAttribute('lang'), 'en');

  // A real pointer ray hits the bridge's moving load near the center after two seconds.
  await click('[data-solver=TGS]');
  await click('#defaults');
  await steps(120);
  await page.locator('#viewport').click({ position: { x: 396, y: 377 } });
  assert.match(await page.textContent('#pickedBadge'), /Rolling_load|Deck_/);
  await click('#follow');
  await steps(3);
  await click('#clearPick');
  await click('[data-tool=grab]');
  await click('#resetSceneBtn');
  await steps(120);
  const rect = await page.locator('#viewport').boundingBox();
  await page.mouse.move(rect.x + 396, rect.y + 377);
  await page.mouse.down();
  assert.ok(await page.locator('#viewport.grabbing').count());
  await page.mouse.move(rect.x + 370, rect.y + 348);
  await steps(2);
  await page.mouse.up();
  assert.equal(await page.locator('#viewport.grabbing').count(), 0);
  await click('[data-tool=blast]');
  await page.locator('#viewport').click({ position: { x: 420, y: 387 } });
  await steps(2);
  await click('[data-tool=shoot]');
  await click('#tuneTools');
  await page.locator('#shotMass').fill('23');
  await click('#tuneTools');
  await page.locator('#viewport').click({ position: { x: 400, y: 380 } });
  await steps(2);
  const bodies = JSON.parse(await download('#exportJsonBtn')).rigidBodies;
  assert.equal(bodies.length, 18);
  assert.equal(bodies.at(-1).mass, 23);
  await click('#debugLinesChk');
  await steps(1);
  await click('#debugLinesChk');
  await click('#sleepColorChk');

  const scenes = await page.locator('.preset-btn').evaluateAll(items => items.map(n => n.dataset.scene));
  for (const solver of ['TGS', 'PGS']) {
    await click('[data-solver=' + solver + ']');
    for (const scene of scenes) {
      await click('[data-scene=' + scene + ']');
      await steps(6);
      assert.equal(await page.textContent('#clock'), '0.10 s', scene);
      assert.doesNotMatch(await page.textContent('#scopeLegend'), /NaN|Infinity/);
      assert.equal(await page.locator('#reference').isVisible(), false);
      if (scene === 'articulation') {
        assert.equal(await page.inputValue('#channel'), 'joints');
        await click('#states summary');
        assert.equal(await page.locator('#telemetryBody tr').count(), 4);
        await click('#states summary');
      }
      if (scene === 'orbital') {
        assert.equal(await page.inputValue('#gravSlider'), '0');
        await click('#injectOrbitBtn');
        await steps(1);
        assert.match(await page.textContent('#mActors'), /\/ 60$/);
      }
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('#menu').click();
  await page.locator('[data-scene=wave]').click();
  assert.equal(await page.locator('#library').isVisible(), false);
  assert.equal(await page.locator('#toWorkbench').getAttribute('href'), origin + '/index.html#pendulum');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.locator('#focus').click();
  assert.equal(await page.locator('#controlDock').isVisible(), false);
  await page.keyboard.press('Escape');
  await click('#pauseBtn');
  await page.waitForFunction(() => parseFloat(document.querySelector('#clock').textContent) > 0.15);
  await click('#pauseBtn');
  await page.locator('#menu').click();
  await page.locator('#toWorkbench').click();
  await page.waitForURL(origin + '/index.html#pendulum');
  await ready();
  assert.ok(await page.locator('[data-scene=pendulum].active').count());
  await page.close();
  const context = await browser.newContext({ offline: true });
  const offline = await context.newPage();
  offline.setDefaultTimeout(40000);
  offline.on('pageerror', e => errors.push(e.stack));
  // Some managed browsers disable file: URLs. In that environment, serve
  // exactly the single artifact from memory, with network access still off.
  const file = new URL('../dist/PhysX-Lab.html', import.meta.url);
  const address = process.env.TEST_SINGLE_HTML_IN_MEMORY
    ? 'https://standalone.test/PhysX-Lab.html'
    : file.href;
  if (address !== file.href) {
    await offline.route(address + '*', route =>
      route.fulfill({ path: fileURLToPath(file), contentType: 'text/html' }));
  }
  offline.on('request', request => {
    const url = request.url();
    if (url.split(/[?#]/)[0] !== address && !/^(blob:|data:)/.test(url)) errors.push(url);
  });
  await offline.goto(address + '?scene=incline&paused=1');
  await offline.locator('#loadingOverlay').waitFor({ state: 'hidden' });
  assert.equal(await offline.textContent('#sceneTitle'), '双轨斜面');
  assert.ok((await offline.locator('#toWorkbench').getAttribute('href')).endsWith('PhysX-Lab.html#friction'));
  await offline.locator('#share').click();
  assert.match(await offline.inputValue('#link'), /^\?scene=incline/);
  await offline.locator('#link').fill('?scene=wave&count=42&angle=oops&solver=PGS&lang=en&paused=1');
  await Promise.all([offline.waitForURL('**/*?scene=wave**'), offline.locator('#loadLink').click()]);
  await offline.locator('#loadingOverlay').waitFor({ state: 'hidden' });
  assert.equal(await offline.inputValue('[data-param=count]'), '14');
  assert.equal(await offline.inputValue('[data-param=angle]'), '35');
  assert.equal(await offline.textContent('#engineBadge'), 'WASM · PGS');
  await offline.locator('#sweepOpen').click();
  await offline.locator('#sweepRun').click();
  await offline.waitForFunction(() => !document.getElementById('sweepCsv').disabled);
  assert.equal(await offline.locator('#sweepPlot circle[data-source=simulation]').count(), 10);
  assert.equal(await offline.locator('#sweepPlot circle[data-source=ideal]').count(), 5);
  await offline.keyboard.press('Escape');
  await offline.evaluate(() => {
    for (const button of document.querySelectorAll('.preset-btn')) {
      button.click();
      document.getElementById('stepOnceBtn').click();
    }
  });
  assert.ok(await offline.locator('.preset-btn img').evaluateAll(imgs => imgs.length === 12 && imgs.every(i => i.naturalWidth > 0)));
  // Re-open at the workbench entry. The other view and all textures must
  // come from the same standalone HTML even when networking is disabled.
  await offline.goto(address + '#bridge?c0=36&solver=PGS');
  await offline.locator('#loadingOverlay').waitFor({ state:'hidden' });
  assert.equal(await offline.locator('[data-scene]').count(), 36);
  assert.ok(await offline.locator('[data-scene] img').evaluateAll(imgs => imgs.every(i => i.naturalWidth > 0)));
  assert.equal(await offline.locator('#customControls input').first().inputValue(), '36');
  for (const [id, counts] of Object.entries(scales)) {
    const state = await offline.evaluate(id => {
      const $ = selector => document.querySelector(selector);
      $('[data-scene="' + id + '"]').click();
      $('#pauseBtn').click();
      const normal = $('#mActors').textContent;
      $('[data-scale="1"]').click();
      $('#customControls button').click();
      $('#pauseBtn').click();
      for (let i = 0; i < 4; i++) $('#stepOnceBtn').click();
      $('#timeline').value = 1;
      $('#timeline').dispatchEvent(new Event('input'));
      const replay = $('#readout').textContent;
      $('#returnLive').click();
      $('#pauseBtn').click();
      $('[data-solver=TGS]').click();
      $('#stepOnceBtn').click();
      return {
        normal, replay, small: $('#mActors').textContent, gravity: Number($('#gravSlider').value),
        pressed: $('[data-scale="1"]').getAttribute('aria-pressed'), live: $('#readout').textContent,
      };
    }, id);
    assert.equal(state.pressed, 'true');
    assert.equal(state.gravity, zeroGravity.has(id) ? 0 : -9.81);
    assert.ok(state.normal.endsWith('/ ' + counts[1]) && state.small.endsWith('/ ' + counts[0]), id);
    for (const reading of [state.replay, state.live]) {
      assert.ok(reading && !/NaN|Infinity|undefined/.test(reading), id + ' ' + reading);
    }
  }
  await offline.goto(address + '#bridge?c0=36&solver=PGS');
  await offline.locator('[data-scene=bridge].active').waitFor();
  await offline.locator('#measureTrial').click();
  await offline.waitForURL('**/*?scene=bridge**');
  await offline.locator('#loadingOverlay').waitFor({ state:'hidden' });
  assert.equal(await offline.inputValue('[data-param=mass]'), '36');
  assert.equal(await offline.textContent('#engineBadge'), 'WASM · PGS');
  await context.close();
  console.log('Standalone HTML passed with networking disabled, including offline setup import.');
  assert.deepEqual(errors, []);
  console.log('12 scenes × 2 solvers, picking, shooting, pinning, exports, links and mobile layout passed.');
} finally {
  await browser.close();
}
