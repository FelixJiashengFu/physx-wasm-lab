import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { buildScene } from '../src/scenes.js';
import { makeBridge } from './wasm.mjs';
import { computeMechanicalEnergy, SampleHistory, sceneSnapshot } from '../src/telemetry-data.js';

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-4, `${a} differs from ${b}`);

test('uses the PhysX mass frame for both rotational KE and gravitational PE', async () => {
  const bridge = await makeBridge();
  const { actor } = bridge.createDynamicActor({
    type: 'box',
    dims: [2, 4, 6],
    mass: 3,
    pos: [1, 1, 3],
    rotEuler: [0, 0, Math.PI / 2],
  });
  actor.setLinearVelocity(bridge.scratchVec(3, 4, 0), true);
  actor.setAngularVelocity(bridge.scratchVec(2, 0, 0), true);
  // World X spin maps to the box's Y axis, where Iyy = 3 * (4 + 36) / 12.
  const initial = computeMechanicalEnergy(bridge);
  close(initial.linear, 37.5);
  close(initial.rotational, 20);
  close(initial.pe, 3 * 9.81);

  // Shift COM by one world metre upwards and rotate mass axes independently.
  actor.setCMassLocalPose(bridge.scratchPose(1, 0, 0, Math.SQRT1_2, 0, 0, Math.SQRT1_2));
  const moved = computeMechanicalEnergy(bridge);
  close(moved.rotational, 10);
  close(moved.pe, 3 * 9.81 * 2);
  close(moved.total, moved.ke + moved.pe);
  bridge.setGravityY(2);
  const field = computeMechanicalEnergy(bridge, { potentialPerKg: (p) => -10 / p.y });
  close(field.pe, -27);
  bridge.clearScene();
});

test('snapshots own copies of velocity vectors and include kinematic transforms', async () => {
  const bridge = await makeBridge();
  const { actor } = bridge.createDynamicActor({ type: 'sphere', dims: [1], pos: [1, 2, 3] });
  bridge.createKinematicBox([1, 1, 1], [4, 5, 6]);
  actor.setLinearVelocity(bridge.scratchVec(1, 2, 3), true);
  actor.setAngularVelocity(bridge.scratchVec(-4, 5, 6), true);
  const data = sceneSnapshot(bridge, null, 'pachinko', 1 / 60);
  bridge.clearScene();
  assert.equal(data.simTimeSec, 1 / 60);
  assert.deepEqual(data.rigidBodies[0].linearVelocity, [1, 2, 3]);
  assert.deepEqual(data.rigidBodies[0].angularVelocity, [-4, 5, 6]);
  assert.deepEqual(data.rigidBodies[0].dims, [1]);
  assert.deepEqual(data.kinematicBodies[0].position, [4, 5, 6]);
});

test('CSV follows simulation time with bounded history, duplicate replacement and reset', () => {
  const bridge = { dynamicEntries: [], gravityY: -9.81 };
  const history = new SampleHistory();
  for (let i = 0; i <= 4000; i++) history.pushSample(bridge, null, 0.6, i / 60);
  history.pushSample(bridge, null, 0.4, 4000 / 60);
  assert.equal(history.length, 3601);
  assert.equal(history.recent(6).length, 361);
  const replay = history.recent(6, 59.999999999);
  assert.equal(replay.length, 361);
  assert.equal(replay[0].time, 54);
  assert.equal(replay.at(-1).time, 60);
  assert.equal(history.recent(6).at(-1).time, 4000 / 60);
  const lines = history.toCsv().trim().split('\r\n');
  assert.equal(lines.length, 3602);
  assert.match(lines[0], /linear_ke_J,rotational_ke_J,ke_J,pe_J,total_J/);
  assert.match(lines[1], /^6.666667,0.6,/);
  assert.match(lines.at(-1), /^66.666667,0.4,/);
  history.pushSample(bridge, null, 0, 0);
  assert.equal(history.length, 1);
  history.reset('articulation');
  assert.equal(history.toCsv(), '');
});

test('arm snapshot has all five links and tracks degrees in the UI but radians in CSV', async () => {
  const bridge = await makeBridge();
  const controls = { target: new Vector3(), update() {} };
  const ctx = buildScene('articulation', bridge, new PerspectiveCamera(), controls);
  bridge.pxScene.simulate(1 / 60);
  bridge.pxScene.fetchResults(true);
  const history = new SampleHistory();
  history.reset('articulation');
  history.pushSample(bridge, ctx, 0.23, 1 / 60);
  const json = sceneSnapshot(bridge, ctx, ctx.id, 1 / 60);
  bridge.clearScene();
  assert.equal(json.articulationLinks.length, 5);
  assert.equal(json.articulationJoints.length, 4);
  const [, j2, j3, j4] = json.articulationJoints;
  const [target, shoulder, elbow] = history.at(0).values;
  close(target, (j2.targetRad * 180) / Math.PI);
  close(shoulder, (j2.positionRad * 180) / Math.PI);
  close(elbow, (j3.positionRad * 180) / Math.PI);
  const [columns, data] = history.toCsv().trim().split('\r\n');
  assert.match(columns, /j4_cmd_rad,j4_q_rad,j4_velocity_rad_s$/);
  assert.deepEqual(data.split(',').slice(-3).map(Number), [j4.targetRad, j4.positionRad, j4.velocityRadPerSec]);
});

test('dense sphere energy agrees with a full PhysX mass-frame read', async () => {
  const b = await makeBridge();
  const grain = b.createDynamicActor({
    type: 'sphere',
    dims: [0.215],
    mass: 0.23,
    pos: [1, 3, 0],
    visual: false,
  });
  grain.actor.setAngularVelocity(b.scratchVec(2, 3, 4), true);
  grain.actor.setLinearVelocity(b.scratchVec(1, 2, -0.5), true);
  const fast = computeMechanicalEnergy(b);
  grain.pointVisual = false;
  const reference = computeMechanicalEnergy(b);
  for (const key in reference) close(fast[key], reference[key]);
  b.clearScene();
});
