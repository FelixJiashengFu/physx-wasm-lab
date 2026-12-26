import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { makeBridge } from './wasm.mjs';
import { buildFabric } from '../src/large/fabric.js';

test('wind-loaded fabric tears real joints, replays topology and gathers the two free edges', async () => {
  const bridge = await makeBridge();
  for (const solver of ['TGS', 'PGS']) {
    bridge.rebuildWithSolver(solver);
    const ctx = buildFabric(bridge, new THREE.PerspectiveCamera(), {
      target: new THREE.Vector3(),
      update() {},
    });
    try {
      const nodes = bridge.dynamicEntries;
      const cloth = bridge.simGroup.children.find((m) => m.geometry?.attributes.position.count === nodes.length);
      const joints = bridge.sceneJoints.length;
      const triangles = cloth.geometry.drawRange.count;
      assert.equal(nodes.length, 540);
      assert.equal(joints, 1589);
      assert.equal(triangles / 3, 2 * 29 * 17);
      const hem = nodes[17 * 30 + 14].mesh.position;
      const other = nodes[17 * 30 + 15].mesh.position;
      const anchor = nodes[12].mesh.position.clone();
      let frame = 0;
      const step = (n) => {
        for (let i = 0; i < n; i++, frame++) {
          ctx.onBeforeStep(1 / 60, frame / 60);
          bridge.pxScene.simulate(1 / 60);
          bridge.pxScene.fetchResults(true);
          bridge.syncMeshes(false);
          ctx.onAfterSync();
        }
      };
      step(75);
      assert.ok(hem.z > 2 && hem.distanceTo(other) < 1);
      assert.ok(nodes[12].mesh.position.distanceTo(anchor) < 0.3);
      ctx.controls[2].onClick();
      step(90);
      assert.ok(hem.distanceTo(other) > 4);
      assert.equal(bridge.sceneJoints.length, joints - 34);
      assert.equal(cloth.geometry.drawRange.count, triangles - 34 * 3);
      const beforeReplay = hem.clone();
      ctx.onReplay(0);
      assert.equal(cloth.geometry.drawRange.count, triangles);
      ctx.onReplay(165 / 60);
      assert.equal(cloth.geometry.drawRange.count, triangles - 34 * 3);
      assert.equal(bridge.sceneJoints.length, joints - 34);
      assert.deepEqual(hem, beforeReplay);

      ctx.controls[2].onClick();
      step(165);
      assert.ok(hem.distanceTo(other) < 1);
      assert.equal(bridge.sceneJoints.length, joints);
      assert.equal(cloth.geometry.drawRange.count, triangles);
      ctx.controls[0].onInput(14);
      ctx.controls[1].onInput(-70);
      bridge.applyPointBlast(new THREE.Vector3(0, 5, 3), 22, 32);
      step(50);
      assert.ok(nodes.every(({ mesh }) => mesh.position.length() < 20));
      assert.ok(cloth.geometry.attributes.normal.array.every(Number.isFinite));
    } finally {
      ctx.dispose();
      bridge.clearScene();
    }
    assert.equal(bridge.pxScene.getNbConstraints(), 0);
  }
});
