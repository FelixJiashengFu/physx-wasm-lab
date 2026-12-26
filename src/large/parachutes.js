import * as THREE from 'three';
import { seededRandom } from '../history.js';
import { housing, instances, memory } from './instruments.js';

const R = 0.5, LINE = 1.28, LOAD_R = 0.18;
const UP = new THREE.Vector3(0, 1, 0);
const AREA = Math.PI * R * R;

// A single strip mesh per fleet, with repeated white gores cut into the dome.
function canopy() {
  const geometry = new THREE.SphereGeometry(R, 16, 6, 0, Math.PI * 2, 0.09, Math.PI / 2 - 0.09);
  const original = geometry.index.array;
  const stripes = [], panels = [];
  for (let i = 0; i < original.length; i += 3) {
    const j = Math.min(original[i], original[i + 1], original[i + 2]) % 17;
    (j % 4 === 0 ? stripes : panels).push(original[i], original[i + 1], original[i + 2]);
  }
  geometry.setIndex(panels);
  geometry.scale(1, 0.69, 1);
  const white = geometry.clone();
  white.setIndex(stripes);
  return [geometry, white];
}

function landingZone(b, half) {
  // Extend the ±36 m studio collider for long crosswind flights. A slightly
  // raised landing mat avoids duplicate ground contacts in the central area.
  b.createStaticBox([252, 0.5, 252], [0, -0.23, 0], undefined, undefined, { invisible: true });
  const { block, assemble } = housing(b);
  for (const sign of [-1, 1]) {
    block([half * 2, 0.024, 0.08], [0, 0.012, sign * half], 0x486180);
    block([0.08, 0.024, half * 2], [sign * half, 0.012, 0], 0x486180);
    for (let i = -half + 1; i < half; i++) {
      block([0.075, 0.024, i % 5 ? 0.34 : 0.86], [i, 0.012, sign * (half + 0.48)], 0x476687);
    }
  }
  assemble();
  for (let r = 1; r <= half - 1; r += 3) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(r - 0.19, r, 96).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: r % 2 ? 0xe5773a : 0x4b8dec }),
    );
    ring.position.y = 0.015;
    b.simGroup.add(ring);
  }
}

export function buildParachutes(b, camera, controls, options = {}) {
  const random = options.random ?? seededRandom(12345);
  const n = [12, 24, 40][(options.scale ?? 2) - 1], count = n * n;
  const pitch = 1.19, half = Math.ceil(n * pitch / 2) + 1;
  landingZone(b, half);
  const [colored, white] = canopy();
  const domes = instances(b, colored, count);
  const stripes = instances(b, white, count, 0xf6fbff);
  domes.material.side = stripes.material.side = THREE.DoubleSide;
  const loads = instances(b, new THREE.BoxGeometry(0.33, 0.35, 0.33), count);
  const cords = new THREE.BufferAttribute(new Float32Array(count * 4 * 6), 3).setUsage(THREE.DynamicDrawUsage);
  const lines = new THREE.LineSegments(
    new THREE.BufferGeometry().setAttribute('position', cords),
    new THREE.LineBasicMaterial({ color: 0x344158, transparent: true, opacity: 0.65 }),
  );
  lines.frustumCulled = false;
  b.simGroup.add(lines);

  const P = b.PhysX;
  const origin = new P.PxTransform(P.PxIDENTITYEnum.PxIdentity);
  const material = b.physics.createMaterial(0.84, 0.72, 0.02);
  const fleet = [];
  for (let i = 0; i < count; i++) {
    const col = i % n, row = Math.floor(i / n);
    const heavy = col >= n / 2;
    const x = (col - (n - 1) / 2) * pitch, z = (row - (n - 1) / 2) * pitch;
    const y = 16 + 6 * (1 - row / (n - 1)) + 1.4 * random();
    const color = heavy ? 0xff5b0b : 0x0955de;
    const body = (height, mass, radius, label) => b.createDynamicActor({
      type: 'sphere', dims: [radius], pos: [x, height, z], mass, material, color,
      visual: false, linearDamping: 0, label: label + (i + 1),
    });
    const load = body(y, heavy ? 1.48 : 0.63, LOAD_R, heavy ? 'Heavy_' : 'Light_');
    const sail = body(y + LINE, 0.22, 0.27, 'Canopy_');
    const tether = P.DistanceJointCreate(b.physics, load.actor, origin, sail.actor, origin);
    tether.setMaxDistance(LINE);
    tether.setTolerance(0.002);
    tether.setDistanceJointFlag(P.PxDistanceJointFlagEnum.eMAX_DISTANCE_ENABLED, true);
    b.sceneJoints.push(tether);
    load.actor.setAngularDamping(5);
    sail.actor.setAngularDamping(5);
    fleet.push({ load, sail, heavy, x, touchdown: null });
  }
  P.destroy(origin);
  material.release();

  let wind = 0.8, cd = 1.35, gust = 0, currentWind = wind;
  const landed = [0, 0], times = [0, 0];
  const history = memory();
  function step(dt) {
    currentWind = wind + gust;
    gust *= Math.exp(-1.6 * dt);
    for (const { sail, load, touchdown } of fleet) {
      if (touchdown !== null) continue;
      // Quadratic relative-air drag on an open canopy, reefed near the ground.
      // Semi-implicit decay limits the impulse at high relative velocities.
      const openness = THREE.MathUtils.clamp((load.mesh.position.y - LOAD_R) / 0.42, 0, 1);
      if (openness < 0.01) continue;
      const v = sail.actor.getLinearVelocity();
      const x = currentWind - v.get_x(), y = -v.get_y(), z = -v.get_z();
      const drag = 0.5 * 1.225 * cd * AREA * openness * Math.hypot(x, y, z);
      const k = drag / (1 + dt * drag / sail.actor.getMass());
      sail.actor.addForce(b.scratchVec(k * x, k * y, k * z), P.PxForceModeEnum.eFORCE, true);
    }
  }
  const m = new THREE.Matrix4(), direction = new THREE.Vector3(), rim = new THREE.Vector3();
  const q = new THREE.Quaternion(), size = new THREE.Vector3();
  function render() {
    for (let i = 0; i < count; i++) {
      const { load, sail } = fleet[i];
      const p = load.mesh.position, a = sail.mesh.position;
      const open = THREE.MathUtils.clamp((p.y - LOAD_R) / 0.42, 0, 1);
      direction.subVectors(a, p).normalize().lerp(UP, 1 - open).normalize();
      q.setFromUnitVectors(UP, direction);
      size.set(0.6 + 0.4 * open, 0.15 + 0.85 * open, 0.6 + 0.4 * open);
      m.compose(a, q, size);
      domes.setMatrixAt(i, m);
      stripes.setMatrixAt(i, m);
      domes.setColorAt(i, sail.mesh.material.color);
      loads.setMatrixAt(i, m.makeTranslation(p));
      loads.setColorAt(i, load.mesh.material.color);
      for (let j = 0; j < 4; j++) {
        rim.set(j === 0 ? R : j === 2 ? -R : 0, 0, j === 1 ? R : j === 3 ? -R : 0)
          .multiply(size).applyQuaternion(q).add(a);
        cords.setXYZ(8 * i + 2 * j, p.x, p.y, p.z);
        cords.setXYZ(8 * i + 2 * j + 1, rim.x, rim.y, rim.z);
      }
    }
    cords.needsUpdate = true;
    domes.instanceColor.needsUpdate = loads.instanceColor.needsUpdate = true;
    domes.instanceMatrix.needsUpdate = stripes.instanceMatrix.needsUpdate = loads.instanceMatrix.needsUpdate = true;
  }
  function sync(time = 0) {
    const drift = [0, 0];
    for (const item of fleet) {
      const p = item.load.mesh.position;
      if (item.touchdown === null && p.y >= 0 && p.y <= LOAD_R + 0.042) {
        item.touchdown = p.x - item.x;
        const k = Number(item.heavy);
        landed[k]++;
        times[k] += time;
      }
      drift[Number(item.heavy)] += item.touchdown ?? (p.x - item.x);
    }
    history.record(time, {
      light_landed: landed[0], heavy_landed: landed[1], mean_drift_m: (drift[0] + drift[1]) / count,
      light_drift_m: drift[0] * 2 / count, heavy_drift_m: drift[1] * 2 / count,
      light_mean_landing_s: landed[0] ? times[0] / landed[0] : null,
      heavy_mean_landing_s: landed[1] ? times[1] / landed[1] : null, wind_m_s: currentWind,
    });
    render();
  }
  sync();
  const d = 40 + 0.95 * n;
  camera.position.set(0.32 * d, 10 + 0.5 * d, 0.93 * d);
  controls.target.set(1.7, 10, 0);
  controls.update();
  return {
    id: 'parachutes',
    controls: [
      { label: ['侧风速度', 'Crosswind'], min: -2, max: 2, step: 0.1, value: wind, unit: ' m/s',
        onInput(v) {
          wind = v;
          currentWind = wind + gust;
          history.read().wind_m_s = currentWind;
        } },
      { label: ['阻力系数', 'Drag coefficient'], min: 0.6, max: 2.4, step: 0.05, value: cd,
        onInput(v) { cd = v; } },
      { label: ['施加阵风', 'Apply gust'], onClick() { gust = wind < 0 ? -4 : 4; } },
    ],
    onBeforeStep: step, onAfterSync: sync,
    onReplay(time) { history.seek(time); render(); },
    metrics: () => ({ ...history.read() }),
    readout(lang) {
      const stats = history.read();
      if (stats.light_landed + stats.heavy_landed === count) {
        return (lang === 'zh' ? '平均落地  蓝 ' : 'Mean  Blue ') + stats.light_mean_landing_s.toFixed(2) +
          ' s  ·  ' + (lang === 'zh' ? '橙 ' : 'Orange ') + stats.heavy_mean_landing_s.toFixed(2) + ' s';
      }
      return (lang === 'zh' ? '落地  蓝 ' : 'Down  Blue ') + stats.light_landed +
        (lang === 'zh' ? '  橙 ' : '  Orange ') + stats.heavy_landed +
        (lang === 'zh' ? '  ·  漂移 ' : '  ·  Drift ') + stats.mean_drift_m.toFixed(2) + ' m';
    },
  };
}
