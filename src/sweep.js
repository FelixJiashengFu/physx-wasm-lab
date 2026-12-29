import * as THREE from 'three';
import { PhysXBridge } from './physx-bridge.js';
import { mechanics } from './mechanics.js';
import { structures } from './structures.js';

const presets = { ...mechanics, ...structures };
export const sweepSeconds = { bridge: 6, wave: 10, quake: 8, projectile: 8, incline: 8, collision: 4 };

function checkAbort(signal) {
  if (signal?.aborted) throw new DOMException('Sweep cancelled', 'AbortError');
}

// Never retain the isolated module between batches. Native scratch objects and
// the dispatcher belong to its private WASM heap, which can then be collected.
function releaseWorld(b) {
  b.clearScene();
  b.groundActor.release();
  b.pxScene.release();
  b.defaultMaterial.release();
  b.heavyMaterial.release();
  b.cradleMaterial.release();
  b.PhysX.CloseExtensions();
  b.physics.release();
  b.foundation.release();
  b.debugGeo.dispose();
  b.debugLineSegments.material.dispose();
}

export async function runSweep({
  scene, values, key, points, solvers, rates = [60], gravity = -9.81, iterations = 10, friction, restitution, signal, onResult,
}) {
  checkAbort(signal);
  const preset = presets[scene];
  const param = preset?.params?.find(p => p.key === key);
  if (!param || !points.length || points.length > 9 ||
      points.some(x => !Number.isFinite(x) || x < param.min || x > param.max)) {
    throw new RangeError('Invalid sweep parameter or points');
  }
  if (!rates.length || rates.some(hz => ![60, 120].includes(hz)) || new Set(rates).size !== rates.length ||
      !solvers.length || solvers.some(s => s !== 'TGS' && s !== 'PGS') || new Set(solvers).size !== solvers.length ||
      !Number.isFinite(gravity) || !Number.isInteger(iterations) || iterations < 1 || iterations > 255 ||
      (friction !== undefined && !(Number.isFinite(friction) && friction >= 0)) ||
      (restitution !== undefined && !(Number.isFinite(restitution) && restitution >= 0 && restitution <= 1))) {
    throw new RangeError('Invalid sweep settings');
  }

  // Snapshot controls before awaiting WASM startup. The UI can be edited while this runs.
  const base = { ...values };
  const plan = points.flatMap(x => solvers.flatMap(solver => rates.map(hz => ({ x, solver, hz }))));
  const world = new THREE.Scene();
  const group = new THREE.Group();
  world.add(group);
  const b = new PhysXBridge(world, group);
  const camera = new THREE.PerspectiveCamera();
  const controls = { target: new THREE.Vector3(), update() {} };
  const rows = [];
  await b.init();
  try {
    b.setGravityY(gravity);
    b.setMaterialParams({ friction, restitution });
    b.setSolverIterations(iterations, Math.max(1, Math.round(iterations / 4)));
    let deadline = performance.now() + 8;
    for (const { x, solver, hz } of plan) {
      const dt = 1 / hz;
      checkAbort(signal);
      // Each trial gets a clean native scene, including contact caches and sleep state.
      if (rows.length || solver !== b.solverType) b.rebuildWithSolver(solver);
      const ctx = preset.build(b, camera, controls, { ...base, [key]: x });
      try {
        b.syncMeshes(false);
        ctx.onAfterSync?.(0);
        for (let frame = 0; frame < sweepSeconds[scene] * hz; frame++) {
          if (performance.now() >= deadline) {
            await new Promise(resolve => setTimeout(resolve, 0));
            checkAbort(signal);
            deadline = performance.now() + 8;
          }
          const t = frame * dt;
          for (const k of b.kinematicEntries) k.update(t, k.actor);
          ctx.onBeforeStep?.(dt, t);
          b.pxScene.simulate(dt);
          b.pxScene.fetchResults(true);
          b.syncMeshes(false);
          ctx.onAfterSync?.((frame + 1) * dt);
        }
        const y = ctx.sweepValue();
        const row = { x, solver, hz, y: Number.isFinite(y) ? y : null };
        rows.push(row);
        onResult?.(row);
        checkAbort(signal);
      } finally {
        ctx.dispose?.();
      }
    }
    return rows;
  } finally {
    releaseWorld(b);
  }
}
