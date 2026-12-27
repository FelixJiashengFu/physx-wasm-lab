import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import * as runtime from '../src/warp/runtime.js';
import { counts, csv, defaults, encounter, orbit, PASSAGE, END, settings } from '../src/warp/encounter.js';
import init from '../src/compare/adapters/warp.js';
import { capture, cases, measures, options, quantile, scene } from '../src/compare/protocol.js';
import { setup } from '../src/compare/results.js';
import { warpUrl } from '../src/compare/link.js';

const wasmBinary = readFileSync('vendor/engines/warp.wasm');
const instantiate = await runtime.loadWarp(wasmBinary);
const create = await init(runtime, { wasmBinary });

test('Warp is a 3D browser profile with isolated, bounded worlds', () => {
  assert.equal(setup('?b=warp').right, 'warp');
  assert.notEqual(setup('?b=warp&dim=2').right, 'warp');
  assert.equal(warpUrl('en', true), '?view=warp&lang=en');
  assert.equal(warpUrl('zh', false), './warp.html?lang=zh');
  const spec = scene('flight', 3);
  const a = create(spec), b = create(spec);
  a.step();
  assert.ok(a.read(0)[0] > -2.5);
  assert.deepEqual(b.read(0), [-2.5, 4, 0, 0, 0, 0, 1]);
  assert.throws(() => create({ ...spec, bodies: Array(194).fill(spec.bodies[0]) }), /count/);
  assert.throws(() => instantiate().seed(65537, 1, 0), WebAssembly.RuntimeError);
  a.dispose();
  const stack = create(scene('stack', 3, { count: 192 }));
  stack.step();
  stack.dispose();
  const after = create(spec);
  assert.deepEqual(after.read(0), b.read(0));
  after.step();
  b.step();
  assert.deepEqual(after.read(0), b.read(0));
});

test('four Warp experiments meet the same physical checks at both step rates and all loads', () => {
  for (const hz of options.hz) {
    for (const id of cases) {
      for (const count of id === 'stack' ? options.count : [48]) {
        const spec = scene(id, 3, { hz, count });
        const data = capture(create, spec);
        const m = measures(spec, data);
        if (id === 'flight') assert.ok(m.flightErrorMm < .01);
        if (id === 'bounce') {
          assert.ok(Math.abs(m.lowTime - Math.sqrt(9 / 9.81)) <= 1 / hz);
          assert.ok(Math.abs(m.effectiveE - .70) < .005);
        }
        if (id === 'collision') {
          assert.ok(m.momentumError < .0001);
          assert.ok(Math.abs(m.relativeE - .8) < .0001);
        }
        if (id === 'stack') {
          assert.equal(m.escaped, 0);
          assert.ok(m.minY > .49 && Math.abs(m.meanY - 3) < .005 && m.finalRmsSpeed < .01);
        }
      }
    }
  }
});

test('the Warp adapter responds to changed inputs without consulting the benchmark results', () => {
  const flight = scene('flight', 3);
  flight.gravity = -1.62;
  Object.assign(flight.bodies[0], { x: 0, vx: 2, vz: 1 });
  const last = capture(create, flight).slice(-7);
  assert.ok(Math.abs(last[0] - 2) < .0001 && Math.abs(last[1] - 5.19) < .0001 && Math.abs(last[2] - 1) < .0001);
  const collision = scene('collision', 3);
  collision.restitution = .4;
  assert.ok(Math.abs(measures(collision, capture(create, collision)).relativeE - .4) < .0001);
});

test('the paired snapshot has independent, complete trials from the shipped Warp binary', () => {
  const snapshot = JSON.parse(readFileSync('docs/benchmarks/data/warp.json'));
  assert.equal(snapshot.sha256, createHash('sha256').update(wasmBinary).digest('hex'));
  const expected = options.hz.flatMap(hz => options.count.map(count => ({ count, hz, trials: 9 })));
  assert.deepEqual(snapshot.runs.map(run => run.config), expected);
  const report = readFileSync('docs/warp.md', 'utf8');
  for (const run of snapshot.runs) {
    assert.equal(run.protocol, 1);
    assert.deepEqual(run.environment, snapshot.runs[0].environment);
    assert.deepEqual(run.rows.map(row => row.id), ['physx', 'warp']);
    const cells = run.rows.flatMap(({ timing: t }) =>
      [t.medianMs.toFixed(4), t.q1Ms.toFixed(4) + '–' + t.q3Ms.toFixed(4)]);
    assert.ok(report.includes('| ' + [run.config.hz, run.config.count, ...cells].join(' | ') + ' |'));
    for (const row of run.rows) {
      const { steps, totalsMs, medianMs, q1Ms, q3Ms } = row.timing;
      assert.equal(row.status, 'settled');
      assert.equal(row.type, 'WASM');
      assert.equal(steps, 3 * run.config.hz);
      assert.equal(totalsMs.length, 9);
      assert.ok(totalsMs.every(t => Number.isFinite(t) && t > 0));
      const perStep = totalsMs.map(t => t / steps);
      assert.deepEqual([q1Ms, medianMs, q3Ms], [.25, .5, .75].map(q => quantile(perStep, q)));
    }
  }
});

test('Barker orbit preserves the barycentre, parabolic energy and closest distance', () => {
  for (const peri of [8, 14, 28]) for (const ratio of [.25, .8, 1.5]) {
    for (const frame of [0, 134, PASSAGE, 791, END]) {
      const { positions: [x, z, X, Z], velocities: [u, v, U, V], separation } = orbit({ peri, ratio }, frame);
      const d = Math.hypot(X - x, Z - z);
      assert.ok(Math.hypot(x + ratio * X, z + ratio * Z, u + ratio * U, v + ratio * V) < 1e-12);
      assert.ok(Math.abs(.5 * ((u - U) ** 2 + (v - V) ** 2) - (1 + ratio) / d) < 1e-12);
      assert.ok(Math.abs(d * 10 - separation) < 1e-12);
      if (frame === PASSAGE) assert.ok(Math.abs(separation - peri) < 1e-12);
      else assert.ok(separation > peri);
    }
  }
});

test('flyby has finite states, reproducible checkpoints and bounded setup links', () => {
  assert.deepEqual(settings({ stars: 1e9, peri: Infinity, ratio: -1, tilt: 'bad' }), defaults);
  for (const stars of counts) {
    const m = encounter(instantiate(), { stars, peri: 8, ratio: 1.5, tilt: 90 });
    assert.equal(m.x.length, 3 * stars);
    assert.equal(m.metric.primaryPct + m.metric.companionPct, 0);
    assert.equal(m.move(100, 3), false);
    assert.equal(m.frame, 3);
    m.move(121);
    assert.ok(m.x.every(Number.isFinite) && m.v.every(Number.isFinite));
    const remembered = [m.x.slice(), m.v.slice()];
    m.move(22);
    m.move(121);
    assert.deepEqual([m.x, m.v], remembered);
    assert.throws(() => m.move(-1), RangeError);
    assert.throws(() => m.move(END + 1), RangeError);
  }
});

test('tilt changes only the companion tracers, and export stops at the selected frame', () => {
  const pro = encounter(instantiate(), { stars: 4096, tilt: 25 });
  const retro = encounter(instantiate(), { stars: 4096, tilt: 155 });
  pro.move(END); retro.move(END);
  assert.equal(pro.metric.primaryPct, retro.metric.primaryPct);
  assert.ok(pro.metric.companionPct > retro.metric.companionPct + 15);
  const final = pro.x.slice();
  pro.move(601);
  const rows = csv(pro).trim().split('\r\n');
  assert.equal(rows.length, 103);
  assert.match(rows.at(-1), /^601,/);
  pro.move(END);
  assert.deepEqual(pro.x, final);
});
