import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { PoseHistory } from '../src/history.js';
import { buildGyroscopes } from '../src/large/gyroscopes.js';
import { makeBridge } from './wasm.mjs';

function setup(b, scale) {
  const scene = buildGyroscopes(b, new THREE.PerspectiveCamera(), {
    target: new THREE.Vector3(), update() {},
  }, { scale });
  function advance(steps) {
    for (let i = 0; i < steps; i++) {
      assert.ok(b.pxScene.simulate(1 / 60));
      assert.ok(b.pxScene.fetchResults(true));
    }
    b.syncMeshes(false);
    scene.onAfterSync();
    return scene.metrics();
  }
  return { scene, advance };
}

const axis = ({ mesh }) => new THREE.Vector3(0, 1, 0).applyQuaternion(mesh.quaternion);
const spin = (e) => axis(e).dot(e.actor.getAngularVelocity());

for (const solver of ['TGS', 'PGS']) {
  test(solver + ' — counter-rotating gyroscopes precess oppositely about fixed pivots', async () => {
    const b = await makeBridge();
    b.rebuildWithSolver(solver);
    const { scene, advance } = setup(b, 1);
    const [blue, orange] = b.dynamicEntries;
    assert.equal(b.pxScene.getNbConstraints(), 112);
    const history = new PoseHistory(2);
    history.record(b);
    const start = scene.metrics();
    const pivot = () => blue.mesh.position.clone().addScaledVector(axis(blue), -1.07 * blue.radius);
    const initialPivot = pivot();
    const first = advance(60);
    assert.ok(first.blue_azimuth_deg > 15 && first.blue_azimuth_deg < 25);
    assert.ok(Math.abs(first.blue_azimuth_deg + first.orange_azimuth_deg) < 0.05);
    assert.ok(pivot().distanceTo(initialPivot) < 0.005);
    assert.ok(spin(blue) > 19 && spin(orange) < -19);
    history.record(b);
    const livePose = blue.mesh.quaternion.clone();
    history.show(0);
    scene.onReplay();
    assert.deepEqual(scene.metrics(), start);
    assert.ok(blue.mesh.quaternion.angleTo(livePose) > 0.2);
    history.show(1);
    scene.onReplay();
    assert.ok(Math.abs(scene.metrics().blue_azimuth_deg - first.blue_azimuth_deg) < 0.001);

    scene.controls[2].onClick();
    assert.ok(spin(blue) < -19 && spin(orange) > 19);
    const reversed = advance(120);
    assert.ok(reversed.blue_azimuth_deg < -15 && reversed.orange_azimuth_deg > 15);
    assert.ok(reversed.upright_count < start.upright_count);
    scene.controls[0].onInput(0);
    scene.controls[1].onInput(60);
    assert.ok(Math.abs(axis(blue).y - 0.5) < 1e-6);
    assert.ok(Math.abs(spin(blue)) < 1e-6);
    advance(60);
    assert.ok(axis(blue).y < 0, 'a stationary tilted rotor falls below its pivot');
    b.clearScene();
    assert.equal(b.pxScene.getNbConstraints(), 0);
    assert.equal(b.simGroup.children.length, 0);
  });
}

test('default and high density banks keep one angular pose and pivot per rotor', async () => {
  const b = await makeBridge();
  for (const [scale, count] of [[2, 302], [3, 1022]]) {
    const { scene, advance } = setup(b, scale);
    assert.equal(b.dynamicEntries.length, count);
    assert.equal(b.pxScene.getNbConstraints(), count);
    assert.equal(scene.metrics().gyro_count, count);
    assert.ok(b.dynamicEntries.every(e => !e.pointVisual));
    const rim = b.simGroup.children.find(m => m.count === count && m.instanceColor);
    const matrix = new THREE.Matrix4();
    advance(4);
    for (const [i, body] of b.dynamicEntries.entries()) {
      rim.getMatrixAt(i, matrix);
      const expected = body.mesh.matrix.clone().scale(new THREE.Vector3().setScalar(body.radius));
      assert.ok(matrix.elements.every((v, j) => Math.abs(v - expected.elements[j]) < 1e-5));
    }
    b.clearScene();
  }
});
