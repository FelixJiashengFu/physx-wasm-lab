import assert from 'node:assert/strict';
import test from 'node:test';
import { Object3D } from 'three';
import { PoseHistory, seededRandom } from '../src/history.js';

test('time travel wraps safely, hides future bodies and restores all tracks', () => {
  const poses = new PoseHistory(4);
  const makeEntry = () => ({ mesh: new Object3D() });
  const rigid = makeEntry(),
    motor = makeEntry(),
    link = makeEntry(),
    shot = makeEntry();
  const bridge = { dynamicEntries: [rigid], kinematicEntries: [motor], sceneArticulations: [{ links: [link] }] };
  for (let i = 0; i <= 6; i++) {
    rigid.mesh.position.x = i;
    motor.mesh.position.y = i * 2;
    link.mesh.rotation.z = i * 0.1;
    if (i === 5) bridge.dynamicEntries.push(shot);
    poses.record(bridge);
  }
  assert.equal(poses.first, 3);
  poses.show(-1);
  assert.equal(rigid.mesh.position.x, 3);
  assert.equal(motor.mesh.position.y, 6);
  assert.ok(Math.abs(link.mesh.rotation.z - 0.3) < 1e-6);
  assert.equal(shot.mesh.visible, false);
  poses.show(poses.last);
  assert.equal(shot.mesh.visible, true);
  assert.equal(rigid.mesh.position.x, 6);
  const trail = new Float32Array(9);
  assert.equal(poses.trail(rigid.mesh, trail), 3);
  assert.deepEqual([...trail], [4, 0, 0, 5, 0, 0, 6, 0, 0]);

  // Editing the static apparatus or evicting a shot invalidates prior frames.
  poses.first = poses.last;
  poses.record(bridge);
  assert.equal(poses.first, 6);
  bridge.dynamicEntries.pop();
  poses.record(bridge, true);
  assert.equal(poses.first, 7);
  assert.equal(poses.last, 7);
  assert.ok(!poses.tracks.has(shot.mesh));
  poses.clear();
  assert.equal(poses.tracks.size, 0);
  assert.equal(poses.last, -1);
});

test('resetting an experiment seed reproduces the same random input sequence', () => {
  const a = seededRandom(12345),
    b = seededRandom(12345);
  for (let i = 0; i < 256; i++) {
    const v = a();
    assert.ok(v >= 0 && v < 1);
    assert.equal(v, b());
  }
});

import { parseSetup, setting } from '../src/recipe.js';

test('setup links only restore known scenes and finite values on the slider grid', () => {
  assert.deepEqual(parseSetup('#constructor?solver=PGS'), { id: 'stack' });
  const setup = parseSetup('#cradle?solver=PGS&drop=2&kick=2.49&power=Infinity&speed=-5000');
  assert.equal(setup.drop, 2);
  assert.equal(setup.solver, 'PGS');
  const opts = { min: 1, max: 9, step: 0.1, value: 3.4 };
  assert.equal(setting(setup.params, 'kick', opts), 2.5);
  for (const key of ['unknown', 'power', 'speed']) assert.equal(setting(setup.params, key, opts), 3.4);
});

test('dense render proxies use position-only trails and recover historical positions', () => {
  const poses = new PoseHistory(4);
  const mesh = new Object3D();
  const b = { dynamicEntries: [{ mesh, pointVisual: true }], kinematicEntries: [], sceneArticulations: [] };
  for (let i = 0; i < 6; i++) {
    mesh.position.set(i, i + 1, i + 2);
    poses.record(b);
  }
  assert.equal(poses.tracks.get(mesh).data.length, 12);
  poses.show(2);
  assert.deepEqual(mesh.position.toArray(), [2, 3, 4]);
  const trail = new Float32Array(6);
  assert.equal(poses.trail(mesh, trail), 2);
  assert.deepEqual([...trail], [4, 5, 6, 5, 6, 7]);
});
