// Exercise the public, bilingual UI and export the underlying measurements.
// Pass --out <new-directory> for a fresh run or --check to verify examples.
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { launch, serve } from './compare-browser.mjs';
import { sweepSeconds } from '../src/sweep.js';

const [action, directory] = process.argv.slice(2);
if (action !== '--check' && !(action === '--out' && directory)) {
  throw Error('Pass --out <new-directory> or --check');
}
if (action === '--out') await mkdir(resolve(directory));
const browser = await launch();
const server = await serve();
const variables = {
  bridge: 'mass', wave: 'length', quake: 'floors', projectile: 'angle', incline: 'frictionA', collision: 'restitution',
};
try {
  const page = await browser.newPage({ acceptDownloads: true, viewport: { width: 1320, height: 980 } });
  page.setDefaultTimeout(90000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text().slice(0, 180)); });
  for (const [scene, sweep] of Object.entries(variables)) {
    const query = new URLSearchParams({ scene, lang: 'en', paused: 1, sweep, sweepCount: 9, sweepRate: 'both' });
    await page.goto(server.base + 'measure.html?' + query);
    await page.locator('#sweepDialog[open]').waitFor();
    await page.locator('#sweepRun').click();
    await page.locator('#sweepCsv:enabled').waitFor();
    const [file] = await Promise.all([page.waitForEvent('download'), page.locator('#sweepCsv').click()]);
    const text = (await readFile(await file.path(), 'utf8')).replaceAll('\r\n', '\n');
    const [head, ...lines] = text.trim().split('\n').map(row => row.split(','));
    assert.equal(lines.length, 36);
    const records = lines.map(row => Object.fromEntries(head.map((field, i) => [field, row[i]])));
    const metric = head.at(-6);
    const keys = new Set();
    for (const row of records) {
      assert.equal(row.scene, scene);
      assert.equal(row.swept_key, sweep);
      assert.equal(+row.steps, sweepSeconds[scene] * +row.hz);
      keys.add([row.solver, row.hz, row[sweep]].join('/'));
      if (row[metric] === '') assert.equal(scene, 'incline');
      else assert.ok(Number.isFinite(+row[metric]));
    }
    assert.equal(keys.size, records.length);
    const name = scene + '.csv';
    if (action === '--out') await writeFile(resolve(directory, name), text, { flag: 'wx' });
    else {
      const archived = await readFile(new URL('../examples/step-rates/' + name, import.meta.url), 'utf8');
      assert.equal(text, archived.replaceAll('\r\n', '\n'), name);
    }
    console.log(name, records.length, 'trials,', records.filter(r => r[metric] !== '').length, 'readings');
  }
  assert.deepEqual(errors, []);
  console.log('Reproduced with Chromium', browser.version());
} finally {
  await browser.close();
  server.close();
}
