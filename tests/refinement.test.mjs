import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DT, END, orbit, csv, encounter, settings, defaults, refinements } from '../src/warp/encounter.js';
import { loadWarp } from '../src/warp/runtime.js';
import { flybys, sameOrbit } from '../src/warp/paired.js';

const factory = await loadWarp(readFileSync('vendor/engines/warp.wasm'));

test('refining Verlet samples the moving centres at every internal step and retains the same outer clock', () => {
  for (const substeps of refinements) {
    const config = { ...defaults, stars: 4096, substeps };
    const wasm = factory(), calls = [];
    const run = encounter({ ...wasm, tide(...args) { calls.push(args); wasm.tide(...args); } }, config);
    run.move(6);
    assert.equal(run.path.length, END + 1);
    assert.equal(run.samples.length, 2);
    assert.equal(calls.length, 6 * substeps);
    for (const [i, args] of calls.entries()) {
      assert.deepEqual(args, [config.stars, config.ratio, DT / substeps,
        ...orbit(config, i / substeps).positions, ...orbit(config, (i + 1) / substeps).positions]);
    }
    run.move(123);
    const pose = run.x.slice(), velocity = run.v.slice();
    run.move(10);
    run.move(123);
    assert.deepEqual(run.x, pose);
    assert.deepEqual(run.v, velocity);
    const header = csv(run).split('\r\n')[0];
    assert.equal(header.endsWith(',substeps,step_Myr'), substeps > 1);
  }
});

test('refinement settings are bounded and invalidate both paired runs and scan data', () => {
  for (const bad of [8, -1, .5, 0, Infinity, null, 'invalid']) assert.equal(settings({ substeps: bad }).substeps, 1);
  const worlds = flybys(factory);
  worlds.set({ stars: 4096 }, 155);
  worlds.move(12);
  const { model, peer } = worlds;
  worlds.set({ stars: 4096, substeps: 4 }, 155);
  assert.ok(!sameOrbit(model.config, worlds.model.config));
  assert.ok(!sameOrbit(peer.config, worlds.peer.config));
  assert.equal(worlds.model.frame + worlds.peer.frame, 0);
  const forward = encounter(factory(), { stars: 4096 }, { checkpoints: false });
  forward.move(12);
  assert.throws(() => forward.move(5), /forward-only/);
});
