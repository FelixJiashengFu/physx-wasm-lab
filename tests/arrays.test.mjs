import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { makeBridge } from './wasm.mjs';
import { PoseHistory, seededRandom } from '../src/history.js';
import { buildScene } from '../src/scenes.js';
import { scales, zeroGravity } from '../src/large/scales.js';
import { SampleHistory, sceneSnapshot } from '../src/telemetry-data.js';

function setup(b, id, scale = 1) {
  b.setGravityY(zeroGravity.has(id) ? 0 : -9.81);
  const scene = buildScene(id, b, new THREE.PerspectiveCamera(), { target: new THREE.Vector3(), update() {} },
    { scale, random: seededRandom(12345) });
  assert.equal(b.dynamicEntries.length, scales[id][scale - 1]);
  let frame = 0;
  const dt = 1 / 60;
  function advance(n) {
    while (n--) {
      for (const k of b.kinematicEntries) k.update(frame * dt, k.actor);
      scene.onBeforeStep?.(dt, frame * dt);
      assert.ok(b.pxScene.simulate(dt));
      assert.ok(b.pxScene.fetchResults(true));
      b.syncMeshes(false);
      scene.onAfterSync(++frame * dt);
    }
    return scene.metrics();
  }
  return { scene, advance };
}

for (const solver of ['TGS', 'PGS']) {
  test(solver + ' — magnetic separation obeys 2mv/qB and conserves transverse speed', async () => {
    const b = await makeBridge();
    b.rebuildWithSolver(solver);
    const { scene, advance } = setup(b, 'spectrometer');
    scene.controls[2].onInput(0);
    for (const field of [1.6, 3.2]) {
      scene.controls[0].onInput(field);
      const data = advance(120);
      assert.ok(data.hits > 400);
      for (const [i, mean] of [data.blue_m, data.teal_m, data.orange_m].entries()) {
        assert.ok(Math.abs(mean - (1 + i / 2) * 16 / field) < 0.025);
      }
      for (const { actor } of b.dynamicEntries) assert.ok(Math.abs(actor.getLinearVelocity().magnitude() - 8) < 0.001);
    }
    scene.controls.at(-1).onClick();
    assert.equal(advance(10).hits, 0);
    assert.ok(advance(60).hits > 200);
    b.clearScene();
  });

  test(solver + ' — domains retain remanence at zero field and reverse under a strong bias', async () => {
    const b = await makeBridge();
    b.rebuildWithSolver(solver);
    const { scene, advance } = setup(b, 'domains');
    assert.ok(Math.abs(advance(8).magnetization_x) < 0.1);
    const field = scene.controls[0];
    field.onInput(40);
    assert.ok(advance(180).magnetization_x > 0.95);
    field.onInput(0);
    assert.ok(advance(90).magnetization_x > 0.9);
    field.onInput(-40);
    assert.ok(advance(210).magnetization_x < -0.9);
    scene.controls.at(-1).onClick();
    assert.ok(Math.abs(scene.metrics().magnetization_x) < 0.1);
    b.clearScene();
  });

  test(solver + ' — heavier parachutes land first and touchdown drift freezes', async () => {
    const b = await makeBridge();
    b.rebuildWithSolver(solver);
    const { scene, advance } = setup(b, 'parachutes');
    scene.controls[0].onInput(-0.8);
    assert.equal(scene.metrics().wind_m_s, -0.8);
    const early = advance(260);
    assert.ok(early.heavy_landed > early.light_landed + 30);
    const late = advance(170);
    assert.equal(late.light_landed, 72);
    assert.equal(late.heavy_landed, 72);
    assert.ok(late.light_mean_landing_s > late.heavy_mean_landing_s + 1);
    assert.ok(late.mean_drift_m < -2);
    assert.equal(advance(60).mean_drift_m, late.mean_drift_m);
    b.clearScene();
    assert.equal(b.pxScene.getNbConstraints(), 0);
  });
}

test('all new labs export their own measurements and reproduce prior readings in pose replay', async () => {
  const b = await makeBridge();
  for (const id of Object.keys(scales)) {
    const { scene, advance } = setup(b, id);
    const poses = new PoseHistory(), samples = new SampleHistory();
    let previous;
    for (let frame = 0; frame < 6; frame++) {
      if (frame) advance(1);
      poses.record(b);
      samples.pushSample(b, scene, 0, frame / 60);
      if (frame === 1) previous = scene.readout('en');
    }
    const snapshot = sceneSnapshot(b, scene, id, 5 / 60);
    const [header, ...data] = samples.toCsv().trim().split('\r\n');
    const names = header.split(','), row = data.at(-1).split(',');
    assert.equal(names.length, row.length);
    for (const [key, value] of Object.entries(snapshot.measurements)) {
      assert.ok(names.includes(key));
      assert.ok(value === null || Number.isFinite(value));
      assert.equal(row[names.indexOf(key)], value == null ? '' : String(value));
    }
    poses.show(1);
    scene.onReplay(1 / 60);
    assert.equal(scene.readout('en'), previous, id);
    poses.show(5);
    scene.onAfterSync(5 / 60);
    assert.deepEqual(scene.metrics(), snapshot.measurements);
    b.clearScene();
    assert.equal(b.actorByPtr.size, 0);
  }
});

test('max-scale beams, rotor domains and a long crosswind descent stay finite', async () => {
  const b = await makeBridge();
  for (const id of ['spectrometer', 'domains', 'parachutes']) {
    const { scene, advance } = setup(b, id, 3);
    if (id === 'parachutes') {
      scene.controls[0].onInput(-2);
      scene.controls[1].onInput(2.4);
      const stats = advance(600);
      assert.ok(stats.mean_drift_m < -8);
      assert.equal(stats.heavy_landed + stats.light_landed, 1600);
    } else advance(6);
    for (const { mesh } of b.dynamicEntries) {
      assert.ok(mesh.position.y > 0 && Number.isFinite(mesh.position.lengthSq()));
    }
    b.clearScene();
  }
});
