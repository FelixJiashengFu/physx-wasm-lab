import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { makeBridge } from './wasm.mjs';
import { buildScene } from '../src/scenes.js';
import { modes, profileFor } from '../src/scales/profiles.js';
import { zeroGravity } from '../src/large/scales.js';
import { computeMechanicalEnergy, sceneSnapshot, SampleHistory } from '../src/telemetry-data.js';
import { scenes } from '../src/i18n.js';
import { parseSetup } from '../src/recipe.js';

function start(b, id, trial) {
  b.setGravityY(zeroGravity.has(id) ? 0 : -9.81);
  const scene = buildScene(
    id,
    b,
    new THREE.PerspectiveCamera(),
    { target: new THREE.Vector3(), update() {} },
    { trial },
  );
  let frame = 0;
  const n = scene.profile.substeps;
  return {
    scene,
    step() {
      for (let j = 0; j < n; j++) {
        const time = (frame + j / n) / 60;
        for (const k of b.kinematicEntries) k.update(time, k.actor);
        scene.onBeforeStep?.(1 / 60 / n, time);
        assert.ok(b.pxScene.simulate(1 / 60 / n));
        assert.ok(b.pxScene.fetchResults(true));
      }
      b.syncMeshes(false);
      scene.onAfterSync(++frame / 60);
      return scene.metrics();
    },
  };
}

for (const solver of ['TGS', 'PGS']) {
  test(solver + ' — launch speed determines whether the loop is completed', async () => {
    const b = await makeBridge();
    b.rebuildWithSolver(solver);
    for (const [v, pass] of [
      [9, 0],
      [14, 1],
    ]) {
      const { step, scene } = start(b, 'loop', [v]);
      assert.equal(scene.controls[0].value, v);
      for (let i = 0; i < 160; i++) step();
      assert.equal(scene.metrics().crossed_top, pass);
      assert.ok(Math.abs(scene.metrics().ideal_threshold_m_s - 12.43) < 0.01);
    }
    b.clearScene();
  });
  test(solver + ' — coupling transfers oscillation to the second cart', async () => {
    const b = await makeBridge();
    b.rebuildWithSolver(solver);
    for (const coupling of [0, 6]) {
      const { step, scene } = start(b, 'beats');
      scene.controls[0].onInput(coupling);
      let max = 0;
      for (let i = 0; i < 225; i++) max = Math.max(max, Math.abs(step().orange_m));
      assert.ok(coupling ? max > 1.4 && max < 1.75 : max < 0.001);
    }
    b.clearScene();
  });
  test(solver + ' — breaking the rack sends momentum into the coloured balls', async () => {
    const b = await makeBridge();
    b.rebuildWithSolver(solver);
    const { step, scene } = start(b, 'breakshot');
    assert.equal(step().moving_colored_balls, 0);
    scene.controls.at(-1).onClick();
    let max = 0;
    for (let i = 0; i < 120; i++) max = Math.max(max, step().moving_colored_balls);
    assert.ok(max >= 10);
    assert.ok(scene.metrics().rack_rms_m > 0.5);
    b.clearScene();
  });
}
test('all 12 scale labs load, export SI and restore the floor on return from space', async () => {
  const b = await makeBridge();
  assert.equal(Object.keys(scenes).length, 36);
  for (const [mode, { ids }] of Object.entries(modes)) {
    assert.equal(ids.length, 3);
    for (const id of ids) {
      assert.equal(parseSetup('#' + id).id, id);
      const { scene, step } = start(b, id);
      assert.equal(scene.id, id);
      const p = profileFor(id);
      assert.equal(p.mode, mode);
      step();
      const snap = sceneSnapshot(b, scene, id, 1 / 60);
      assert.equal(snap.scale.mode, mode);
      assert.equal(snap.simTimeSec, p.T / 60);
      const e = b.dynamicEntries[0],
        body = snap.rigidBodies[0];
      assert.equal(body.mass, e.actor.getMass() * p.M);
      assert.equal(body.position[0], e.mesh.position.x * p.L);
      assert.equal(body.dims[0], e.dims[0] * p.L);
      assert.equal(body.linearVelocity[0], e.actor.getLinearVelocity().get_x() * p.speed);
      const recorded = new SampleHistory();
      recorded.pushSample(b, scene, 1, 1 / 60);
      const [cols, data] = recorded
        .toCsv()
        .trim()
        .split('\r\n')
        .map((r) => r.split(','));
      assert.equal(cols.length, data.length);
      assert.equal(data[cols.indexOf('scale_mode')], mode);
      assert.ok(Math.abs(+data[0] - snap.simTimeSec) < 1e-8);
      const energy = computeMechanicalEnergy(b, scene);
      assert.ok(Number.isFinite(energy.total));
      if (mode === 'celestial') assert.ok(energy.pe < 0);
      if (id === 'binary') assert.ok(Math.abs(energy.ke * 2 + energy.pe) < Math.abs(energy.pe) * 1e-4);
    }
  }
  const ray = () => b.raycast(new THREE.Vector3(25, 2, 0), new THREE.Vector3(0, -1, 0), 4);
  assert.ok(!ray());
  buildScene('stack', b, new THREE.PerspectiveCamera(), { target: new THREE.Vector3(), update() {} });
  assert.ok(ray());
  b.clearScene();
});
