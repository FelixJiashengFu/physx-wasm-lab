import * as THREE from 'three';
import { housing, instances, memory } from '../large/instruments.js';
import { seededRandom } from '../history.js';

// One solver length, time and mass unit correspond to 100 m, 10 s and
// 1,000 t. Thus accelerations keep their SI values, while speeds scale by 10.
const M = 100,
  SPEED = 10,
  TAU = 2 * Math.PI;
const BLUE = 0x1460eb,
  NAVY = 0x143154,
  ICE = 0xddedff,
  STEEL = 0x607b96;
const ORANGE = 0xff6817,
  GOLD = 0xffbd31,
  CYAN = 0x03c6de;
const slider = (label, value, min, max, step, unit) => ({
  label,
  value,
  min,
  max,
  step,
  unit,
  restart: true,
});

function solid(parent, geometry, color, x, y, z) {
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({ color, roughness: 0.58, metalness: 0.08 }),
  );
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

// A cutaway hillside. The plane at the top matches the sloped collision box.
function hillside(b, left, height, right, drop, depth) {
  const profile = new THREE.Shape();
  profile.moveTo(left, 0);
  profile.lineTo(left, height);
  profile.lineTo(right, drop);
  profile.lineTo(right, 0);
  profile.closePath();
  const g = new THREE.ExtrudeGeometry(profile, { depth, bevelEnabled: false });
  solid(b.simGroup, g, 0x8b6c5a, 0, 0, -depth / 2);
  const angle = Math.atan2(drop - height, right - left);
  const length = Math.hypot(drop - height, right - left);
  b.createStaticBox(
    [length, 0.28, depth],
    [(left + right) / 2 + 0.14 * Math.sin(angle), (height + drop) / 2 - 0.14 * Math.cos(angle), 0],
    [0, 0, angle],
    STEEL,
    { invisible: true },
  );
  for (const z of [-1, 1]) {
    const edge = solid(
      b.simGroup,
      new THREE.BoxGeometry(length, 0.2, 0.52),
      0x4d9770,
      (left + right) / 2,
      (height + drop) / 2,
      z * (depth / 2 + 0.18),
    );
    edge.rotation.z = angle;
    for (let i = 1; i <= 4; i++) {
      const w = length - i * 1.7;
      const seam = solid(
        b.simGroup,
        new THREE.BoxGeometry(w, 0.09 + 0.025 * i, 0.04),
        i % 2 ? 0xdaaf7e : 0x5c463e,
        left + (w * Math.cos(angle)) / 2,
        height - i * 1.04 + (w * Math.sin(angle)) / 2,
        z * (depth / 2 + 0.015),
      );
      seam.rotation.z = angle;
    }
  }
}

function rockfall(b, camera, orbit, { trial = [], random = seededRandom(12345) } = {}) {
  const [height = 100, kick = 18, bounce = 0.5] = trial;
  const { block, assemble } = housing(b);
  const barrier = 3,
    thickness = 0.48,
    width = 10;
  hillside(b, -10, 7, 0, 0.7, width);
  // The two retaining walls keep the runout tally within the test corridor.
  for (const sign of [-1, 1]) {
    b.createStaticBox([22, 12, 0.25], [0, 6, sign * 5.125], undefined, undefined, { invisible: true });
    block([11.1, 0.19, 0.32], [5.55, 0.09, sign * 5.1], STEEL);
    for (let i = 0; i < 16; i++) block([0.26, 0.04, 0.2], [0.36 + i * 0.69, 0.19, sign * 5.1], ICE);
  }
  b.createStaticBox([0.35, 14, width], [-10.17, 7, 0], undefined, undefined, { invisible: true });
  // An end stop keeps energetic rebounds inside the finite test rig.
  b.createStaticBox([0.38, 12, width], [10.7, 6, 0], undefined, STEEL, { invisible: true });
  block([0.38, 0.85, width], [10.7, 0.43, 0], STEEL);
  for (let i = 0; i < 5; i++) block([0.07, 2.7, 0.07], [10.7, 1.35, i * 2.5 - 5], NAVY);
  for (let i = 1; i <= 5; i++) block([0.04, 0.032, width], [10.7, 0.85 + i * 0.37, 0], STEEL);
  if (height) {
    const h = height / M;
    b.createStaticBox([thickness, h, width], [barrier, h / 2, 0], undefined, NAVY);
    block([0.52, 0.06, width], [barrier, h, 0], GOLD);
    for (let i = 0; i <= 10; i++) {
      block([0.55, h, 0.12], [barrier, h / 2, i - 5], STEEL);
      if (i < 10) block([0.54, 0.075, 0.45], [barrier, h + 0.01, i - 4.5], ORANGE);
    }
  }
  // A marked road beyond the measurement plane.
  block([2.6, 0.024, width], [6, 0.013, 0], 0x34485c);
  for (const x of [4.82, 7.18]) block([0.05, 0.03, width], [x, 0.02, 0], ICE);
  for (let i = -6; i <= 6; i++) block([0.06, 0.03, 0.46], [6, 0.02, 0.77 * i], GOLD);
  for (let i = 0; i < 10; i++) {
    block([0.1, 0.028, 0.56], [barrier + 0.32, 0.018, i - 4.5], ORANGE);
  }
  for (let i = 0; i < 21; i++) {
    const x = 8.1 + 0.85 * (i % 3),
      z = Math.floor(i / 3) * 1.36 - 4.1 + 0.28 * (i % 3);
    const h = 0.72 + 0.38 * Math.sin(i * 2);
    block([0.13, 0.4, 0.13], [x, 0.2, z], 0x8d6653);
    solid(b.simGroup, new THREE.ConeGeometry(0.37, h, 7), i % 2 ? 0x25896d : 0x376c58, x, 0.26 + h / 2, z);
  }
  assemble();
  const stones = [],
    crossed = new Set(),
    history = memory();
  const mat = b.physics.createMaterial(0.56, 0.42, bounce);
  mat.setRestitutionCombineMode(b.PhysX.PxCombineModeEnum.eMAX);
  for (let i = 0; i < 72; i++) {
    const r = 0.19 + random() * 0.1;
    const x = -9.36 + Math.floor(i / 9) * 0.72;
    const stone = b.createDynamicActor({
      type: 'sphere',
      dims: [r],
      pos: [x, 1.3 - 0.63 * x + random() * 0.58, ((i % 9) - 4) * 1.02],
      mass: ((4 * Math.PI) / 3) * r ** 3 * 2600,
      material: mat,
      angularDamping: 0.2,
      color: [0xe27339, 0x633f35, 0xb45128, 0xd6a06c, 0x895b4e][i % 5],
      label: 'Rock_' + (i + 1),
    });
    // Faceted rendering, spherical contact proxies with matching radii.
    stone.mesh.geometry.dispose();
    stone.mesh.geometry = new THREE.IcosahedronGeometry(r, 1);
    stone.mesh.material.flatShading = true;
    stone.mesh.material.roughness = 0.96;
    stone.actor.setLinearVelocity(b.scratchVec(kick / SPEED, 0, (random() - 0.5) * 0.65), true);
    stones.push(stone);
  }
  mat.release();
  let peak = 0;
  function sync(time = 0) {
    for (const stone of stones) {
      if (stone.mesh.position.x > barrier + 0.32) crossed.add(stone);
      peak = Math.max(peak, stone.actor.getLinearVelocity().magnitude() * SPEED);
    }
    history.record(time, {
      rock_count: stones.length,
      crossed_count: crossed.size,
      crossed_percent: (crossed.size * 100) / stones.length,
      peak_speed_m_s: peak,
      wall_height_m: height,
    });
  }
  sync();
  camera.position.set(10.8, 15, 23);
  orbit.target.set(0, 2.9, 0);
  orbit.update();
  return {
    id: 'rockfall',
    controls: [
      slider(['挡墙高度', 'Barrier height'], height, 0, 300, 10, ' m'),
      slider(['水平初速', 'Initial speed'], kick, 0, 50, 2, ' m/s'),
      slider(['岩块恢复系数', 'Rock restitution'], bounce, 0.35, 0.85, 0.05, ''),
    ],
    onAfterSync: sync,
    onReplay: history.seek,
    metrics: history.read,
    readout(lang) {
      const s = history.read();
      return (
        (lang === 'zh' ? '越线 ' : 'Across ') +
        s.crossed_count +
        '/' +
        s.rock_count +
        (lang === 'zh' ? ' · 峰值 ' : ' · Peak ') +
        s.peak_speed_m_s.toFixed(1) +
        ' m/s'
      );
    },
  };
}

// Two single-mode oscillator towers under the same wind load. Only the
// generalized roof masses and moving damper are dynamic. The facade follows
// the roof's displacement with a cantilever mode shape for illustration.
function damper(b, camera, orbit, { trial = [] } = {}) {
  const [period = 10, ratio = 95, damping = 12] = trial;
  const { block, assemble } = housing(b);
  const H = 8.4,
    A = 3.15,
    MASS = 100,
    AUX = 5;
  const rig = b.PhysX.PxRigidDynamicLockFlagEnum;
  function carriage(x, y, mass, color, label, dims) {
    const e = b.createDynamicActor({ dims, pos: [x, y, 0], mass, color, label, linearDamping: 0 });
    for (const flag of [
      rig.eLOCK_LINEAR_Y,
      rig.eLOCK_LINEAR_Z,
      rig.eLOCK_ANGULAR_X,
      rig.eLOCK_ANGULAR_Y,
      rig.eLOCK_ANGULAR_Z,
    ])
      e.actor.setRigidDynamicLockFlag(flag, true);
    e.actor.setSleepThreshold(0);
    return e;
  }
  const roofs = [-A, A].map((x, i) =>
    carriage(x, H, MASS, i ? BLUE : ORANGE, i ? 'Tuned_roof' : 'Bare_roof', [2.52, 0.34, 2.06]),
  );
  const weight = carriage(A, H + 0.59, AUX, GOLD, 'Damper', [0.79, 0.64, 1.23]);
  for (const side of [-1, 1]) {
    const x = A * side;
    block([3.2, 0.36, 2.8], [x, 0.18, 0], NAVY);
    block([3, 0.1, 2.65], [x, 0.4, 0], side > 0 ? BLUE : ORANGE);
  }
  for (let i = 0; i < 18; i++) {
    const x = ((i % 9) - 4) * 1.45,
      z = -2.9 - Math.floor(i / 9) * 1.68;
    const h = 0.55 + 2.12 * Math.abs(Math.sin(i * 13.7));
    block([1.18, h, 1.23], [x, h / 2, z], i % 3 ? 0xa2b6ce : 0x8da1be);
    block([0.66, 0.27, 0.76], [x, h, z], 0xb6cae3);
    for (let j = 0.3; j < h - 0.05; j += 0.28) block([1.2, 0.095, 1.25], [x, j, z], 0x6486a8);
  }
  block([13.8, 0.06, 1.15], [0, 0.04, 2.36], STEEL);
  for (let i = -13; i <= 13; i++) block([0.32, 0.02, 0.06], [i * 0.51, 0.08, 2.36], ICE);
  assemble();

  const sections = [],
    levels = 26;
  for (let i = 0; i < 2; i++) {
    const roof = roofs[i].mesh;
    const stripe = i ? CYAN : GOLD;
    for (const z of [-0.81, 0.81]) {
      solid(roof, new THREE.BoxGeometry(2.59, 0.12, 0.1), NAVY, 0, 0.225, z);
    }
    if (!i) {
      solid(roof, new THREE.CylinderGeometry(0.035, 0.067, 0.91, 8), STEEL, -0.75, 0.61, 0);
      solid(roof, new THREE.SphereGeometry(0.083), ORANGE, -0.75, 1.09, 0);
    }
    const floor = (H - 0.17 - 0.44) / levels;
    for (let j = 0; j < levels; j++) {
      const f = (j + 0.5) / levels;
      const width = 2.49 - 0.35 * f;
      const add = (x, z, size, color) =>
        sections.push({ i, f, x, y: 0.44 + f * floor * levels, z, size, color });
      add(0, 0, [width, floor, 1.83], NAVY);
      add(0, 0, [width + 0.045, floor * 0.67, 1.87], j % 5 ? 0x558fc2 : 0x82cced);
      for (const side of [-1, 1]) {
        add(side * (width / 2 - 0.1), 0, [0.095, floor, 1.93], j % 6 ? ICE : stripe);
        add(side * 0.32, 0, [0.065, floor, 1.89], NAVY);
      }
    }
  }
  const skin = instances(b, new THREE.BoxGeometry(), sections.length);
  sections.forEach(({ color }, i) => skin.setColorAt(i, new THREE.Color(color)));
  const m = new THREE.Matrix4();
  function render() {
    sections.forEach(({ i, f, x, y, z, size }, index) => {
      const base = i ? A : -A;
      const shift = ((roofs[i].mesh.position.x - base) * f * f * (3 - f)) / 2;
      skin.setMatrixAt(index, m.makeScale(...size).setPosition(base + x + shift, y, z));
    });
    skin.instanceMatrix.needsUpdate = true;
  }

  const wind = (TAU * 10) / period,
    natural = TAU,
    tuned = (natural * ratio) / 100;
  const history = memory();
  const peaks = [0, 0];
  function step(dt, time) {
    // TGS distributes acceleration over position iterations. Estimate the
    // spring extension partway into the step to avoid feeding artificial
    // energy into the near-resonant mode. PGS integrates semi-implicitly.
    const lead = b.solverType === 'TGS' ? 0.5 * dt * (1 - 1 / b.solverPosIters) : 0;
    const relative = weight.actor.getLinearVelocity().get_x() - roofs[1].actor.getLinearVelocity().get_x();
    const gap = weight.mesh.position.x - roofs[1].mesh.position.x + relative * lead;
    const coupling = AUX * (tuned * tuned * gap + ((2 * tuned * damping) / 100) * relative);
    const push = (e, force) =>
      e.actor.addForce(b.scratchVec(force, 0, 0), b.PhysX.PxForceModeEnum.eFORCE, true);
    push(weight, -coupling);
    roofs.forEach((e, i) => {
      const shift = e.mesh.position.x - (i ? A : -A);
      const speed = e.actor.getLinearVelocity().get_x();
      const windLoad = 0.43 * Math.sin(wind * (time + dt / 2));
      push(
        e,
        MASS * (windLoad - natural ** 2 * (shift + lead * speed) - 0.05 * natural * speed) +
          (i ? coupling : 0),
      );
    });
  }
  function sync(time = 0) {
    render();
    const u = (roofs[0].mesh.position.x + A) * M;
    const v = (roofs[1].mesh.position.x - A) * M;
    peaks[0] = Math.max(peaks[0], Math.abs(u));
    peaks[1] = Math.max(peaks[1], Math.abs(v));
    history.record(time, {
      bare_sway_m: u,
      tuned_sway_m: v,
      damper_stroke_m: (weight.mesh.position.x - roofs[1].mesh.position.x) * M,
      bare_peak_m: peaks[0],
      tuned_peak_m: peaks[1],
      wind_period_s: period,
      tuning_percent: ratio,
    });
  }
  sync();
  camera.position.set(5.1, 8.1, 16.4);
  orbit.target.set(0, 4.25, 0);
  orbit.update();
  return {
    id: 'damper',
    extraPotential() {
      const left = roofs[0].mesh.position.x + A;
      const right = roofs[1].mesh.position.x - A;
      const gap = weight.mesh.position.x - roofs[1].mesh.position.x;
      return 0.5 * (MASS * natural ** 2 * (left ** 2 + right ** 2) + AUX * tuned ** 2 * gap ** 2);
    },
    controls: [
      slider(['风载周期', 'Wind period'], period, 6, 15, 0.5, ' s'),
      slider(['调谐频率比', 'Tuning ratio'], ratio, 50, 150, 5, '%'),
      slider(['阻尼比', 'Damping ratio'], damping, 0, 40, 1, '%'),
    ],
    onBeforeStep: step,
    onAfterSync: sync,
    metrics: history.read,
    onReplay(time) {
      history.seek(time);
      render();
    },
    readout(lang) {
      const s = history.read();
      return (
        (lang === 'zh' ? '峰值 · 橙 ' : 'Peak · Orange ') +
        s.bare_peak_m.toFixed(2) +
        (lang === 'zh' ? ' m · 蓝 ' : ' m · Blue ') +
        s.tuned_peak_m.toFixed(2) +
        ' m'
      );
    },
  };
}

// Ideal linear motor on a frictionless rail. The drive offsets the tangential
// gravity component until the pod clears the lip, then only gravity and the
// selected linear drag remain. The pod has a spherical collision envelope.
function launch(b, camera, orbit, { trial = [] } = {}) {
  const [accel = 9, angle = 24, drag = 0.01] = trial;
  const theta = (angle * Math.PI) / 180,
    c = Math.cos(theta),
    s = Math.sin(theta);
  const length = 7,
    r = 0.32,
    start = -12.8,
    y0 = 0.82;
  const lip = start + length * c,
    top = y0 + length * s;
  const { block, assemble } = housing(b);
  const mat = b.physics.createMaterial(0, 0, 0);
  const P = b.PhysX;
  mat.setFrictionCombineMode(P.PxCombineModeEnum.eMIN);
  mat.setRestitutionCombineMode(P.PxCombineModeEnum.eMIN);
  b.createStaticBox(
    [length + 0.68, 0.33, 1.78],
    [start + (c * (length - 0.68)) / 2 + s * 0.165, y0 + (s * (length - 0.68)) / 2 - c * 0.165, 0],
    [0, 0, theta],
    NAVY,
    { material: mat },
  );
  const rails = new THREE.Group();
  rails.position.set(start, y0, 0);
  rails.rotation.z = theta;
  b.simGroup.add(rails);
  for (const side of [-1, 1]) {
    solid(
      rails,
      new THREE.BoxGeometry(length + 0.54, 0.12, 0.11),
      CYAN,
      (length - 0.54) / 2,
      0.04,
      side * 0.69,
    );
    for (let i = 0; i < 9; i++) {
      const t = 0.8 * i,
        h = y0 + s * t - 0.16;
      block([0.22, h, 0.26], [start + c * t, h / 2, side * 0.52], STEEL);
      block([0.52, 0.25, 0.6], [start + c * t, 0.125, side * 0.52], NAVY);
      solid(rails, new THREE.BoxGeometry(0.42, 0.27, 0.24), i === 8 ? GOLD : BLUE, t, 0.06, side * 0.88);
    }
  }
  // A clear runway and paired horizontal survey scales with 100 m ticks.
  block([31.6, 0.022, 4.6], [2, 0.012, 0], 0x395270);
  for (const sign of [-1, 1]) {
    block([31, 0.024, 0.07], [2, 0.018, sign * 2.11], ICE);
    for (let x = -13; x <= 17; x++) {
      block([0.09, 0.04, x % 5 ? 0.32 : 0.72], [x, 0.02, sign * 1.62], x % 5 ? ICE : GOLD);
    }
  }
  for (let x = -10; x <= 17; x++) block([0.52, 0.04, 0.08], [x, 0.02, 0], ICE);
  // Circular painted landing targets.
  for (const x of [3, 8, 13]) {
    for (const radius of [0.66, 1.06]) {
      const ring = solid(
        b.simGroup,
        new THREE.RingGeometry(radius - 0.11, radius, 48),
        radius < 1 ? ORANGE : ICE,
        x,
        0.045,
        0,
      );
      ring.rotation.x = -Math.PI / 2;
    }
  }
  for (const x of [-11.3, -9.8, -8.3]) {
    solid(b.simGroup, new THREE.CylinderGeometry(0.55, 0.55, 2.32, 24), ICE, x, 1.16, -3.43);
    solid(b.simGroup, new THREE.CylinderGeometry(0.57, 0.57, 0.38, 24), ORANGE, x, 1.8, -3.43);
    solid(b.simGroup, new THREE.SphereGeometry(0.55, 24, 14), STEEL, x, 2.31, -3.43);
  }
  // A survey mast with alternating 100 m bands and a control gallery
  // behind the launch plane give a visual reference for the peak altitude.
  block([0.86, 0.29, 0.86], [1.8, 0.145, -3.5], NAVY);
  for (let i = 0; i < 10; i++) {
    block([0.105, 1, 0.105], [1.8, i + 0.5, -3.5], i % 2 ? ICE : ORANGE);
    block([i % 5 === 4 ? 0.64 : 0.36, 0.064, 0.105], [1.65, i + 1, -3.5], NAVY);
  }
  solid(b.simGroup, new THREE.SphereGeometry(0.115), ORANGE, 1.8, 10.13, -3.5);
  block([1.17, 4.4, 1.12], [-5.6, 2.2, -3.83], STEEL);
  block([0.17, 4.4, 1.16], [-5.92, 2.2, -3.83], BLUE);
  for (const [height, width, y, color] of [
    [0.31, 2.27, 4.47, ICE],
    [0.77, 2.12, 4.99, NAVY],
    [0.16, 2.42, 5.44, ORANGE],
  ])
    block([width, height, width * 0.68], [-5.6, y, -3.83], color);
  for (let i = -2; i <= 2; i++) block([0.32, 0.51, 1.46], [-5.6 + 0.4 * i, 4.98, -3.83], 0x52c2e9);
  solid(b.simGroup, new THREE.CylinderGeometry(0.034, 0.051, 1.08, 8), STEEL, -5.36, 6.04, -3.83);
  assemble();
  const pod = b.createDynamicActor({
    type: 'sphere',
    dims: [r],
    pos: [start - r * s, y0 + r * c, 0],
    mass: 0.14,
    label: 'Pod',
    color: ORANGE,
    material: mat,
    linearDamping: 0,
    angularDamping: 0,
  });
  mat.release();
  pod.actor.setRigidBodyFlag(P.PxRigidBodyFlagEnum.eENABLE_SPECULATIVE_CCD, true);
  for (const key of ['eLOCK_ANGULAR_X', 'eLOCK_ANGULAR_Y', 'eLOCK_ANGULAR_Z']) {
    pod.actor.setRigidDynamicLockFlag(P.PxRigidDynamicLockFlagEnum[key], true);
  }
  const nacelle = new THREE.Group();
  pod.mesh.add(nacelle);
  const cylinder = (x, len, a, bottom, color) => {
    const part = solid(nacelle, new THREE.CylinderGeometry(a, bottom, len, 24), color, x, 0, 0);
    part.rotation.z = -Math.PI / 2;
  };
  cylinder(0, 1.06, 0.317, 0.317, ORANGE);
  cylinder(0.78, 0.5, 0.02, 0.317, ICE);
  cylinder(-0.65, 0.24, 0.31, 0.22, STEEL);
  cylinder(-0.84, 0.19, 0.18, 0.25, NAVY);
  cylinder(0.31, 0.18, 0.323, 0.323, NAVY);
  for (const sign of [-1, 1]) {
    const fin = solid(nacelle, new THREE.BoxGeometry(0.38, 0.08, 0.69), BLUE, -0.54, 0, sign * 0.46);
    fin.rotation.y = sign * 0.45;
  }

  const history = memory();
  let trailEnd = 721;
  let released = false,
    range = null,
    takeoff = null,
    exit = null,
    peak = 0,
    pitch = theta;
  const path = new THREE.BufferGeometry();
  const trail = new THREE.BufferAttribute(new Float32Array(721 * 3), 3);
  path.setAttribute('position', trail);
  const line = new THREE.Line(path, new THREE.LineBasicMaterial({ color: 0xe63f09 }));
  line.frustumCulled = false;
  b.simGroup.add(line);
  const marker = solid(b.simGroup, new THREE.RingGeometry(0.53, 0.72, 40), CYAN, lip, 0.06, 0);
  marker.rotation.x = -Math.PI / 2;
  function draw(t) {
    const record = history.read();
    nacelle.rotation.z = (record.pitch_deg * Math.PI) / 180;
    marker.visible = record.range_m !== null;
    marker.position.x = (record.release_x_m + record.range_m) / M;
    path.setDrawRange(0, Math.min(trailEnd, Math.round(t * 60) + 1));
  }
  function sync(t = 0) {
    const { x, y, z } = pod.mesh.position;
    const velocity = pod.actor.getLinearVelocity();
    const vx = velocity.get_x(),
      vy = velocity.get_y();
    if (!released && (x - lip) * c + (y - top) * s >= 0) {
      released = true;
      exit = x;
      takeoff = Math.hypot(vx, vy) * SPEED;
    }
    if (released && range === null && y <= r + 0.004) {
      range = (x - exit) * M;
      // Deploy a braking chute only after measuring first touchdown.
      pod.actor.setLinearDamping(12);
      trailEnd = Math.min(721, Math.round(t * 60) + 1);
    }
    if (released && range === null) pitch = Math.atan2(vy, vx);
    if (range !== null) pitch = 0;
    peak = Math.max(peak, y * M);
    const frame = Math.round(t * 60);
    if (frame < 721) {
      trail.setXYZ(frame, x, y, z);
      trail.needsUpdate = true;
    }
    history.record(t, {
      release_x_m: exit === null ? null : exit * M,
      exit_speed_m_s: takeoff,
      peak_height_m: peak,
      range_m: range,
      pitch_deg: (pitch * 180) / Math.PI,
      rail_acceleration_m_s2: accel,
      drag_per_s: drag,
    });
    draw(t);
  }
  sync();
  camera.position.set(16.9, 17.2, 26.4);
  orbit.target.set(3.5, 2.8, 0);
  orbit.update();
  return {
    id: 'launch',
    controls: [
      slider(['导轨净加速度', 'Net rail acceleration'], accel, 3, 12, 0.5, ' m/s²'),
      slider(['发射仰角', 'Rail angle'], angle, 5, 40, 1, '°'),
      slider(['线性阻力率', 'Linear drag rate'], drag, 0, 0.06, 0.005, ' s⁻¹'),
    ],
    onBeforeStep() {
      if (!released) {
        const push = accel - b.gravityY * s;
        pod.actor.addForce(b.scratchVec(push * c, push * s, 0), P.PxForceModeEnum.eACCELERATION, true);
      } else if (range === null) {
        const v = pod.actor.getLinearVelocity(),
          k = -drag * 10;
        pod.actor.addForce(
          b.scratchVec(k * v.get_x(), k * v.get_y(), k * v.get_z()),
          P.PxForceModeEnum.eACCELERATION,
          true,
        );
      }
    },
    onAfterSync: sync,
    onReplay(t) {
      history.seek(t);
      draw(t);
    },
    metrics: history.read,
    readout(lang) {
      const s = history.read();
      return (
        (lang === 'zh' ? '最高 ' : 'Peak ') +
        s.peak_height_m.toFixed(0) +
        ' m · ' +
        (lang === 'zh' ? '射程 ' : 'Range ') +
        (s.range_m === null ? '—' : s.range_m.toFixed(0) + ' m')
      );
    },
  };
}

export const engineering = { rockfall, damper, launch };
