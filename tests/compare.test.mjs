import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { profiles, resources } from '../src/compare/catalog.js';
import { capture, cases, defaults, measures, options, quantile, runSuite, scene, settings, STRIDE } from '../src/compare/protocol.js';
import { csv, series, setup, stackStatus, summary } from '../src/compare/results.js';
import { comparisonUrl } from '../src/compare/link.js';

test('workbench and measurement links select matching experiments online and offline', () => {
  const from = (id, offline) => new URL(comparisonUrl('en', id, 'PGS', offline), 'https://example.org/lab/index.html');
  for (const offline of [true, false]) {
    const url = from('projectile', offline);
    assert.equal(url.pathname, offline ? '/lab/index.html' : '/lab/compare.html');
    assert.equal(url.searchParams.get('view'), offline ? 'compare' : null);
    assert.equal(setup(url.search).experiment, 'flight');
    assert.equal(setup(url.search).left, 'physx-pgs');
    assert.equal(setup(from('collision', offline).search).experiment, 'collision');
    assert.equal(setup(from('bridge', offline).search).experiment, 'stack');
  }
});

test('every comparison entry points to a checked-in build, notice and adapter', () => {
  const { dependencies } = JSON.parse(readFileSync('package.json'));
  assert.equal(new Set(profiles.map(p => p.id)).size, profiles.length);
  for (const p of profiles) {
    assert.ok([2, 3].includes(p.dimension));
    assert.ok(existsSync('src/compare/adapters/' + p.adapter + '.js'), p.id);
    for (const path of Object.values(resources(p)).filter(Boolean)) assert.ok(existsSync(path), path);
    if (p.library === 'physx') assert.equal(dependencies[p.pkg], '2.9.1');
    else {
      if (p.pkg) assert.equal(dependencies[p.pkg], p.version, p.id);
      const notice = 'vendor/engines/' + p.library + '-LICENSE';
      assert.ok(existsSync(notice) || existsSync(notice + '.txt'), p.id);
    }
  }
});

test('presets are bounded, dimension-safe and specify different engines', () => {
  assert.deepEqual(settings({ hz: 0, count: -8, trials: Infinity }), defaults);
  const a = setup('?dim=2&a=physx&b=__proto__&case=other&hz=120&count=192&trials=9');
  assert.deepEqual(a, { dimension: 2, left: 'box2d3', right: 'matter', experiment: 'stack',
    config: { hz: 120, count: 192, trials: 9 } });
  const b = setup('?a=jolt&b=jolt');
  assert.notEqual(b.left, b.right);
});

test('symmetric, non-overlapping metre boxes, same mass, floor and outer duration', () => {
  for (const count of options.count) for (const hz of options.hz) for (const d of [2, 3]) {
    const s = scene('stack', d, { count, hz });
    assert.equal(s.steps * s.dt, 3);
    assert.equal(s.dynamic, count);
    assert.equal(s.bodies.at(-1).mass, 0);
    const boxes = s.bodies.slice(0, -1);
    assert.equal(boxes.length, count);
    assert.ok(Math.abs(boxes.reduce((n, b) => n + b.x, 0)) < 1e-8);
    for (const [i, a] of boxes.entries()) {
      assert.equal(a.mass, 1);
      if (d === 2) assert.equal(a.z, 0);
      for (const b of boxes.slice(i + 1)) assert.ok(
        Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y), Math.abs(a.z - b.z)) >= 1);
    }
  }
});

function analyticalFlight(s) {
  let t = 0;
  return {
    step() { t += s.dt; },
    read: () => [-2.5 + 5 * t, 4 + 2 * t + s.gravity * t ** 2 / 2, 0],
  };
}

test('flight compares the 2D endpoint to the analytical solution, including x', () => {
  const s = scene('flight', 2);
  const f = capture(analyticalFlight, s);
  assert.equal(f.length, (s.steps + 1) * STRIDE);
  assert.ok(measures(s, f).flightErrorMm < 1e-9);
  f[f.length - STRIDE] += 0.25;
  assert.ok(Math.abs(measures(s, f).flightErrorMm - 250) < 1e-9);
});

test('the runner rejects bad states and always disposes worlds', () => {
  const s = scene('flight', 2);
  for (const position of [[0, 0, 0], [NaN, 0, 0], [1, 2]]) {
    let disposed = false;
    assert.throws(() => capture(() => ({ read: () => position, dispose() { disposed = true; } }), s), /pose/);
    assert.ok(disposed);
  }
});

test('one independent recording and warm-up are excluded from timed trials', () => {
  const runs = [];
  const clock = [0, 1000, 1200, 1209, 1310, 1346, 1510, 1528];
  const result = runSuite(s => {
    const run = { steps: 0, reads: 0, closed: false };
    runs.push(run);
    return {
      step() { run.steps++; },
      read(i) { run.reads++; const b = s.bodies[i]; return [b.x, b.y, b.z, 0, 0, 0, 1]; },
      dispose() { run.closed = true; },
    };
  }, { dimension: 3 }, { trials: 3 }, undefined, () => clock.shift());
  assert.equal(runs.length, cases.length + 4);
  assert.ok(runs.every(r => r.closed));
  assert.ok(runs.slice(-4).every(r => r.steps === 180 && r.reads === 48));
  assert.deepEqual(result.timing.totalsMs, [9, 36, 18]);
  assert.equal(result.timing.medianMs, 0.1);
  assert.equal(quantile([1, 5, 3], 0.75), 4);
});

test('CSV, caveats and traces distinguish unsupported, failed and measured zero', () => {
  const config = { ...defaults, trials: 3 };
  const row = summary({ id: 'flare', timing: { totalsMs: [5, 6, 7], medianMs: 1 },
    metrics: { escaped: 0, meanY: 3, minY: 0.5, finalRmsSpeed: 0 } });
  const failed = summary({ id: 'jolt', error: 'error,with newline\n=1' });
  const [header, body, error] = csv({ config, rows: [row, failed] }).trim().split('\r\n').map(r => r.split(','));
  assert.equal(body.length, header.length);
  assert.equal(error.length, header.length);
  assert.equal(body[header.indexOf('effectiveE')], '');
  assert.equal(body[header.indexOf('escaped')], '0');
  assert.equal(error[header.indexOf('status')], 'failed');
  assert.equal(stackStatus({ escaped: 1 }), 'escaped');
  assert.equal(series(row, 'flight'), null);
  assert.deepEqual(series({ frames: { collision: [0, 1, 0, 0, 0, 0, 1, 4, 1, 0, 0, 0, 0, 1] } }, 'collision'), [4]);
});
