import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadWarp } from '../src/warp/runtime.js';
import { encounter, END, defaults } from '../src/warp/encounter.js';
import { comparisonTilt, flybys, pairedCsv } from '../src/warp/paired.js';

const factory = await loadWarp(readFileSync('vendor/engines/warp.wasm'));

test('comparison angle admits zero while invalid or absent values select one sky', () => {
  for (const v of [null, undefined, '', ' ', -1, 181, 'NaN', Infinity, 'oops']) {
    assert.equal(comparisonTilt(v), null);
  }
  assert.equal(comparisonTilt('0'), 0);
  assert.equal(comparisonTilt('180'), 180);
});

test('paired seeks have independent memory, reuse the control and match isolated kernels', () => {
  const worlds = flybys(factory);
  const input = { stars: 4096 };
  worlds.set(input, 155);
  const { model, peer } = worlds;
  assert.notEqual(model.x.buffer, peer.x.buffer);
  assert.equal(worlds.move(601, 12), false);
  assert.equal(model.frame, 12);
  assert.equal(peer.frame, 12);
  assert.equal(worlds.move(END), true);
  worlds.move(601);
  const isolated = encounter(factory(), { stars: 4096, tilt: 155 });
  isolated.move(601);
  assert.deepEqual(peer.x, isolated.x);
  assert.deepEqual(peer.v, isolated.v);
  assert.deepEqual(peer.x.slice(0, peer.x.length / 2), model.x.slice(0, model.x.length / 2));
  const csv = pairedCsv(model, peer).trim().split('\r\n');
  assert.equal(csv.length, 103);
  const last = csv.at(-1).split(',').map(Number);
  assert.equal(last[0], 601);
  assert.equal(last[8], last[9]);
  assert.equal(last.at(-2), model.metric.companionPct - isolated.metric.companionPct);
  assert.ok(last.at(-2) > 20);
  worlds.set(input, 25);
  assert.equal(worlds.model, model);
  assert.throws(() => pairedCsv(model, worlds.peer), /Unmatched/);
  worlds.move(601);
  assert.deepEqual(worlds.peer.x, model.x);
  assert.ok(pairedCsv(model, worlds.peer).trim().split('\r\n').slice(1).every(row => row.endsWith(',0,1')));
  worlds.set({ ...defaults, stars: 4096, peri: 12 }, 155);
  assert.notEqual(worlds.model, model);
  assert.equal(worlds.peer.config.peri, 12);
  worlds.set(input, null);
  assert.equal(worlds.peer, null);
});
