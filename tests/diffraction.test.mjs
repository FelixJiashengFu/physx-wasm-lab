import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { PoseHistory } from '../src/history.js';
import { buildDiffraction } from '../src/large/diffraction.js';
import { makeBridge } from './wasm.mjs';

function tank(b, scale) {
  return buildDiffraction(b, new THREE.PerspectiveCamera(), { target: new THREE.Vector3(), update() {} }, { scale });
}

function step(b, scene, n = 1) {
  for (let i = 0; i < n; i++) {
    scene.onBeforeStep(1 / 60);
    assert.ok(b.pxScene.simulate(1 / 60));
    assert.ok(b.pxScene.fetchResults(true));
  }
  b.syncMeshes(false);
  scene.onAfterSync();
}

for (const solver of ['TGS', 'PGS']) {
  test('diffraction ' + solver + ' — sealed wall, propagation, interference and replay', async () => {
    const b = await makeBridge();
    b.rebuildWithSolver(solver);
    b.setGravityY(0);
    const scene = tank(b, 1);
    const [frequency, width, spacing, toggle] = scene.controls;
    const poses = new PoseHistory();
    assert.equal(b.dynamicEntries.length, 1080);
    width.onInput(0);
    step(b, scene, 30);
    assert.equal(scene.metrics().slit_count, 0);
    assert.equal(scene.metrics().detector_rms_m, 0, 'a sealed wall decouples the two halves');
    assert.ok(b.dynamicEntries.some(({ mesh }) => mesh.position.y > 1.6), 'the source is still running');
    width.onInput(1.6);
    step(b, scene, 25);
    assert.ok(scene.metrics().detector_rms_m < 1e-5, 'the signal needs time to travel from the wall');
    step(b, scene, 202);
    const amplitude = (row) => b.dynamicEntries[row * 40 + 34].mesh.position.y - 1.5;
    let center = 0, dark = 0, other = 0;
    for (let i = 0; i < 25; i++) { // One cycle at 2.4 Hz
      step(b, scene);
      center += amplitude(13) ** 2;
      dark += amplitude(6) ** 2;
      other += amplitude(20) ** 2;
    }
    assert.ok(center > 0.01 && center > 4 * dark, 'strong central fringe with off-axis cancellation');
    assert.ok(Math.abs(dark - other) < 0.0001, 'symmetric fringes');
    assert.ok(Math.abs(scene.metrics().nominal_wavelength_m - 3.5) < 1e-10);
    const double = scene.metrics();
    poses.record(b);
    step(b, scene);
    toggle.onClick();
    frequency.onInput(3);
    spacing.onInput(8);
    step(b, scene, 5);
    assert.match(scene.readout('zh'), /单缝/);
    assert.equal(scene.metrics().drive_hz, 3);
    poses.show(0);
    scene.onReplay(282 / 60);
    assert.deepEqual(scene.metrics(), double);
    b.syncMeshes(false);
    scene.onAfterSync();
    assert.equal(scene.metrics().slit_count, 1);
    b.clearScene();
    assert.equal(b.simGroup.children.length, 0);
    assert.equal(b.actorByPtr.size, 0);
  });
}

test('diffraction — every high-resolution vertex tracks one vertically guided WASM actor', async () => {
  const b = await makeBridge();
  const scene = tank(b, 3);
  assert.equal(b.dynamicEntries.length, 6240);
  const positions = b.simGroup.getObjectByName('Displacement').geometry.attributes.position;
  const sample = b.dynamicEntries[500];
  const before = sample.mesh.position.clone();
  sample.actor.addForce(b.scratchVec(3, 1, 2), b.PhysX.PxForceModeEnum.eIMPULSE, true);
  step(b, scene, 10);
  assert.ok(Math.abs(sample.mesh.position.x - before.x) < 1e-6);
  assert.ok(Math.abs(sample.mesh.position.z - before.z) < 1e-6);
  assert.notEqual(sample.mesh.position.y, before.y);
  const p = new THREE.Vector3();
  b.dynamicEntries.forEach(({ mesh }, i) => {
    assert.ok(p.fromBufferAttribute(positions, i).distanceTo(mesh.position) < 1e-5);
    assert.ok(p.y > 0.8 && p.y < 2.2);
  });
  b.clearScene();
});
