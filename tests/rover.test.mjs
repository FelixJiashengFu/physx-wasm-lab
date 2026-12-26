import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildRover } from '../src/large/rover.js';
import { makeBridge } from './wasm.mjs';

async function setup(solver) {
  const bridge = await makeBridge();
  bridge.rebuildWithSolver(solver);
  const camera = new THREE.PerspectiveCamera();
  const controls = { target: new THREE.Vector3(), update() {} };
  const ctx = buildRover(bridge, camera, controls);
  const chassis = bridge.dynamicEntries.find((e) => e.label === 'Rover_6x6');
  const wheels = chassis.mesh.children.filter((node) => node.isGroup);
  assert.equal(wheels.length, 6);
  let frame = 0;
  function advance(steps) {
    for (let i = 0; i < steps; i++) {
      ctx.onBeforeStep(1 / 60, frame++ / 60);
      assert.ok(bridge.pxScene.simulate(1 / 60));
      assert.ok(bridge.pxScene.fetchResults(true));
      bridge.syncMeshes(false);
      ctx.onAfterSync();
    }
  }
  return { ctx, bridge, chassis, camera, wheels, advance };
}

test('six-ray suspension supports a drivable chassis, braking, recovery and wheel replay', async () => {
  const { ctx, bridge, chassis, camera, wheels, advance } = await setup('TGS');
  const p = chassis.mesh.position;
  const startCamera = camera.position.clone();
  advance(60);
  // Each spring should support one sixth of the vehicle weight at rest.
  const expected = 0.51 + 0.7 - (900 * 9.81) / (6 * 10000);
  assert.ok(Math.abs(p.y - expected) < 0.002, p.y);
  const wheelState = () => wheels.flatMap((w) => [w.position.y, w.rotation.y, w.children[0].rotation.x]);
  const before = wheelState();
  assert.ok(chassis.actor.isSleeping(), 'idle suspension should allow PhysX to put the chassis to sleep');
  ctx.drive({ forward: true });
  advance(60);
  assert.ok(p.z < 16 && camera.position.z < startCamera.z - 2);
  const after = wheelState();
  assert.notDeepEqual(before, after);
  ctx.onReplay(1);
  assert.deepEqual(wheelState(), before);
  ctx.onAfterSync();
  assert.deepEqual(wheelState(), after);
  ctx.drive({ brake: true });
  advance(120);
  assert.ok(Math.abs(chassis.actor.getLinearVelocity().get_z()) < 0.1, ctx.readout('en'));
  ctx.drive({ forward: true, right: true });
  advance(80);
  assert.ok(p.x > -14.5);
  ctx.controls[3].onClick();
  assert.deepEqual(p.toArray(), [-15, 3.2, -4]);
  ctx.drive({ back: true });
  advance(42);
  assert.ok(p.z > -3.6);
  ctx.dispose();
  bridge.clearScene();
});

test('autopilot clears the seven gates, climbs and traverses the staggered bumps on both solvers', async () => {
  for (const solver of ['TGS', 'PGS']) {
    const { ctx, bridge, chassis, wheels, advance } = await setup(solver);
    ctx.controls[2].onClick();
    let peak = 0;
    let articulation = 0;
    for (let i = 0; i < 36 * 6; i++) {
      advance(10);
      const p = chassis.mesh.position;
      peak = Math.max(peak, p.y);
      if (p.x > 15 && Math.abs(p.z) < 8) {
        articulation = Math.max(articulation, Math.abs(wheels[0].position.y - wheels[1].position.y));
      }
    }
    assert.ok(peak > 2.9 && peak < 3.5, solver);
    assert.ok(articulation > 0.055, solver);
    assert.match(ctx.readout('en'), /Auto.*Laps 1/);
    ctx.drive({ brake: true });
    advance(2);
    assert.match(ctx.readout('en'), /Manual/);
    ctx.dispose();
    bridge.clearScene();
  }
});
