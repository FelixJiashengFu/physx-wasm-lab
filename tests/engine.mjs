import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

// Exercise the shipped WASM and scene hooks at a fixed 60 Hz without a render loop.
export async function verifyEngine(browser) {
  const dist = new URL('../dist/', import.meta.url);
  const html = await readFile(new URL('index.html', dist), 'utf8');
  const map = html.match(/<script\s+type=["']importmap["']\s*>[\s\S]*?<\/script>/i)?.[0];
  assert.ok(map, 'Offline build needs the import map from index.html');
  const origin = 'http://lab.test';
  const page = await browser.newPage({ serviceWorkers: 'block' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  try {
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort();
      if (url.pathname === '/') return route.fulfill({ contentType: 'text/html', body: '<!doctype html>' + map });
      if (url.pathname === '/favicon.ico') return route.fulfill({ status: 204 });
      if (!/^\/(src|vendor)\/[\w./-]+\.(m?js|wasm)$/.test(url.pathname)) return route.abort();
      return route.fulfill({
        path: fileURLToPath(new URL('.' + url.pathname, dist)),
        contentType: url.pathname.endsWith('.wasm') ? 'application/wasm' : 'application/javascript',
      });
    });
    await page.goto(origin);
    const count = await page.evaluate(async () => {
      const THREE = await import('three');
      const { PhysXBridge } = await import('./src/physx-bridge.js');
      const { mechanics } = await import('./src/mechanics.js');
      const { structures } = await import('./src/structures.js');
      const presets = { ...mechanics, ...structures };
      const { buildScene } = await import('./src/measure/scenes.js');
      const group = new THREE.Group();
      const b = new PhysXBridge(new THREE.Scene(), group);
      const camera = new THREE.PerspectiveCamera(45, 1.5, 0.1, 240);
      const controls = { target: new THREE.Vector3(), update() { camera.lookAt(this.target); } };
      await b.init();
      let scenario = 'Initialization', count = 0;
      function check(condition, message) {
        if (!condition) throw new Error(scenario + ' — ' + message);
      }
      function near(measured, expected, tolerance, label) {
        check(Math.abs(measured - expected) <= tolerance, label + ' expected ' + expected + ' ± ' + tolerance + ', got ' + measured);
      }
      check(b.versionString === '5.12.0', 'unexpected PhysX version ' + b.versionString);
      function run(id, overrides, verify) {
        scenario = b.solverType + ' ' + id + ' ' + JSON.stringify(overrides);
        const preset = presets[id];
        const params = Object.fromEntries(preset.params.map(p => [p.key, p.value]));
        const ctx = preset.build(b, camera, controls, { ...params, ...overrides });
        const actors = [...b.dynamicEntries, ...b.kinematicEntries];
        const read = () => ctx.readout().map(row => parseFloat(row.value));
        let frame = 0;
        function advance(frames) {
          for (let i = 0; i < frames; i++) {
            for (const k of b.kinematicEntries) k.update(frame / 60, k.actor);
            ctx.onBeforeStep?.(1 / 60, frame / 60);
            b.pxScene.simulate(1 / 60);
            b.pxScene.fetchResults(true);
            b.syncMeshes(false);
            ctx.onAfterSync?.(++frame / 60);
            for (const { mesh, label } of actors) {
              check(mesh.position.lengthSq() < 1e6 && Math.abs(mesh.quaternion.lengthSq() - 1) < 0.001,
                'invalid pose for ' + label + ' at frame ' + frame);
            }
          }
          return read();
        }
        try {
          b.syncMeshes(false);
          ctx.onAfterSync?.(0);
          verify(advance, actors);
          const final = read();
          check(final.length === 3 && final.every(Number.isFinite), 'missing or invalid final measurements');
          count++;
        } finally {
          ctx.dispose?.();
          b.clearScene();
        }
        check(!group.children.length && !b.sceneJoints.length && !b.actorByPtr.size, 'scene objects survived reset');
      }

      function verifyOriginals(solver) {
        for (const id of ['wrecking', 'stack', 'cradle', 'articulation', 'pachinko', 'orbital']) {
          scenario = solver + ' ' + id;
          b.setGravityY(id === 'orbital' ? 0 : -9.81);
          const options = { seed: 37, cradleDrop: 2 };
          const ctx = buildScene(id, b, camera, controls, options);
          const initial = b.dynamicEntries.map(e => e.mesh.position.clone());
          const chain = b.dynamicEntries.filter(e => /^(Chain_|WreckingBall)/.test(e.label));
          let peak = 0;
          for (let frame = 0; frame < 480; frame++) {
            for (const k of b.kinematicEntries) k.update(frame / 60, k.actor);
            ctx.onBeforeStep?.(1 / 60, frame / 60);
            b.pxScene.simulate(1 / 60);
            b.pxScene.fetchResults(true);
            b.syncMeshes(false);
            ctx.onAfterSync?.((frame + 1) / 60);
            for (const e of chain) {
              const v = e.actor.getLinearVelocity();
              peak = Math.max(peak, Math.hypot(v.get_x(), v.get_y(), v.get_z()));
            }
            if (id === 'cradle' && frame === 124) {
              const raised = b.dynamicEntries.filter(e => e.mesh.position.y > 2.8);
              check(raised.length === 2 && raised[0].mesh.position.x > 0, 'expected two bobs to rise on the right');
            }
          }
          check(b.dynamicEntries.every(e => e.mesh.position.lengthSq() < 1e6), 'invalid pose');
          if (id === 'wrecking') check(chain.length === 7 && peak > 4 && peak < 15, 'unstable chain ' + peak);
          if (id === 'stack') check(parseInt(ctx.readout()[0].value) >= 14, 'domino chain stalled');
          if (id === 'articulation') {
            check(ctx.art.getDofs() === 4, 'joint count');
            check(ctx.joints.every(j => Number.isFinite(j.joint.getJointPosition(j.axis))), 'invalid joint');
          }
          if (id === 'pachinko') check(b.kinematicEntries.length === 2 && b.dynamicEntries.length === 65, 'chute size');
          if (id === 'orbital') {
            buildScene(id, b, camera, controls, options);
            check(b.dynamicEntries.every((e, i) => e.mesh.position.equals(initial[i])), 'initial seed mismatch');
          }
          b.clearScene();
          count++;
        }
        b.setGravityY(-9.81);
      }

      for (const solver of ['TGS', 'PGS']) {
        scenario = solver;
        if (b.solverType !== solver) b.rebuildWithSolver(solver);
        check(b.pxScene.getSolverType() === b.PhysX.PxSolverTypeEnum['e' + solver], 'incorrect native solver');
        verifyOriginals(solver);
        run('projectile', { angle: 45, speed: 11, height: 1.8 }, (advance, [ball]) => {
          const start = ball.mesh.position.clone();
          const v = 11 / Math.sqrt(2);
          advance(30);
          near(ball.mesh.position.x - start.x, v * 0.5, 0.01, 'horizontal travel at 0.5 s');
          near(ball.mesh.position.y - start.y, v * 0.5 - 9.81 / 8, 0.06, 'vertical rise at 0.5 s');
          const [ideal, measured, time] = advance(120);
          near(ideal, 13.93, 0.01, 'analytic range');
          near(measured, ideal, 0.2, 'first floor crossing');
          near(time, ideal / v, 0.03, 'flight duration');
        });
        run('incline', { angle: 30, frictionA: 0, frictionB: 0.9 }, advance => {
          const [time, held] = advance(180);
          near(time, Math.sqrt(16 / (9.81 * 0.5)), 0.03, 'frictionless 8 m run');
          near(held, 0, 0.08, 'high friction block travel');
        });
        for (const e of [0, 1]) {
          run('collision', { massA: 2, massB: 2, speed: 4, restitution: e }, (advance, carts) => {
            advance(75);
            const velocities = carts.map(c => c.actor.getLinearVelocity().get_x());
            near(velocities[0], 2 * (1 - e), 0.06, 'cart A speed');
            near(velocities[1], 2 * (1 + e), 0.06, 'cart B speed');
            // The readout must retain first-impact data even after reaching a bumper.
            const [a, b, momentum] = advance(210);
            near(a, velocities[0], 0.03, 'first impact A');
            near(b, velocities[1], 0.03, 'first impact B');
            near(momentum, 8, 0.02, 'conserved x momentum');
          });
        }
        run('bridge', { mass: 24, speed: 3.5, stiffness: 550 }, advance => {
          const [start] = advance(0);
          const [end, sag, peak] = advance(180);
          check(start < 0 && end > 0, 'the load did not cross midspan');
          check(peak >= sag && peak > 5 && peak < 40, 'unexpected peak sag ' + peak + ' cm');
        });
        run('wave', { length: 4.5, angle: 35 }, advance => {
          check(Number.isNaN(advance(90)[1]), 'period reported before two crossings');
          const [ideal, period] = advance(270);
          near(ideal, 4.36, 0.01, 'finite-angle period');
          near(period, ideal, 0.04, 'long bob period');
        });
        run('quake', { amplitude: 35, frequency: 1, floors: 9 }, advance => {
          const deck = b.kinematicEntries[0].mesh;
          advance(136);
          near(deck.position.x, 0.35, 0.002, 'table positive peak');
          const roofs = advance(30);
          near(deck.position.x, -0.35, 0.002, 'table negative peak');
          check(roofs.every(y => y > 0 && y < 7), 'implausible roof heights ' + roofs);
        });
      }
      return count;
    });
    assert.deepEqual(errors, []);
    console.log(count + ' PhysX experiment runs passed across TGS and PGS');
  } finally {
    await page.close();
  }
}
