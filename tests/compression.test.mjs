import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { PoseHistory } from '../src/history.js';
import { buildCompression } from '../src/large/compression.js';
import { makeBridge } from './wasm.mjs';

function gasTrial(b, scale) {
  const camera = new THREE.PerspectiveCamera();
  const orbit = { target: new THREE.Vector3(), update() {} };
  const gas = buildCompression(b, camera, orbit, { scale });
  const piston = b.kinematicEntries[0];
  const cloud = b.simGroup.children.find((m) => m.isInstancedMesh);
  const history = new PoseHistory();
  let frame = 0;
  history.record(b);
  function step(n) {
    for (let i = 0; i < n; i++) {
      piston.update(frame / 60, piston.actor);
      gas.onBeforeStep(1 / 60, frame / 60);
      assert.ok(b.pxScene.simulate(1 / 60));
      assert.ok(b.pxScene.fetchResults(true));
      b.syncMeshes(false);
      gas.onAfterSync(++frame / 60);
      history.record(b);
    }
    return gas.metrics();
  }
  return { gas, piston, cloud, history, step };
}

for (const solver of ['TGS', 'PGS']) {
  test('compression ' + solver + ' — isothermal endpoints and heating at fixed volume', async () => {
    const b = await makeBridge();
    b.rebuildWithSolver(solver);
    b.setGravityY(0);
    const { gas, cloud, step, history } = gasTrial(b, 1);
    const [, speed, bath, toggle] = gas.controls;
    const initial = step(60);
    const palette = cloud.instanceColor.array.slice();
    assert.equal(initial.volume_m3, 1800);
    assert.ok(Math.abs(initial.thermal_rms_m_s - 6) < 0.12);
    assert.ok(Math.abs(initial.kinetic_pressure_pa - 0.196) < 0.01);
    assert.equal(cloud.count, 588);
    toggle.onClick();
    assert.ok(Math.abs(step(60).volume_m3 - 1500) < 0.01);
    const compressed = step(240);
    assert.equal(compressed.volume_m3, 900);
    assert.ok(Math.abs(compressed.kinetic_pressure_pa / initial.kinetic_pressure_pa - 2) < 0.1);
    bath.onInput(9);
    const hot = step(120);
    assert.equal(hot.volume_m3, 900);
    assert.ok(Math.abs(hot.thermal_rms_m_s - 9) < 0.3);
    assert.ok(Math.abs(hot.kinetic_pressure_pa / compressed.kinetic_pressure_pa - 2.25) < 0.2);
    assert.notDeepEqual(cloud.instanceColor.array, palette);

    // Seeking must not advance the thermostat or relocate the live piston.
    history.show(60);
    gas.onReplay(1);
    assert.deepEqual(gas.metrics(), initial);
    assert.deepEqual(cloud.instanceColor.array, palette);
    assert.equal(b.kinematicEntries[0].actor.getGlobalPose().get_p().get_x(), -1.75);
    history.show(history.last);
    gas.onAfterSync(history.last / 60);
    assert.deepEqual(gas.metrics(), hot);
    speed.onInput(4.5);
    toggle.onClick();
    assert.equal(step(120).volume_m3, 1800);
    b.clearScene();
    assert.equal(b.actorByPtr.size, 0);
    assert.equal(b.simGroup.children.length, 0);
  });

  test('compression ' + solver + ' — maximum charge, fast piston, sealed corners', async () => {
    const b = await makeBridge();
    b.rebuildWithSolver(solver);
    b.setGravityY(0);
    const { gas, cloud, piston, step } = gasTrial(b, 3);
    assert.equal(b.dynamicEntries.length, 7168);
    assert.equal(cloud.count, b.dynamicEntries.length);
    const [fraction, speed, bath, toggle] = gas.controls;
    fraction.onInput(35);
    speed.onInput(5);
    bath.onInput(10);
    toggle.onClick();
    const compressed = step(150);
    assert.ok(Math.abs(compressed.volume_m3 - 630) < 0.01);
    const matrix = new THREE.Matrix4();
    const point = new THREE.Vector3();
    for (const [i, { mesh: { position: p } }] of b.dynamicEntries.entries()) {
      cloud.getMatrixAt(i, matrix);
      assert.ok(point.setFromMatrixPosition(matrix).distanceTo(p) < 1e-5);
      // A discrete solver can leave a temporary overlap with a wall.
      assert.ok(p.x >= -11.3 && p.x <= piston.mesh.position.x + 0.05);
      assert.ok(Math.abs(p.z) < 5.3 && Math.abs(p.y - 6.5) < 5.3);
    }
    b.clearScene();
  });
}
