import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const NAVY = 0x1d344f;
const SLATE = 0x516e8d;
const WHITE = 0xe6effc;
const BLUE = 0x1564f4;
const AMBER = 0xff8716;
const X_AXIS = new THREE.Vector3(1, 0, 0);

function view(camera, controls, eye, target) {
  camera.position.set(...eye);
  controls.target.set(...target);
  controls.update();
}

// Trim belongs to the scene graph. Structural parts also have PhysX shapes.
function trim(parent, size, pos, color, radius = 0) {
  const geometry = radius ? new RoundedBoxGeometry(...size, 2, radius) : new THREE.BoxGeometry(...size);
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.28 }),
  );
  mesh.position.set(...pos);
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function plate(parent, pos, width, height, rotation, text) {
  if (typeof document === 'undefined') return () => {}; // headless solver
  const canvas = document.createElement('canvas');
  canvas.height = 96;
  canvas.width = Math.round((96 * width) / height);
  const ctx = canvas.getContext('2d');
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicMaterial({ map, toneMapped: false });
  material.addEventListener('dispose', () => map.dispose());
  const face = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
  face.position.set(...pos);
  face.rotation.x = rotation;
  parent.add(face);
  const write = (value) => {
    ctx.fillStyle = '#1d344f';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#f1f7ff';
    ctx.font = 'bold 72px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(value, canvas.width / 2, 74, canvas.width - 8);
    map.needsUpdate = true;
  };
  write(text);
  return write;
}

function relaunch(bridge, entry, position, rotation, velocity = [0, 0, 0]) {
  const { actor, mesh } = entry;
  mesh.position.copy(position);
  mesh.quaternion.copy(rotation);
  actor.setGlobalPose(bridge.scratchPose(...position.toArray(), ...rotation.toArray()), true);
  actor.setAngularVelocity(bridge.scratchVec(0, 0, 0), true);
  actor.setLinearVelocity(bridge.scratchVec(...velocity), true);
}

// Each sphere is a physical pendulum on a real X-axis hinge. The lengths give
// 14...25 small-angle cycles per wave, including the sphere's own inertia.
function pendulum(bridge, camera, controls) {
  const P = bridge.PhysX;
  const height = 5.8;
  const radius = 0.315;
  let angle = 34;
  let damping = 0.005;
  let elapsed = 0;
  const top = bridge.createStaticBox([10, 0.24, 0.4], [0, height, 0], undefined, NAVY);
  for (const x of [-4.8, 4.8]) {
    bridge.createStaticBox([0.26, 5.6, 0.31], [x, 2.92, 0], undefined, SLATE);
    bridge.createStaticBox([0.7, 0.23, 4.4], [x, 0.115, 0], undefined, NAVY);
    trim(bridge.simGroup, [0.46, 0.92, 0.44], [x, 0.59, 0], BLUE, 0.06);
    trim(bridge.simGroup, [0.55, 0.54, 0.53], [x, height, 0], BLUE, 0.065);
    trim(bridge.simGroup, [0.6, 0.12, 0.32], [x, 0.25, 1.94], AMBER, 0.03);
  }
  trim(bridge.simGroup, [9.1, 0.05, 0.41], [0, height + 0.085, 0], WHITE);
  const bobs = Array.from({ length: 12 }, (_, i) => {
    const x = (i - 5.5) * 0.76;
    const equivalent = 4.65 * (14 / (14 + i)) ** 2;
    const length = (equivalent + Math.sqrt(equivalent ** 2 - 1.6 * radius ** 2)) / 2;
    const color =
      i < 6
        ? new THREE.Color(BLUE).lerp(new THREE.Color(0x70d5ff), i / 6)
        : new THREE.Color(0xffd454).lerp(new THREE.Color(0xff570e), (i - 6) / 5);
    const entry = bridge.createDynamicActor({
      type: 'sphere',
      dims: [radius],
      pos: [x, height - length, 0],
      color,
      mass: 1,
      angularDamping: 0,
      linearDamping: damping,
      metalness: 0.43,
      roughness: 0.2,
      label: 'Bob_' + (i + 1),
    });
    const base = bridge.tmpLocalPose0;
    const pivot = bridge.tmpLocalPose1;
    base.set_p(bridge.scratchVec(x, 0, 0));
    base.set_q(bridge.scratchQuat(0, 0, 0, 1));
    pivot.set_p(bridge.scratchVec(0, length, 0));
    pivot.set_q(bridge.scratchQuat(0, 0, 0, 1));
    bridge.sceneJoints.push(P.RevoluteJointCreate(bridge.physics, top, base, entry.actor, pivot));
    trim(bridge.simGroup, [0.21, 0.35, 0.48], [x, height, 0], color, 0.04);
    const rod = trim(bridge.simGroup, [0.028, length, 0.028], [x, 0, 0], NAVY);
    return { x, length, entry, rod };
  });

  function syncRods() {
    for (const { entry, rod } of bobs) {
      const p = entry.mesh.position;
      rod.position.set(p.x, (p.y + height) / 2, p.z / 2);
      rod.quaternion.copy(entry.mesh.quaternion);
    }
  }

  function release() {
    elapsed = 0;
    const rotation = new THREE.Quaternion().setFromAxisAngle(X_AXIS, THREE.MathUtils.degToRad(angle));
    for (const bob of bobs) {
      const p = new THREE.Vector3(0, -bob.length, 0).applyQuaternion(rotation);
      p.x = bob.x;
      p.y += height;
      relaunch(bridge, bob.entry, p, rotation);
      bob.lastCrossing = null;
      bob.period = null;
      bob.previousZ = p.z;
    }
    syncRods();
  }
  release();
  view(camera, controls, [5.5, 5.9, 14.7], [0.2, 2.6, 0]);
  return {
    id: 'pendulum',
    controls: [
      {
        label: ['释放角', 'Release angle'],
        value: angle,
        min: 5,
        max: 60,
        step: 1,
        unit: '°',
        onInput(value) {
          angle = value;
          release();
        },
      },
      {
        label: ['线性阻尼', 'Linear damping'],
        value: damping,
        min: 0,
        max: 0.25,
        step: 0.005,
        unit: ' s⁻¹',
        onInput(value) {
          damping = value;
          bobs.forEach((bob) => bob.entry.actor.setLinearDamping(value));
        },
      },
      { label: ['同步释放', 'Release together'], onClick: release },
    ],
    onBeforeStep(dt) {
      elapsed += dt;
    },
    onReplay: syncRods,
    metrics: () => ({ first_period_s: bobs[0].period, last_period_s: bobs.at(-1).period,
      first_z_m: bobs[0].entry.mesh.position.z, last_z_m: bobs.at(-1).entry.mesh.position.z }),
    onAfterSync() {
      syncRods();
      for (const bob of bobs) {
        const z = bob.entry.mesh.position.z;
        if (bob.previousZ < 0 && z >= 0) {
          if (bob.lastCrossing !== null) bob.period = elapsed - bob.lastCrossing;
          bob.lastCrossing = elapsed;
        }
        bob.previousZ = z;
      }
    },
    readout(lang) {
      const time = (bob) => bob.period?.toFixed(2) ?? '—';
      return (
        (lang === 'zh' ? '首 / 末摆实测周期 ' : 'First / last period ') +
        time(bobs[0]) +
        ' / ' +
        time(bobs.at(-1)) +
        ' s'
      );
    },
  };
}

// A matched pair of materials on each track and sled makes its displayed μ
// independent of the shared material sliders and PhysX's averaging rule.
function friction(bridge, camera, controls) {
  let incline = 24;
  let launchSpeed = 0;
  const ramp = new THREE.Group();
  ramp.position.set(0, 0.44, 4.4);
  bridge.simGroup.add(ramp);
  const supports = [-3.8, 3.8].map((x) => trim(bridge.simGroup, [0.35, 1, 0.42], [x, 0, 0], SLATE));
  const fixtures = [];
  function fixture(size, pos, color, material) {
    const actor = bridge.createStaticBox(size, pos, undefined, color, { material, invisible: true });
    const mesh = trim(ramp, size, pos, color, 0.024);
    mesh.castShadow = true;
    fixtures.push({ actor, mesh });
  }
  fixture([8.5, 0.78, 0.86], [0, 0.07, 0.43], NAVY);
  fixture([8.5, 0.44, 0.24], [0, -0.04, -9.12], NAVY);
  for (let i = 0; i <= 5; i++) {
    fixture([0.085, 0.36, 9], [(i - 2.5) * 1.68, -0.05, -4.5], SLATE);
  }
  const colors = [BLUE, 0x18a9ef, 0x15b9b4, AMBER, 0xf35319];
  const lanes = [0.03, 0.12, 0.24, 0.42, 0.72].map((mu, i) => {
    const x = (i - 2) * 1.68;
    const material = bridge.physics.createMaterial(mu, mu, 0);
    fixture([1.6, 0.26, 9], [x, -0.13, -4.5], WHITE, material);
    trim(ramp, [0.09, 0.008, 8.95], [x - 0.68, 0.005, -4.5], colors[i]);
    trim(ramp, [1.55, 0.04, 0.12], [x, 0.465, 0.08], colors[i]);
    plate(ramp, [x, 0.466, 0.49], 1.55, 0.65, -Math.PI / 2, 'μ ' + mu.toFixed(2));
    const entry = bridge.createDynamicActor({
      type: 'box',
      dims: [1.04, 0.52, 1.14],
      pos: [x, 5, -3],
      color: colors[i],
      mass: 2,
      material,
      label: 'Sled_μ' + mu.toFixed(2),
    });
    material.release(); // both shapes retain their references
    return { entry, x };
  });
  for (let i = 1; i <= 8; i++) {
    trim(ramp, [8.4, 0.005, 0.028], [0, 0.004, -i], i === 1 ? NAVY : 0xa2b8d1);
  }

  const world = (local) => local.clone().applyQuaternion(ramp.quaternion).add(ramp.position);
  function release() {
    ramp.rotation.x = THREE.MathUtils.degToRad(incline);
    const q = ramp.quaternion;
    for (const { actor, mesh } of fixtures) {
      actor.setGlobalPose(bridge.scratchPose(...world(mesh.position).toArray(), ...q.toArray()));
    }
    for (const leg of supports) {
      const p = world(new THREE.Vector3(leg.position.x, -0.2, -8.65));
      leg.scale.y = p.y;
      leg.position.set(p.x, p.y / 2, p.z);
    }
    const velocity = new THREE.Vector3(0, 0, launchSpeed).applyQuaternion(q).toArray();
    for (const { entry, x } of lanes) {
      relaunch(bridge, entry, world(new THREE.Vector3(x, 0.264, -8)), q, velocity);
    }
  }
  release();
  view(camera, controls, [4.9, 11.9, 15.6], [0.1, 1.3, 0.5]);
  const inverse = new THREE.Quaternion(), local = new THREE.Vector3();
  function finishCount() {
    inverse.copy(ramp.quaternion).invert();
    let count = 0;
    for (const { entry, x } of lanes) {
      local.copy(entry.mesh.position).sub(ramp.position).applyQuaternion(inverse);
      if (local.z >= -1 && local.z < 0 && local.y > 0 && local.y < 0.7 && Math.abs(local.x - x) < 0.8) count++;
    }
    return count;
  }
  return {
    id: 'friction',
    controls: [
      {
        label: ['坡角', 'Incline'],
        value: incline,
        min: 3,
        max: 48,
        step: 1,
        unit: '°',
        onInput(value) {
          incline = value;
          release();
        },
      },
      {
        label: ['初速度', 'Initial speed'],
        value: launchSpeed,
        min: 0,
        max: 5,
        step: 0.1,
        unit: ' m/s',
        onInput(value) {
          launchSpeed = value;
          release();
        },
      },
      { label: ['重新起滑', 'Run again'], onClick: release },
    ],
    metrics: () => ({ in_finish_zone: finishCount(), incline_deg: incline, initial_speed_m_s: launchSpeed }),
    readout(lang) {
      return (
        'tan θ = ' +
        Math.tan(ramp.rotation.x).toFixed(2) +
        (lang === 'zh' ? ' · 终点区 ' : ' · Finish zone ') +
        finishCount() +
        ' / 5'
      );
    },
  };
}

// The balls are constrained to the board's XY plane, so no camera-facing
// collider blocks picking. Only their first entry into a bin is counted.
function galton(bridge, camera, controls, random) {
  const pitch = 1.04;
  const radius = 0.15;
  const limit = 96;
  const bins = Array(9).fill(0);
  const balls = [];
  let bias = 0;
  let goal = 36;
  let interval = 0.24;
  let wait = 0;
  const width = pitch * bins.length;
  bridge.createStaticBox([width, 10.6, 0.25], [0, 5.7, -0.47], undefined, NAVY);
  bridge.createStaticBox([width + 0.8, 0.54, 1.66], [0, 0.27, 0], undefined, NAVY);
  for (const side of [-1, 1]) {
    const x = side * (width / 2 + 0.12);
    bridge.createStaticBox([0.24, 10.6, 0.82], [x, 5.7, 0], undefined, SLATE);
    trim(bridge.simGroup, [0.3, 0.4, 0.9], [x, 10.85, 0], BLUE, 0.045);
  }
  for (let row = 0; row < 8; row++) {
    const n = row % 2 ? 8 : 9;
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * pitch;
      bridge.createStaticCylinderPeg(
        0.115,
        0.62,
        [x, 9.2 - row * 0.74, 0],
        [0, Math.PI / 2, 0],
        Math.abs(x) <= (row * pitch) / 2 ? WHITE : SLATE,
      );
    }
  }
  const counters = bins.map((_, i) => {
    const x = (i - 4) * pitch;
    if (i > 0) bridge.createStaticBox([0.064, 3.12, 0.72], [x - pitch / 2, 2.1, 0], undefined, SLATE);
    trim(bridge.simGroup, [pitch - 0.06, 0.06, 0.06], [x, 0.53, 0.817], i === 4 ? AMBER : BLUE);
    return plate(bridge.simGroup, [x, 0.25, 0.84], 0.88, 0.47, 0, '0');
  });
  const displayed = bins.slice();
  function showCounts(values) {
    values.forEach((value, i) => {
      if (displayed[i] !== value) counters[i](String(value));
      displayed[i] = value;
    });
  }
  function binIndex({ x, y }) {
    if (y > 3.47 || y < 0.54 || Math.abs(x) >= width / 2) return -1;
    return Math.round(x / pitch) + 4;
  }
  const feed = trim(bridge.simGroup, [0.6, 0.18, 0.85], [0, 10.84, 0], AMBER, 0.04);
  const material = bridge.physics.createMaterial(0.005, 0.005, 0.36);
  material.setFrictionCombineMode(bridge.PhysX.PxCombineModeEnum.eMIN);
  function drop() {
    const entry = bridge.createDynamicActor({
      type: 'sphere',
      dims: [radius],
      pos: [bias + (random() - 0.5) * 0.16, 10.48, 0],
      mass: 0.12,
      material,
      linearDamping: 1.65,
      color: balls.length % 3 ? AMBER : 0x5bcfff,
      roughness: 0.26,
      metalness: 0.15,
      label: 'Bead_' + (balls.length + 1),
    });
    const flags = bridge.PhysX.PxRigidDynamicLockFlagEnum;
    for (const flag of [flags.eLOCK_LINEAR_Z, flags.eLOCK_ANGULAR_X, flags.eLOCK_ANGULAR_Y]) {
      entry.actor.setRigidDynamicLockFlag(flag, true);
    }
    entry.actor.setLinearVelocity(bridge.scratchVec(0, -2.5, 0), true);
    balls.push(entry);
    wait = interval;
  }
  drop();
  view(camera, controls, [1.2, 6.7, 20.8], [0, 5.5, 0]);
  return {
    id: 'galton',
    dispose() {
      material.release();
    },
    controls: [
      {
        label: ['投放偏移', 'Feed offset'],
        value: bias,
        min: -0.4,
        max: 0.4,
        step: 0.01,
        unit: ' m',
        onInput(value) {
          bias = value;
          feed.position.x = value;
        },
      },
      {
        label: ['投放间隔', 'Drop interval'],
        value: interval,
        min: 0.2,
        max: 0.8,
        step: 0.02,
        unit: ' s',
        onInput(value) {
          interval = value;
        },
      },
      {
        label: ['追加 12 颗（上限 96）', 'Add 12 beads (max 96)'],
        onClick() {
          goal = Math.min(goal + 12, limit);
        },
      },
    ],
    onBeforeStep(dt) {
      wait -= dt;
      if (balls.length >= goal || wait > 0 || bridge.dynamicEntries.length >= 300) return;
      if (!balls.some(({ mesh }) => mesh.position.y > 10.05 && Math.abs(mesh.position.x - bias) < 0.5)) drop();
    },
    onAfterSync() {
      for (const ball of balls) {
        const i = binIndex(ball.mesh.position);
        if (ball.binned || i < 0) continue;
        bins[i]++;
        ball.binned = true;
      }
      showCounts(bins);
    },
    metrics: () => ({ binned: bins.reduce((a, b) => a + b, 0), released: balls.length,
      ...Object.fromEntries(bins.map((n, i) => ['bin_' + (i + 1), n])) }),
    onReplay() {
      const visible = Array(bins.length).fill(0);
      for (const { mesh } of balls) {
        const i = binIndex(mesh.position);
        if (mesh.visible && i >= 0) visible[i]++;
      }
      showCounts(visible);
    },
    readout(lang) {
      return (
        (lang === 'zh' ? '入槽 ' : 'Binned ') +
        displayed.reduce((a, b) => a + b, 0) +
        ' / ' +
        goal +
        ' · ' +
        displayed.join(' ')
      );
    },
  };
}

export function buildExperiment(id, bridge, camera, controls, options = {}) {
  if (id === 'pendulum') return pendulum(bridge, camera, controls);
  if (id === 'friction') return friction(bridge, camera, controls);
  if (id === 'galton') return galton(bridge, camera, controls, options.random ?? Math.random);
}
