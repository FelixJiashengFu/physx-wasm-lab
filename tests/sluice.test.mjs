import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { seededRandom } from '../src/history.js';
import { buildScene } from '../src/scenes.js';
import { makeBridge } from './wasm.mjs';

function checkInstances(b, particles) {
  const transform = new THREE.Matrix4();
  const position = new THREE.Vector3();
  assert.equal(particles.count, b.dynamicEntries.length);
  b.dynamicEntries.forEach(({ actor }, i) => {
    const p = actor.getGlobalPose().get_p();
    particles.getMatrixAt(i, transform);
    position.setFromMatrixPosition(transform);
    assert.ok(position.distanceTo(p) < 1e-5, 'each instance tracks its own PhysX grain');
  });
}

function checkFlow(b, scene, advance) {
  const gate = b.kinematicEntries[0].mesh.position;
  const closed = gate.y;
  const downstream = () => b.dynamicEntries.filter(({ mesh }) => mesh.position.x > gate.x).length;
  const toggle = scene.controls.find((control) => control.onClick);
  advance(60);
  assert.equal(downstream(), 0, 'the gate holds back the settling grains');
  toggle.onClick();
  advance(30);
  assert.ok(Math.abs(gate.y - closed - 1.5) < 0.01, '3 m/s lift for half a second');
  advance(150);
  assert.ok(Math.abs(gate.y - closed - 2.6) < 0.01, 'the gate stops at its target');
  assert.ok(downstream() > 400);
  toggle.onClick();
  advance(60);
  assert.ok(Math.abs(gate.y - closed) < 0.01);
  const released = downstream();
  assert.ok(released < b.dynamicEntries.length, 'some grains are still upstream');
  advance(30);
  assert.equal(downstream(), released, 'closing the gate stops further discharge');
  const collected = b.dynamicEntries.filter(
    ({ mesh: { position: p } }) => p.x >= 8 && p.x < 15.3 && Math.abs(p.z) < 2.92 && p.y < 4,
  ).length;
  assert.ok(collected > 30, 'the flow reaches the collection basin');
  assert.ok(scene.readout('en').endsWith(' ' + collected + ' / 864'));
}

for (const solver of ['TGS', 'PGS']) {
  test('sluice ' + solver + ' — 864-grain discharge and 4,320-grain instancing', async () => {
    const b = await makeBridge();
    b.rebuildWithSolver(solver);
    const P = b.PhysX;
    const dynamic = new P.PxActorTypeFlags(P.PxActorTypeFlagEnum.eRIGID_DYNAMIC);
    const fixed = new P.PxActorTypeFlags(P.PxActorTypeFlagEnum.eRIGID_STATIC);
    const controls = { target: new THREE.Vector3(), update() {} };
    for (const [grainLayers, count] of [
      [4, 864],
      [20, 4320],
    ]) {
      const scene = buildScene('sluice', b, new THREE.PerspectiveCamera(), controls, {
        grainLayers,
        random: seededRandom(12345),
      });
      const particles = b.simGroup.children.find((mesh) => mesh.isInstancedMesh);
      assert.equal(b.pxScene.getNbActors(dynamic), count + 1, 'one extra kinematic gate');
      assert.equal(b.dynamicEntries.length, count);
      let frame = 0;
      function advance(steps) {
        for (let i = 0; i < steps; i++, frame++) {
          for (const k of b.kinematicEntries) k.update(frame / 60, k.actor);
          scene.onBeforeStep?.(1 / 60, frame / 60);
          assert.ok(b.pxScene.simulate(1 / 60));
          assert.ok(b.pxScene.fetchResults(true));
        }
        b.syncMeshes(false);
        scene.onAfterSync();
      }
      if (grainLayers === 4) checkFlow(b, scene, advance);
      else advance(2);
      checkInstances(b, particles);
      scene.dispose?.();
      b.clearScene();
      assert.equal(b.pxScene.getNbActors(dynamic), 0);
      assert.equal(b.pxScene.getNbActors(fixed), 1, 'only the ground remains');
      assert.equal(b.actorByPtr.size, 0);
      assert.equal(b.simGroup.children.length, 0);
    }
    P.destroy(dynamic);
    P.destroy(fixed);
  });
}
