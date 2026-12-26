import assert from 'node:assert/strict';
import test from 'node:test';
import { PerspectiveCamera, Vector3 } from 'three';
import { makeBridge } from './wasm.mjs';
import { celestial } from '../src/scales/celestial.js';
import { PoseHistory } from '../src/history.js';

function setup(b, id, trial) {
  b.clearScene();
  b.setGravityY(0);
  const scene = celestial[id](b, new PerspectiveCamera(), { target: new Vector3(), update() {} }, { trial });
  const history = new PoseHistory();
  const step = (n = 1) => {
    while (n-- > 0) {
      scene.onBeforeStep(1 / 60, history.last / 60);
      assert.ok(b.pxScene.simulate(1 / 60));
      assert.ok(b.pxScene.fetchResults(true));
      b.syncMeshes(false);
      history.record(b);
      scene.onAfterSync(history.last / 60);
    }
    return scene.metrics();
  };
  b.syncMeshes(false);
  history.record(b);
  scene.onAfterSync(0);
  return { step, scene, history };
}

for (const solver of ['TGS', 'PGS']) {
  test(solver + ' binary: both stars orbit their common barycentre on the Kepler period', async () => {
    const b = await makeBridge();
    b.rebuildWithSolver(solver);
    for (const [mass, separation] of [
      [0.55, 1.1],
      [0.25, 1.5],
      [1.5, 0.6],
    ]) {
      const { scene, step } = setup(b, 'binary', [mass, separation]);
      const prediction = scene.metrics().prediction_days;
      const theory = Math.sqrt(separation ** 3 / (1 + mass)) * 365.256;
      assert.ok(Math.abs(prediction / theory - 1) < 0.0001);
      const measured = step(Math.ceil((prediction * 86400 * 60) / 2e6) + 4);
      assert.ok(Math.abs(measured.first_orbit_days / theory - 1) < 0.001);
      assert.ok(measured.barycenter_error_au < 0.0001);
      assert.ok(Math.abs(measured.separation_au - separation) < 0.0001);
      assert.ok(scene.extraPotential() < 0);
    }
    b.clearScene();
  });

  test(solver + ' Hohmann: full burn circularizes, no burn returns to the parking orbit', async () => {
    const b = await makeBridge();
    b.rebuildWithSolver(solver);
    for (const target of [12000, 18000, 24000]) {
      for (const burn of [0, 100]) {
        const { scene, step } = setup(b, 'transfer', [target, burn]);
        const flight = scene.metrics().predicted_transfer_s;
        const halfway = Math.round((flight * 60) / 2000);
        const reached = step(halfway + 2);
        assert.ok(Math.abs(reached.radius_km / target - 1) < 0.002);
        assert.equal(reached.apoapsis_reached, 1);
        assert.equal(reached.dv2_km_s > 0, burn === 100);
        if (burn === 100) assert.ok(Math.abs(reached.speed_km_s / Math.sqrt(398600.44 / target) - 1) < 0.002);
        const back = step(halfway - 2);
        assert.ok(Math.abs(back.radius_km / (burn ? target : 8000) - 1) < 0.005);
      }
    }
    b.clearScene();
  });

  test(
    solver + ' Jupiter: mirror flybys reverse heliocentric gain at matching entry/exit radii',
    async () => {
      const b = await makeBridge();
      b.rebuildWithSolver(solver);
      const gains = [];
      for (const side of [1, -1]) {
        const { scene, step } = setup(b, 'flyby', [250000, side, 18]);
        const start = scene.metrics();
        let result = start;
        for (let i = 0; i < 900 && result.last_speed_gain_km_s == null; i++) result = step();
        const gain = result.last_speed_gain_km_s;
        assert.ok(Math.abs(result.closest_km - 250000) < 100);
        assert.ok(Math.abs(result.jupiter_frame_km_s - start.jupiter_frame_km_s) < 0.03);
        assert.ok(side * gain > 13 && side * gain < 14);
        gains.push(gain);
        assert.equal(step(140).last_speed_gain_km_s, gain);
      }
      assert.ok(Math.abs(gains[0] + gains[1]) < 0.01);
      b.clearScene();
    },
  );
}

test('Initial float rounding cannot trigger a phantom outbound crossing', async () => {
  const b = await makeBridge();
  const { scene, step } = setup(b, 'flyby', [300000, -1, 17]);
  assert.equal(scene.metrics().last_speed_gain_km_s, null);
  assert.equal(step(10).last_speed_gain_km_s, null);
  b.clearScene();
});

test('Celestial replay restores observations without applying a second gravitational kick', async () => {
  const b = await makeBridge();
  for (const id of Object.keys(celestial)) {
    const { scene, step, history } = setup(b, id);
    const before = step(90),
      after = step(660);
    const velocities = () => b.dynamicEntries.map(({ actor }) => actor.getLinearVelocity().magnitude());
    const live = velocities();
    history.show(90);
    scene.onReplay(90 / 60);
    assert.deepEqual(scene.metrics(), before);
    assert.ok(scene.readout('zh').length && scene.readout('en').length);
    history.show(history.last);
    b.syncMeshes(false);
    scene.onAfterSync(history.last / 60);
    assert.deepEqual(scene.metrics(), after);
    assert.deepEqual(velocities(), live);
    b.clearScene();
    assert.equal(b.simGroup.children.length, 0);
  }
});
