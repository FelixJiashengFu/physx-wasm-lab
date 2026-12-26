import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { makeBridge } from './wasm.mjs';
import { buildShips } from '../src/large/ships.js';

test('motion at sea: buoyancy supports 84 boxes, a beam sea produces roll and shifting cargo', async () => {
  const b = await makeBridge();
  for (const solver of ['TGS', 'PGS']) {
    b.rebuildWithSolver(solver);
    const c = buildShips(b, new THREE.PerspectiveCamera(), { target: new THREE.Vector3(), update() {} });
    const [hull, ...cargo] = b.dynamicEntries;
    assert.equal(cargo.length, 84);
    let maxRoll = 0;
    for (let i = 0; i < 660; i++) {
      if (i === 300) {
        assert.ok(hull.mesh.position.y > 4 && hull.mesh.position.y < 6.2);
        assert.match(c.readout('en'), /Off deck 0 \/ 84/);
        c.controls[2].onClick();
      }
      if (i === 420) c.controls[0].onInput(2.45);
      c.onBeforeStep(1 / 60, i / 60);
      b.pxScene.simulate(1 / 60);
      b.pxScene.fetchResults(true);
      b.syncMeshes(false);
      c.onAfterSync();
      if (i > 420) maxRoll = Math.max(maxRoll, Math.abs(hull.mesh.rotation.x));
    }
    assert.ok(maxRoll > 0.35);
    assert.doesNotMatch(c.readout('en'), /Off deck 0 \/ 84/);
    assert.ok(cargo.every((item) => Number.isFinite(item.mesh.position.y)));
    b.clearScene();
  }
});
