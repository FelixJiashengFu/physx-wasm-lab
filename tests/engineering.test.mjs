import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { makeBridge } from './wasm.mjs';
import { PoseHistory } from '../src/history.js';
import { engineering } from '../src/scales/engineering.js';

function run(b, id, trial, frames) {
  const scene = engineering[id](
    b,
    new THREE.PerspectiveCamera(),
    { target: new THREE.Vector3(), update() {} },
    { trial },
  );
  assert.equal(scene.id, id);
  assert.deepEqual(
    scene.controls.slice(0, trial.length).map((c) => c.value),
    trial,
  );
  const history = new PoseHistory();
  const initial = scene.metrics();
  history.record(b);
  for (let i = 0; i < frames; i++) {
    scene.onBeforeStep?.(1 / 60, i / 60);
    assert.ok(b.pxScene.simulate(1 / 60));
    assert.ok(b.pxScene.fetchResults(true));
    b.syncMeshes(false);
    scene.onAfterSync((i + 1) / 60);
    history.record(b);
  }
  const metrics = scene.metrics();
  assert.ok(Object.values(metrics).every(Number.isFinite));
  for (const lang of ['zh', 'en']) assert.doesNotMatch(scene.readout(lang), /undefined|NaN|Infinity/);
  history.show(0);
  scene.onReplay(0);
  assert.deepEqual(scene.metrics(), initial);
  history.show(frames);
  b.syncMeshes(false);
  scene.onAfterSync(frames / 60);
  assert.deepEqual(scene.metrics(), metrics);
  b.clearScene();
  assert.equal(b.simGroup.children.length, 0);
  assert.equal(b.actorByPtr.size, 0);
  return metrics;
}

for (const solver of ['TGS', 'PGS']) {
  test(solver + ' — a higher barrier intercepts the same seeded rockslide', async () => {
    const b = await makeBridge();
    b.rebuildWithSolver(solver);
    const open = run(b, 'rockfall', [0], 320);
    const low = run(b, 'rockfall', [60], 320);
    const high = run(b, 'rockfall', [300], 320);
    assert.equal(open.rock_count, 72);
    assert.ok(open.crossed_percent > 90);
    assert.ok(open.crossed_count > low.crossed_count && low.crossed_count > high.crossed_count);
    assert.equal(high.crossed_count, 0);
  });

  test(solver + ' — tuning the roof mass reduces resonant peak sway', async () => {
    const b = await makeBridge();
    b.rebuildWithSolver(solver);
    const tuned = run(b, 'damper', [10, 95, 12], 720);
    const mistuned = run(b, 'damper', [10, 50, 12], 720);
    assert.ok(tuned.tuned_peak_m < tuned.bare_peak_m * 0.4);
    assert.ok(mistuned.tuned_peak_m > 2 * tuned.tuned_peak_m);
    assert.ok(Math.abs(tuned.bare_peak_m - mistuned.bare_peak_m) < 0.01);
  });

  test(solver + ' — speed at rail exit agrees with v² = 2as and drag reduces range', async () => {
    const b = await makeBridge();
    b.rebuildWithSolver(solver);
    const clear = run(b, 'launch', [9, 24, 0], 300);
    const drag = run(b, 'launch', [9, 24, 0.06], 300);
    const slow = run(b, 'launch', [6, 24, 0], 300);
    assert.ok(Math.abs(clear.exit_speed_m_s - Math.sqrt(2 * 9 * 700)) < 2);
    assert.ok(clear.range_m > 1400 && clear.range_m < 1600);
    assert.ok(clear.range_m > drag.range_m * 1.3);
    assert.ok(clear.range_m > slow.range_m);
    assert.ok(clear.peak_height_m > slow.peak_height_m);
  });
}
