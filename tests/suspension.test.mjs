import assert from 'node:assert/strict';
import test from 'node:test';
import { PerspectiveCamera, Vector3 } from 'three';
import { buildSuspension } from '../src/large/bridge.js';
import { makeBridge } from './wasm.mjs';

function setup(bridge, solver) {
  bridge.rebuildWithSolver(solver);
  const scene = buildSuspension(bridge, new PerspectiveCamera(), { target: new Vector3(), update() {} });
  const panels = bridge.dynamicEntries.filter((body) => body.label.startsWith('Deck_'));
  const trucks = () => bridge.dynamicEntries.filter((body) => body.label.startsWith('Truck_'));
  assert.equal(panels.length, 30);
  assert.equal(bridge.sceneJoints.length, 91);
  function run(steps) {
    for (let i = 0; i < steps; i++) {
      scene.onBeforeStep();
      bridge.pxScene.simulate(1 / 60);
      bridge.pxScene.fetchResults(true);
      bridge.syncMeshes(false);
      scene.onAfterSync();
    }
    return Math.max(...panels.map(({ mesh }) => 5.8 - mesh.position.y));
  }
  function close() {
    scene.dispose();
    bridge.clearScene();
    assert.equal(bridge.pxScene.getNbConstraints(), 0);
    assert.equal(bridge.simGroup.children.length, 0);
  }
  return { scene, trucks, run, close };
}

for (const solver of ['TGS', 'PGS']) {
  test(solver + ' — vehicles cross a 36 m span, heavier convoys deflect the deck further', async () => {
    const bridge = await makeBridge();
    const normal = setup(bridge, solver);
    const deflection = normal.run(180);
    assert.ok(deflection > 0.1 && deflection < 0.35);
    const after = normal.run(420);
    assert.ok(after < deflection);
    const [east, west] = normal.trucks();
    assert.ok(east.mesh.position.x > 22 && west.mesh.position.x < -22);
    normal.close();

    const heavy = setup(bridge, solver);
    heavy.scene.controls[0].onInput(8);
    heavy.scene.controls[3].onClick();
    assert.equal(heavy.trucks().length, 4);
    assert.ok(heavy.trucks().every(({ actor }) => Math.abs(actor.getMass() - 8000) < 0.01));
    assert.ok(heavy.run(180) > 1.6 * deflection);
    heavy.close();
  });

  test(solver + ' — cut hangers and an opened midspan drop the deck and release joints once', async () => {
    const bridge = await makeBridge();
    const { scene, run, trucks, close } = setup(bridge, solver);
    run(150);
    scene.controls[4].onClick();
    assert.equal(bridge.sceneJoints.length, 79);
    assert.match(scene.readout('en'), /48\/60 hangers/);
    scene.controls[5].onClick();
    scene.controls[5].onClick();
    assert.equal(bridge.sceneJoints.length, 78);
    assert.ok(run(150) > 2.5);
    assert.ok(trucks().some(({ mesh }) => mesh.position.y < 2));
    close();
  });
}
