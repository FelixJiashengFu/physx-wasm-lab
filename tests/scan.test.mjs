import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { loadWarp } from '../src/warp/runtime.js';
import { encounter, END, PASSAGE, SAMPLE } from '../src/warp/encounter.js';
import { angles, columns, sampleAt, extremes, scanRow, scanCsv } from '../src/warp/scan.js';

const factory = await loadWarp(readFileSync('vendor/engines/warp.wasm'));

test('scan columns include both endpoints, do not interpolate, and select the right edge', () => {
  assert.equal(sampleAt(-1), 0);
  assert.equal(sampleAt(1), columns - 1);
  assert.equal(sampleAt(.5), 80);
  for (let i = 0; i < columns; i++) assert.equal(sampleAt((i + .5) / columns), i);
});

test('all scan rows match direct flybys and a tilt change leaves the primary disk invariant', () => {
  const config = { stars: 4096, peri: 18, ratio: 1.15 };
  const reactor = factory();
  const rows = angles.map(tilt => scanRow(reactor, config, tilt));
  assert.equal(rows.length, 15);
  const primary = rows[0].samples.map(s => s.primaryPct);
  assert.equal(primary.length, columns);
  for (const row of rows) {
    const run = encounter(factory(), { ...config, tilt: row.tilt });
    run.move(END);
    assert.deepEqual(row.samples, run.samples);
    assert.deepEqual(row.samples.map(s => s.primaryPct), primary);
    assert.equal(row.samples[PASSAGE / SAMPLE].separationKpc, config.peri);
  }
  assert.equal(extremes(rows, 0).gap, 0);
  const { high, low, gap } = extremes(rows, 100);
  assert.equal(high.value, Math.max(...rows.map(row => row.samples[100].companionPct)));
  assert.equal(low.value, Math.min(...rows.map(row => row.samples[100].companionPct)));
  assert.ok(gap > 1);
  const csv = scanCsv(config, rows).trim().split('\r\n');
  assert.equal(csv.length, rows.length * columns + 1);
  assert.match(csv.at(-1), /^180,960,.*4096,18,1.15,1$/);
  assert.doesNotMatch(csv.join(''), /NaN|undefined|Infinity/);
});
