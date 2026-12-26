import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { makeBridge } from './wasm.mjs';
import { PoseHistory } from '../src/history.js';
import { micro } from '../src/scales/micro.js';
import { profileFor } from '../src/scales/profiles.js';

function trial(b, id, values) {
  b.setGravityY(id === 'deflector' ? 0 : -9.81);
  const scene = micro[id](
    b,
    new THREE.PerspectiveCamera(),
    { target: new THREE.Vector3(), update() {} },
    { trial: values },
  );
  const { substeps } = profileFor(id);
  const dt = 1 / (60 * substeps);
  const history = new PoseHistory();
  let frame = 0;
  const initial = scene.metrics();
  history.record(b);
  function advance(n) {
    while (n--) {
      for (let j = 0; j < substeps; j++) {
        scene.onBeforeStep(dt, frame / 60 + j * dt);
        assert.ok(b.pxScene.simulate(dt));
        assert.ok(b.pxScene.fetchResults(true));
      }
      b.syncMeshes(false);
      scene.onAfterSync(++frame / 60);
      history.record(b);
    }
    return scene.metrics();
  }
  function checkReplay() {
    const current = scene.metrics();
    history.show(0);
    scene.onReplay(0);
    assert.deepEqual(scene.metrics(), initial);
    history.show(frame);
    scene.onAfterSync(frame / 60);
    assert.deepEqual(scene.metrics(), current);
    b.clearScene();
    assert.equal(b.actorByPtr.size, 0);
    assert.equal(b.kinematicEntries.length, 0);
    assert.equal(b.simGroup.children.length, 0);
  }
  return { controls: scene.controls, advance, checkReplay };
}

for (const solver of ['TGS', 'PGS']) {
  test(solver + ' — vibrating blades discriminate by grain diameter', async () => {
    const b = await makeBridge();
    b.rebuildWithSolver(solver);
    const run = trial(b, 'sieve');
    const d = run.advance(150);
    assert.ok(d.fine_below > 30);
    assert.equal(d.coarse_below, 0);
    run.checkReplay();
    const closed = trial(b, 'sieve', [0.25]);
    assert.equal(closed.advance(100).fine_below, 0);
    closed.checkReplay();
    const opened = trial(b, 'sieve', [0.95]);
    const wide = opened.advance(120);
    assert.ok(wide.fine_below > 50 && wide.coarse_below > 35);
    opened.controls.at(-1).onClick();
    assert.equal(opened.advance(1).coarse_below, 0);
    b.clearScene();
  });

  test(solver + ' — Stokes speed varies with squared diameter, viscosity and upflow', async () => {
    const b = await makeBridge();
    b.rebuildWithSolver(solver);
    const { advance, controls, checkReplay } = trial(b, 'settling');
    const d = advance(60);
    assert.ok(Math.abs(d.orange_down_mm_s - 17.44) < 0.01);
    assert.ok(Math.abs(d.orange_down_mm_s / d.blue_down_mm_s - 4) < 0.001);
    controls[0].onInput(180);
    const viscous = advance(60);
    assert.ok(Math.abs(viscous.cyan_down_mm_s - d.cyan_down_mm_s / 2) < 0.01);
    controls[1].onInput(4);
    const flow = advance(60);
    assert.ok(flow.blue_down_mm_s < 0 && flow.cyan_down_mm_s > 0);
    checkReplay();
    assert.equal(b.staticSceneActors.length, 0);
  });

  test(solver + ' — droplet deflection follows qE(L/v)²/(2m) with signed charges', async () => {
    const b = await makeBridge();
    b.rebuildWithSolver(solver);
    const { advance, controls, checkReplay } = trial(b, 'deflector');
    const d = advance(120);
    const kg = ((1000 * 4 * Math.PI) / 3) * 0.13e-3 ** 3;
    const expected = ((1e-12 * 16000 * (16 / 260) ** 2) / (2 * kg)) * 1000;
    assert.ok(d.hits >= 90);
    assert.ok(Math.abs(d.red_z_mm - expected) < 0.01);
    assert.ok(Math.abs(d.blue_z_mm + expected) < 0.01);
    assert.equal(d.cyan_z_mm, 0);
    controls[0].onInput(-16);
    controls[1].onInput(400);
    const reversed = advance(90);
    assert.ok(Math.abs(reversed.red_z_mm + expected * (260 / 400) ** 2) < 0.01);
    controls[2].onClick();
    assert.equal(advance(5).hits, 0);
    checkReplay();
  });
}
