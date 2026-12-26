import assert from 'node:assert/strict';
import test from 'node:test';
import { TelemetryOscilloscope } from '../src/measure/telemetry.js';

function scope() {
  const canvas = { getContext() {}, addEventListener() {} };
  return new TelemetryOscilloscope(canvas);
}

function body(mass, y, vx, vy, asleep = false) {
  return { actor: {
    getMass: () => mass,
    getGlobalPose: () => ({ get_p: () => ({ get_y: () => y }) }),
    getLinearVelocity: () => ({ get_x: () => vx, get_y: () => vy, get_z: () => 0 }),
    isSleeping: () => asleep,
  } };
}

const bridge = {
  gravityY: -10,
  solverPosIters: 10,
  solverVelIters: 2,
  dynamicEntries: [body(2, 3, 3, 4), body(1, -2, 0, 0, true)],
};

test('dynamic body telemetry uses a signed height datum and distinguishes missing timing from zero', () => {
  const lab = scope();
  lab.pushSample(bridge, {}, 0, 0);
  lab.pushSample(bridge, {}, 0, 1 / 60);
  lab.pushSample({ ...bridge, gravityY: 3 }, {}, 0.25, 2 / 60);
  const [initial, first, second] = lab.samples;
  assert.equal(initial.ke, 25);
  assert.equal(initial.pe, 40);
  assert.equal(initial.sum, 65);
  assert.equal(initial.activity, 50);
  assert.equal(initial.meanSpeed, 2.5);
  assert.equal(initial.peakSpeed, 5);
  assert.equal(initial.stepMs, null);
  assert.equal(first.stepMs, 0);
  assert.equal(second.meanMs, 0.125);
  assert.equal(second.pe, -12);
});

test('the 30 s window and 60-step average roll over chronologically, without duplicate timestamps', () => {
  const lab = scope();
  for (let i = 0; i <= 4000; i++) lab.pushSample(bridge, {}, i, i / 60);
  lab.pushSample(bridge, {}, 12345, 4000 / 60);
  const samples = lab.samples;
  assert.equal(samples.length, 1801);
  samples.forEach((row, i) => assert.equal(row.time, (2200 + i) / 60));
  assert.equal(samples.at(-1).meanMs, (3941 + 4000) / 2);
  const csv = lab.toCsv('incline', 'PGS').trim().split('\r\n');
  assert.equal(csv.length, samples.length + 1);
  assert.ok(csv.every(row => row.split(',').length === csv[0].split(',').length));
  assert.match(csv[1], /^incline,PGS,36\.6666/);
});

test('a reference and channel survive the same scene rebuilding but never transfer to another experiment', () => {
  const lab = scope();
  lab.reset('rigid', 'wave');
  assert.equal(lab.pinReference('TGS'), false);
  assert.equal(lab.setChannel('joints'), false);
  assert.equal(lab.setChannel('motion'), true);
  lab.pushSample(bridge, {}, 0, 0);
  assert.equal(lab.pinReference('TGS'), true);
  lab.reset('rigid', 'wave');
  lab.pushSample({ ...bridge, gravityY: 0 }, {}, 0, 0);
  assert.equal(lab.channel, 'motion');
  assert.equal(lab.referenceLabel, 'TGS');
  assert.equal(lab.reference.rows[0].pe, 40);
  assert.equal(lab.samples[0].pe, 0);
  lab.reset('rigid', 'bridge');
  assert.equal(lab.referenceLabel, '');
  assert.equal(lab.channel, 'energy');
  assert.equal(lab.size, 0);
});

test('arm CSV carries every joint, keeps units and leaves undefined motion fields empty', () => {
  const lab = scope();
  lab.reset('articulation', 'articulation');
  assert.equal(lab.channel, 'joints');
  const joints = [1, 2, 3, 4].map(axis => ({
    targetRad: axis + 0.5,
    axis,
    joint: { getJointPosition: n => n, getJointVelocity: n => -n },
  }));
  lab.pushSample({ ...bridge, dynamicEntries: [] }, { joints }, 0, 0);
  const [header, row] = lab.toCsv('articulation', 'TGS').trim().split('\r\n').map(line => line.split(','));
  assert.equal(row.length, header.length);
  const values = Object.fromEntries(header.map((name, i) => [name, row[i]]));
  assert.equal(values.awake_pct, '');
  assert.equal(values.mean_speed_m_s, '');
  assert.equal(values.step_ms, '');
  assert.equal(values.j2_target_rad, '2.5');
  assert.equal(values.j3_position_rad, '3');
  assert.equal(values.j4_velocity_rad_s, '-4');
});

test('scene signal is sampled on every step, exported by its own key and pinned independently of the live actor', () => {
  const lab = scope();
  lab.reset('rigid', 'bridge');
  assert.equal(lab.setChannel('signal'), false);
  let sag = 0;
  const signal = { key: 'midspan_sag_cm', label: ['下挠', 'Sag'], unit: 'cm', value: () => sag };
  for (const [i, value] of [0, -0.4, 2.25, NaN].entries()) {
    sag = value;
    lab.pushSample(bridge, { signal }, 0.2, i / 60);
  }
  assert.equal(lab.setChannel('signal'), true);
  const rows = lab.toCsv('bridge', 'TGS').trim().split('\r\n').map(line => line.split(','));
  assert.ok(rows.every(row => row.length === rows[0].length));
  assert.deepEqual(rows.map(row => row.at(-1)), ['midspan_sag_cm', '0', '-0.4', '2.25', '']);
  lab.pinReference('TGS');
  lab.reset('rigid', 'bridge');
  lab.pushSample(bridge, { signal: { ...signal, value: () => 1.5 } }, 0, 0);
  assert.equal(lab.channel, 'signal');
  assert.equal(lab.reference.rows[2].signal, 2.25);
  assert.equal(lab.samples[0].signal, 1.5);
  lab.reset('rigid', 'stack');
  lab.pushSample(bridge, {}, 0, 0);
  assert.equal(lab.setChannel('signal'), false);
  assert.doesNotMatch(lab.toCsv('stack', 'TGS'), /midspan_sag_cm/);
});
