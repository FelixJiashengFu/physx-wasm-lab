import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildScene } from '../src/scenes.js';
import { seededRandom } from '../src/history.js';
import { makeBridge } from './wasm.mjs';

const dt = 1 / 60;
function step(bridge, ctx, time = 0) {
  for (const k of bridge.kinematicEntries) k.update(time, k.actor);
  ctx?.onBeforeStep?.(dt, time);
  assert.ok(bridge.pxScene.simulate(dt));
  assert.ok(bridge.pxScene.fetchResults(true));
  bridge.syncMeshes(false);
  ctx?.onAfterSync?.(time + dt);
}

test('raycast chooses the closest touch, respects occluders and clears stale hits', async () => {
  const b = await makeBridge();
  const eye = new THREE.Vector3(0, 2, 21);
  const direction = new THREE.Vector3(0, 0, -2);
  for (let z = 0; z < 20; z++) {
    b.createDynamicActor({ type: 'sphere', dims: [0.25], pos: [0, 2, z] });
  }
  const nearest = b.dynamicEntries.at(-1);
  const hit = b.raycast(eye, direction);
  assert.equal(hit.record.entry, nearest);
  assert.equal(hit.actorPtr, nearest.ptr);
  assert.equal(hit.distance, 1.75);
  assert.deepEqual(hit.position.toArray(), [0, 2, 19.25]);
  assert.deepEqual(hit.normal.toArray(), [0, 0, 1]);
  assert.equal(b.raycast(eye, direction, 1), null);
  assert.equal(b.raycast(eye, new THREE.Vector3()), null);

  const wall = b.createStaticBox([1, 1, 0.5], [0, 2, 20]);
  const blocked = b.raycast(eye, direction);
  assert.equal(blocked.actorPtr, wall.ptr);
  assert.equal(blocked.record, null);
  b.clearScene();
  assert.equal(b.raycast(eye, direction), null);
  assert.equal(b.raycast(eye, new THREE.Vector3(0, -1, 0)).actorPtr, b.groundActor.ptr);
});

test('projectiles hit thin walls in one 60 Hz step with both solvers', async () => {
  const b = await makeBridge();
  for (const solver of ['TGS', 'PGS']) {
    b.rebuildWithSolver(solver);
    b.createStaticBox([0.04, 3, 3], [0, 2, 0]);
    const shot = b.createDynamicActor({
      type: 'sphere',
      dims: [0.15],
      pos: [-0.5, 2, 0],
      mass: 5,
      isProjectile: true,
    });
    b.projectiles.push(shot);
    shot.actor.setLinearVelocity(b.scratchVec(120, 0, 0), true);
    step(b);
    assert.ok(shot.mesh.position.x < 0);
    assert.ok(shot.actor.getLinearVelocity().x < 0);

    b.removeDynamicEntry(shot);
    assert.equal(b.projectiles.length, 0);
    const replacement = b.createDynamicActor({});
    b.removeDynamicEntry(shot); // a stale handle must not free a reused address
    assert.equal(b.dynamicEntries.length, 1);
    assert.equal(b.actorByPtr.get(replacement.ptr).entry, replacement);
  }
  b.clearScene();
});

test('debug buffer bulk reads match native WebIDL getters across resizes and resets', async () => {
  const b = await makeBridge();
  const P = b.PhysX;
  b.setDebugVisualization(true);
  for (const count of [1, 96]) {
    for (let i = 0; i < count; i++) {
      b.createDynamicActor({ type: 'sphere', dims: [0.4], pos: [i % 10, 1, Math.floor(i / 10)] });
    }
    step(b);
    b.updateDebugLines();
    const rb = b.pxScene.getRenderBuffer();
    assert.equal(b.debugGeo.drawRange.count, rb.getNbLines() * 2);
    for (const i of [0, 1, rb.getNbLines() - 1]) {
      const line = P.getDebugLineAt(rb.getLines(), i);
      const offset = i * 6;
      const { position, color } = b.debugGeo.attributes;
      const xyz = (p) => [p.x, p.y, p.z];
      const rgb = (c) => b.debugColorsMap.get(c) ?? b.debugColorsMap.get(P.PxDebugColorEnum.eARGB_WHITE);
      assert.deepEqual(
        position.array.slice(offset, offset + 6),
        Float32Array.of(...xyz(line.pos0), ...xyz(line.pos1)),
      );
      assert.deepEqual(
        color.array.slice(offset, offset + 6),
        Float32Array.of(...rgb(line.color0), ...rgb(line.color1)),
      );
    }
    b.clearScene();
    b.updateDebugLines();
    assert.equal(b.debugGeo.drawRange.count, 0);
  }
});

test('all experiments step and release their actors and joints in both solvers', async () => {
  const b = await makeBridge();
  const P = b.PhysX;
  assert.equal(b.versionString, '5.12.0');
  const camera = new THREE.PerspectiveCamera();
  const controls = { target: new THREE.Vector3(), update() {} };
  const flags = new P.PxActorTypeFlags(
    P.PxActorTypeFlagEnum.eRIGID_STATIC | P.PxActorTypeFlagEnum.eRIGID_DYNAMIC,
  );
  for (const solver of ['TGS', 'PGS']) {
    b.rebuildWithSolver(solver);
    assert.equal(b.pxScene.getSolverType(), P.PxSolverTypeEnum['e' + solver]);
    assert.equal(b.pxScene.getCpuDispatcher().ptr, b.dispatcher.ptr);
    for (const id of [
      'stack',
      'articulation',
      'wrecking',
      'cradle',
      'pachinko',
      'orbital',
      'friction',
      'pendulum',
      'galton',
      'suspension',
      'rover',
      'fabric',
      'ships',
      'sluice',
      'bridge',
      'quake',
      'projectile',
      'collision',
    ]) {
      const ctx = buildScene(id, b, camera, controls, { random: seededRandom(42) });
      assert.equal(ctx.id, id);
      b.setGravityY(id === 'orbital' ? 0 : -9.81);
      b.setSolverIterations(16, 4);
      for (let i = 0; i < 10; i++) step(b, ctx, i * dt);
      assert.ok(b.dynamicEntries.length > 0);
      for (const { mesh } of b.actorByPtr.values()) {
        assert.ok(mesh.position.toArray().every(Number.isFinite), id);
        assert.ok(Math.abs(mesh.quaternion.length() - 1) < 1e-4, id);
      }
      if (id === 'articulation') {
        assert.equal(ctx.art.getDofs(), 4);
        const hit = b.raycast({ x: 0, y: 0.3, z: 5 }, { x: 0, y: 0, z: -1 });
        assert.equal(hit.record.isArticulationLink, true);
      }
      ctx.dispose?.();
      b.clearScene();
      assert.equal(b.actorByPtr.size, 0);
      assert.equal(b.simGroup.children.length, 0);
      assert.equal(b.pxScene.getNbActors(flags), 1, 'only the ground remains');
      assert.equal(b.pxScene.getNbConstraints(), 0);
      assert.equal(b.pxScene.getNbArticulations(), 0);
    }
  }
  P.destroy(flags);
});
