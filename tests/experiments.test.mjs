import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildScene } from '../src/scenes.js';
import { seededRandom } from '../src/history.js';
import { makeBridge } from './wasm.mjs';

// Observe the real scene at fixed simulation times. Tolerances allow different
// contact timing and settling error between the two constraint solvers.
function experiment(id, description, check) {
  test(id + ' — ' + description, async () => {
    const b = await makeBridge();
    for (const solver of ['TGS', 'PGS']) {
      b.rebuildWithSolver(solver);
      const controls = { target: new THREE.Vector3(), update() {} };
      const scene = buildScene(id, b, new THREE.PerspectiveCamera(), controls, { random: seededRandom(12345) });
      const dt = 1 / 60;
      let frame = 0;
      function advance(steps) {
        for (let i = 0; i < steps; i++, frame++) {
          for (const k of b.kinematicEntries) k.update(frame * dt, k.actor);
          scene.onBeforeStep?.(dt, frame * dt);
          b.pxScene.simulate(dt);
          b.pxScene.fetchResults(true);
          b.syncMeshes(false);
          scene.onAfterSync?.();
        }
      }
      try {
        check(scene, b.dynamicEntries, advance);
      } catch (error) {
        error.message = solver + ': ' + error.message;
        throw error;
      } finally {
        scene.dispose?.();
        b.clearScene();
      }
    }
  });
}

experiment(
  'stack',
  'tower settles before the trigger and the cascade reaches the last tile',
  (scene, bodies, advance) => {
    const blocks = bodies.filter((b) => b.label.startsWith('Block_'));
    const initial = blocks.map((b) => b.mesh.position.clone());
    assert.equal(blocks.length, 72);
    assert.equal(scene.tiles.length, 16);
    advance(120);
    assert.equal(scene.fallen(), 0);
    assert.ok(blocks.every((b, i) => b.mesh.position.distanceTo(initial[i]) < 0.05));
    const last = scene.tiles.at(-1).mesh.position;
    const before = last.clone();
    scene.start();
    advance(60);
    assert.ok(scene.fallen() > 0);
    assert.ok(last.distanceTo(before) < 0.01);
    advance(180);
    assert.ok(scene.fallen() >= 12); // the last few tiles can lean against the tower
    assert.ok(last.distanceTo(before) > 0.05);
  },
);

experiment('wrecking', 'the released ball swings down and strikes the citadel', (scene, bodies, advance) => {
  const ball = bodies.find((b) => b.label === 'WreckingBall').mesh.position;
  const pillars = bodies.filter((b) => b.label.startsWith('Pillar_'));
  const start = ball.clone();
  const anchor = new THREE.Vector3(-2, 8.52, 0);
  const reach = start.distanceTo(anchor);
  function swing(steps) {
    for (let i = 0; i < steps; i++) {
      advance(1);
      assert.ok(ball.distanceTo(anchor) < reach + 0.1, 'suspension should not stretch excessively');
    }
  }
  const initial = pillars.map((b) => b.mesh.position.clone());
  swing(60);
  assert.ok(ball.y < start.y - 1 && ball.x > start.x + 1);
  assert.ok(pillars.every((b, i) => b.mesh.position.distanceTo(initial[i]) < 0.1));
  swing(120);
  assert.ok(pillars.some((b, i) => b.mesh.position.distanceTo(initial[i]) > 0.5));
});

experiment(
  'pendulum',
  'measured periods match independent hinge crossings and reset on release',
  (scene, bodies, advance) => {
    const ends = [bodies[0].mesh.position, bodies.at(-1).mesh.position];
    const crossings = [[], []];
    for (let frame = 1; frame <= 360; frame++) {
      const previous = ends.map((p) => p.z);
      advance(1);
      ends.forEach((p, i) => {
        if (previous[i] < 0 && p.z >= 0) crossings[i].push(frame);
      });
    }
    const periods = crossings.map((hits) => (hits.at(-1) - hits.at(-2)) / 60);
    // The effective lengths are 4.65 m and 4.65*(14/25)^2 m. At the initial
    // 34° angle the finite-amplitude correction increases periods by about 2%.
    assert.ok(Math.abs(periods[0] - 4.42) < 0.08);
    assert.ok(Math.abs(periods[1] - 2.48) < 0.08);
    const shown = scene
      .readout('en')
      .match(/\d+\.\d+/g)
      .map(Number);
    assert.ok(periods.every((period, i) => Math.abs(period - shown[i]) < 0.01));
    scene.controls[0].onInput(10);
    assert.ok(ends.every((p) => p.z < 0));
    assert.doesNotMatch(scene.readout('en'), /\d+\.\d+/);
  },
);

experiment(
  'friction',
  'low-friction sleds lead and a steeper slope releases all five',
  (scene, bodies, advance) => {
    const start = bodies.at(-1).mesh.position.clone();
    advance(60);
    const progress = bodies.map((b) => b.mesh.position.z - start.z);
    assert.ok(progress.every((z, i) => i === 0 || z < progress[i - 1]));
    assert.ok(progress[0] > 1 && Math.abs(progress.at(-1)) < 0.01);
    advance(120);
    assert.match(scene.readout('en'), /3 \/ 5$/);
    scene.controls[0].onInput(45);
    advance(180);
    assert.ok(bodies.every((b) => b.mesh.position.z > 3.5));
    assert.match(scene.readout('en'), /5 \/ 5$/);
  },
);

experiment(
  'galton',
  'a seeded run bins each bead once and replay leaves counts intact',
  (scene, bodies, advance) => {
    advance(900);
    assert.equal(bodies.length, 36);
    const histogram = Array(9).fill(0);
    for (const { mesh } of bodies) {
      assert.ok(Math.abs(mesh.position.z) < 0.001 && mesh.position.y < 3.47);
      histogram[Math.round(mesh.position.x / 1.04) + 4]++;
    }
    assert.ok(histogram.filter((n) => n > 0).length > 3);
    const result = scene.readout('en');
    assert.match(result, /36 \/ 36/);
    assert.deepEqual(result.split(' · ')[1].split(' ').map(Number), histogram);
    bodies[0].mesh.visible = false;
    scene.onReplay();
    assert.match(scene.readout('en'), /35 \/ 36/);
    bodies[0].mesh.visible = true;
    advance(60);
    assert.equal(scene.readout('en'), result);
    scene.controls[2].onClick();
    advance(240);
    assert.equal(bodies.length, 48);
  },
);

experiment(
  'pachinko',
  'mixed bodies can pass between both ramps and reach the motor paddles',
  (scene, bodies, advance) => {
    const reached = new Set();
    for (let frame = 0; frame < 360; frame++) {
      advance(1);
      for (const { mesh } of bodies) {
        const { x, y, z } = mesh.position;
        if (Math.abs(x) < 3 && Math.abs(z) < 2.5 && y < 2.75) reached.add(mesh);
      }
    }
    assert.ok(reached.size >= 30);
  },
);
