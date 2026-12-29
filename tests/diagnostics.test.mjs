import test from 'node:test';
import assert from 'node:assert/strict';
import { scene, STRIDE } from '../src/compare/protocol.js';
import { idealCentres, compareFrames, traceCsv, crossing } from '../src/compare/diagnostics.js';

function close(a, b, tol = 1e-9) {
  assert.ok(Math.abs(a - b) < tol, a + ' vs ' + b);
}

function exactFrames(spec) {
  const frames = new Float64Array((spec.steps + 1) * STRIDE * spec.dynamic);
  for (let i = 0; i <= spec.steps; i++) {
    const ideal = idealCentres(spec, i * spec.dt);
    for (let j = 0; j < spec.dynamic; j++) {
      frames.set([...(ideal?.[j] ?? [0, 0, 0]), 0, 0, 0, 1], (i * spec.dynamic + j) * STRIDE);
    }
  }
  return frames;
}

test('ideal centres agree with the protocol before, at and after contact', () => {
  for (const dim of [2, 3]) {
    const flight = scene('flight', dim);
    const [end] = idealCentres(flight, 1);
    close(end[0], 2.5);
    close(end[1], 1.095);
    const bounce = scene('bounce', dim);
    const drop = Math.sqrt(9 / 9.81);
    for (const [multiple, height] of [[0, 5], [1, .5], [1.7, .5 + 4.5 * .49], [2.4, .5],
      [2.89, .5 + 4.5 * .7 ** 4], [100, .5]]) {
      close(idealCentres(bounce, multiple * drop)[0][1], height);
    }
    bounce.restitution = 0;
    close(idealCentres(bounce, 2)[0][1], .5);
    bounce.restitution = 1;
    close(idealCentres(bounce, 2 * drop)[0][1], 5);
    const hit = scene('collision', dim);
    assert.deepEqual(idealCentres(hit, .75), [[.25, 1, 0], [1.25, 1, 0]]);
    const [a, b] = idealCentres(hit, 1.5);
    close(a[0], -.2);
    close(b[0], 3.2);
    assert.equal(idealCentres(scene('stack', dim), 1), null);
  }
});

test('opposite displacements cancel in the mean but survive centre RMS and peak detection', () => {
  const spec = scene('collision', 3);
  const a = exactFrames(spec), b = a.slice();
  // Equal and opposite height changes. Include z in 3D and ignore rotation.
  b[2 * STRIDE + 1] += .003;
  b[3 * STRIDE + 1] -= .003;
  b[3 * STRIDE + 2] += .004;
  b[4 * STRIDE + 3] = 1;
  const result = compareFrames(spec, a, b);
  close(result.rms[1], Math.sqrt(17));
  close(result.worst[1], 5);
  assert.equal(result.body[1], 2);
  assert.equal(result.peak, 1);
  assert.equal(result.rms[2], 0);
  assert.equal(crossing(result, 1), 1);
  assert.equal(crossing(result, result.rms[1]), -1);
  assert.equal(result.errorA[1], 0);
  close(result.errorB[1], result.rms[1]);
  assert.deepEqual(compareFrames(spec, b, a).rms, result.rms);
  assert.equal(compareFrames(spec, b, null), null);
  assert.equal(compareFrames(spec, undefined, a), null);
  assert.throws(() => compareFrames(spec, a, b.slice(7)), /recording/);
});

test('frame exports distinguish an unavailable reference, a tie and measured zeros', () => {
  for (const id of ['flight', 'collision', 'stack', 'bounce']) {
    const spec = scene(id, 2, { count: 24, hz: 120 });
    const a = exactFrames(spec);
    const data = compareFrames(spec, a, a);
    assert.equal(data.peak, 0);
    assert.equal(crossing(data, 1), -1);
    const csv = traceCsv(spec, ['box2d3', 'matter'], data);
    assert.doesNotMatch(csv, /NaN|Infinity|undefined|null/);
    const [header, ...rows] = csv.trim().split('\r\n').map(row => row.split(','));
    assert.equal(rows.length, spec.steps + 1);
    assert.ok(rows.every(row => row.length === header.length));
    const col = k => rows.at(-1)[header.indexOf(k)];
    assert.equal(col('frame'), String(spec.steps));
    assert.equal(+col('time_s'), spec.steps * spec.dt);
    assert.equal(col('rms_mm'), '0');
    assert.equal(col('max_body_1based'), '');
    assert.equal(col('a_vs_ideal_rms_mm'), id === 'stack' ? '' : '0');
    assert.equal(col('b_vs_ideal_rms_mm'), id === 'stack' ? '' : '0');
  }
});
