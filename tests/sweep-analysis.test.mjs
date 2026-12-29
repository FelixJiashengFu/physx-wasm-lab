import test from 'node:test';
import assert from 'node:assert/strict';
import { bobPeriod, prediction } from '../src/references.js';
import { sweepCsv, sweepSeries, stepDifference } from '../src/sweep-analysis.js';
import { runSweep } from '../src/sweep.js';

const near = (actual, expected, tol = 1e-12) =>
  assert.ok(Number.isFinite(actual) && Math.abs(actual - expected) < tol, actual + ' vs ' + expected);

test('full-angle pendulum reference agrees with independent numerical quadrature', () => {
  for (const angle of [0, 8, 35, 48, 85, 130]) {
    const length = 4.5, g = 9.81, n = 4096;
    const k = Math.sin(angle * Math.PI / 360);
    let integral = 0;
    for (let i = 0; i < n; i++) {
      const phi = Math.PI * (i + .5) / (2 * n);
      integral += 1 / Math.sqrt(1 - (k * Math.sin(phi)) ** 2);
    }
    const effective = length + 2 * .327 ** 2 / (5 * length);
    const period = 4 * Math.sqrt(effective / g) * integral * Math.PI / (2 * n);
    near(bobPeriod(length, angle, -g), period);
    near(prediction('wave', { angle, length }, -g), period);
  }
  assert.equal(bobPeriod(3.2, 40, 0), null);
  assert.equal(bobPeriod(3.2, 180, -9.81), null);
});

test('analytical limits include friction lock, low gravity, elastic and sticking carts', () => {
  near(prediction('projectile', { angle: 45, speed: 12, height: 0 }, -10), 14.4);
  assert.equal(prediction('projectile', { angle: 45, speed: 12, height: 1 }, 0), null);
  const incline = { angle: 30, frictionA: 0 };
  near(prediction('incline', incline, -8), 2);
  assert.equal(prediction('incline', { ...incline, frictionA: .6 }, -9.81), null);
  assert.equal(prediction('incline', { angle: 45, frictionA: 1 }, -9.81), null);
  for (const restitution of [0, .3, 1]) {
    near(prediction('collision', { massA: 1, massB: 1, speed: 6, restitution }, 0), 3 + 3 * restitution);
  }
  assert.equal(prediction('bridge', {}, -9.81), null);
  assert.equal(prediction('quake', {}, -9.81), null);
});

test('rate comparisons only subtract completed pairs at fixed solver and parameter', () => {
  const run = {
    scene: 'collision', gravity: -9.81, duration: 4, rates: [60, 120], solvers: ['TGS', 'PGS'],
    points: [0, 1], values: { massA: 1, massB: 1, speed: 4, restitution: .8 },
    key: 'restitution', metric: ['cart_b_vx_m_s'],
    rows: [
      { solver: 'TGS', x: 0, hz: 120, y: 2.25 }, { solver: 'PGS', x: 0, hz: 60, y: 0 },
      { solver: 'TGS', x: 0, hz: 60, y: 1.5 }, { solver: 'PGS', x: 0, hz: 120, y: null },
      { solver: 'PGS', x: 1, hz: 120, y: 3.5 },
    ],
  };
  assert.equal(stepDifference(run, 0, 'TGS'), .75);
  assert.equal(stepDifference(run, 0, 'PGS'), null);
  assert.equal(stepDifference(run, 1, 'PGS'), undefined);
  assert.deepEqual(sweepSeries(run, 'step').map(line => line.values), [[.75, undefined], [null, undefined]]);
  assert.deepEqual(sweepSeries(run, 'residual').map(line => line.values),
    [[-.5, undefined], [.25, undefined], [-2, undefined], [null, -.5]]);
  assert.deepEqual(sweepSeries(run, 'measured').at(-1).values, [2, 4]);
  const lines = sweepCsv(run).trim().split('\r\n');
  assert.equal(lines.length, 6);
  assert.match(lines[1], /,120,480,2,0.25,0.75$/);
  assert.match(lines[4], /,,120,480,2,,$/);
  assert.doesNotMatch(lines.join(''), /undefined|NaN|null/);
  assert.ok(lines.every(row => row.split(',').length === lines[0].split(',').length));
});

test('sweep rates reject unsupported frequencies and duplicate independent variables before startup', async () => {
  const params = { scene: 'bridge', key: 'mass', points: [4], solvers: ['TGS'] };
  for (const rates of [[], [60, 60], [0], [1e6], [120, NaN]]) {
    await assert.rejects(runSweep({ ...params, rates }), /Invalid sweep settings/);
  }
});
