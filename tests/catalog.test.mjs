import assert from 'node:assert/strict';
import test from 'node:test';
import { catalog, defaults, groups } from '../src/catalog.js';
import { sweepPoints } from '../src/sweep-ui.js';
import { sweepSeconds } from '../src/sweep.js';

test('the library lists each scene exactly once and all default settings respect slider bounds', () => {
  const ids = groups.flatMap(g => g.ids);
  assert.deepEqual(ids.sort(), Object.keys(catalog).sort());
  for (const id of ids) {
    const params = catalog[id].params ?? [];
    const config = defaults(id);
    for (const p of params) {
      assert.ok(p.min <= config[p.key] && config[p.key] <= p.max);
      assert.ok(p.step > 0);
    }
    assert.equal(!!catalog[id].build, !!sweepSeconds[id]);
  }
});

test('URL values are bounded, snapped and replaced with defaults if missing or nonfinite', () => {
  assert.deepEqual(defaults('wave', new URLSearchParams('angle=oops&length=4.66&count=200')),
    { angle: 35, length: 4.7, count: 14 });
  assert.deepEqual(defaults('bridge', new URLSearchParams('mass=-1&speed=Infinity')),
    { mass: 2, speed: 3.5, stiffness: 550 });
  assert.equal(defaults('bridge', new URLSearchParams('speed=0')).speed, 0);
});

test('sweeps include endpoints, eliminate duplicate discrete settings and reject reversed ranges', () => {
  const mass = catalog.bridge.params[0];
  assert.deepEqual(sweepPoints(mass, 2, 50, 9), [2,8,14,20,26,32,38,44,50]);
  assert.deepEqual(sweepPoints(mass, 2, 6, 9), [2,4,6]);
  assert.deepEqual(sweepPoints(mass, 6, 2, 5), []);
});
