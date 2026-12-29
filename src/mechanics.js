import * as THREE from 'three';
import { flightDuration, slideLength } from './references.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const lagoon = 0x42dbc0, amber = 0xffb350, silver = 0xdce8f4;
const steel = 0x75869e, graphite = 0x34445c, rubber = 0x162335;

// The colliders are the decks, blocks and buffers. Trim, gauges and markings are visual only.
function part(parent, geometry, position, color) {
  const material = new THREE.MeshStandardMaterial({
    color, roughness: 0.34, metalness: color === steel ? 0.72 : 0.23,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...position);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function box(parent, size, position, color, bevel = 0) {
  const shape = bevel ? new RoundedBoxGeometry(...size, 2, bevel) : new THREE.BoxGeometry(...size);
  return part(parent, shape, position, color);
}

function ruler(parent, start, length, y, z) {
  const count = Math.floor(length * 5) + 1;
  const marks = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial({ color: silver }), count);
  const matrix = new THREE.Matrix4();
  for (let i = 0; i < count; i++) {
    const major = i % 5 === 0;
    const depth = major ? 0.24 : 0.11;
    marks.setMatrixAt(i, matrix.makeScale(major ? 0.036 : 0.018, 0.012, depth)
      .setPosition(start + i / 5, y, z - depth / 2));
  }
  parent.add(marks);
}

function skid(bridge, dims, pos, rotZ, mass, color, material, label) {
  const body = bridge.createDynamicActor({
    dims, pos, rotEuler: [0, 0, rotZ], material, color, label, mass, linearDamping: 0,
  });
  const [w, h, d] = dims;
  const mesh = body.mesh;
  mesh.geometry.dispose();
  mesh.geometry = new RoundedBoxGeometry(w, h, d, 3, 0.09);
  box(mesh, [w * 0.86, 0.08, d + 0.015], [0, -h * 0.29, 0], graphite, 0.03);
  for (const side of [-1, 1]) {
    box(mesh, [0.12, 0.045, d * 0.73], [side * w * 0.31, h * 0.5, 0], silver, 0.02);
  }
  return body;
}

// Draw a dashed analytic path and a continuous trace, each in a single draw call.
function path(parent, color, width, capacity) {
  const shape = new THREE.CylinderGeometry(width, width, 1, 6, 1, true);
  const mesh = new THREE.InstancedMesh(shape, new THREE.MeshBasicMaterial({ color }), capacity);
  mesh.frustumCulled = false;
  mesh.count = 0;
  parent.add(mesh);
  const axis = new THREE.Vector3(0, 1, 0), segment = new THREE.Object3D();
  const delta = new THREE.Vector3();
  const append = (from, to) => {
    if (mesh.count === capacity) return;
    delta.subVectors(to, from);
    segment.scale.y = delta.length();
    if (!segment.scale.y) return;
    segment.position.lerpVectors(from, to, 0.5);
    segment.quaternion.setFromUnitVectors(axis, delta.normalize());
    segment.updateMatrix();
    mesh.setMatrixAt(mesh.count++, segment.matrix);
    mesh.instanceMatrix.needsUpdate = true;
  };
  let recorded = 0;
  append.seek = (time) => {
    recorded = Math.max(recorded, mesh.count);
    mesh.count = Math.min(recorded,Math.round(time*60));
  };
  return append;
}

function projectile(bridge, camera, controls, { speed, angle, height }) {
  const root = bridge.simGroup, radius = 0.29;
  const theta = THREE.MathUtils.degToRad(angle);
  const vx = speed * Math.cos(theta), vy = speed * Math.sin(theta);
  const g = -bridge.gravityY;
  // Height denotes the clearance under the sphere; compare until its first floor crossing.
  const flight = flightDuration(vy, height, bridge.gravityY);
  const range = vx * flight;
  const length = THREE.MathUtils.clamp(Math.ceil(range + 1), 7, 30);
  const x0 = -length / 2, y0 = height + radius;
  const prediction = path(root, lagoon, 0.043, 48);
  const trace = path(root, amber, 0.032, 1200);
  const at = t => new THREE.Vector3(x0 + vx * t, y0 + vy * t - g * t * t / 2, 0);
  const span = Math.min(flight, length / vx);
  for (let i = 0; i < 48; i++) prediction(at(i * span / 48), at((i + 0.55) * span / 48));
  ruler(root, x0, length, 0.017, 1.4);
  box(root, [length, 0.024, 0.035], [0, 0.016, 1.47], steel);
  if (range <= length) {
    for (const r of [0.32, 0.65, 0.98]) {
      const ring = part(root, new THREE.RingGeometry(r - 0.095, r, 56), [x0 + range, 0.018, 0], lagoon);
      ring.rotation.x = -Math.PI / 2;
      ring.castShadow = false;
    }
    bridge.createStaticBox([0.36, 1.15, 3], [length / 2 + 0.3, 0.575, 0], [0, 0, 0], graphite);
    box(root, [0.41, 0.09, 3.03], [length / 2 + 0.3, 1.06, 0], lagoon);
  }

  const barrel = new THREE.Group();
  root.add(barrel);
  barrel.position.set(x0, y0, 0);
  barrel.rotation.z = theta;
  for (const [r, len, offset, color] of [
    [0.41, 1, -0.88, graphite], [0.425, 0.14, -0.44, amber], [0.44, 0.1, -1.35, steel], [0.34, 0.04, -0.379, rubber],
  ]) {
    part(barrel, new THREE.CylinderGeometry(r, r, len, 36), [offset, 0, 0], color).rotation.z = Math.PI / 2;
  }
  const pivotX = x0 - 0.93 * Math.cos(theta), pivotY = y0 - 0.93 * Math.sin(theta);
  bridge.createStaticBox([1.55, 0.24, 1.75], [pivotX, 0.12, 0], [0, 0, 0], graphite);
  for (const z of [-0.54, 0.54]) {
    box(root, [0.53, pivotY, 0.18], [pivotX, pivotY / 2, z], steel, 0.07);
    part(root, new THREE.CylinderGeometry(0.33, 0.33, 0.24, 32), [pivotX, pivotY, z], silver).rotation.x = Math.PI / 2;
    part(root, new THREE.CylinderGeometry(0.19, 0.19, 0.28, 6), [pivotX, pivotY, z], graphite).rotation.x = Math.PI / 2;
  }
  const ball = bridge.createDynamicActor({
    type: 'sphere', dims: [radius], pos: [x0, y0, 0], mass: 1, color: amber, linearDamping: 0, label: 'Projectile',
  });
  ball.actor.setLinearVelocity(bridge.scratchVec(vx, vy, 0), true);
  const previous = ball.mesh.position.clone(), next = new THREE.Vector3();
  let previousTime = 0, previousVy = vy, landed = false;
  // In near-zero gravity the path may leave the 30 m range without landing.
  const peak = Math.min(20, at(g > 0 ? Math.min(vy / g, span) : span).y);
  const distance = Math.max(length + 4.0, peak * 1.8);
  camera.position.set(0.16 * distance, peak * 0.43 + 0.36 * distance, distance);
  controls.target.set(-0.6, peak * 0.43, 0);
  controls.update();
  return {
    id: 'projectile',
    onReplay: trace.seek,
    sweepValue: () => landed ? previous.x - x0 : null,
    signal: {
      key: 'projectile_center_y_m', label: ['球心高度', 'Center height'], unit: 'm',
      value: () => ball.mesh.position.y,
    },
    onAfterSync(t) {
      if (landed || t <= previousTime) { trace.seek(t); return; }
      const current = ball.mesh.position;
      const velocityY = ball.actor.getLinearVelocity().get_y();
      next.copy(current);
      // PhysX may resolve contact inside the contact offset before either sample crosses y = r.
      const crossing = current.y <= radius + 0.001 && previous.y > current.y;
      const rebound = previous.y <= radius + 0.045 && previousVy < 0 && velocityY > previousVy + 0.05;
      if (crossing || rebound) {
        const fall = crossing ? previous.y - current.y : -previousVy * (t - previousTime);
        const fraction = THREE.MathUtils.clamp((previous.y - radius) / fall, 0, 1);
        next.lerpVectors(previous, current, fraction);
        next.y = radius;
        t = THREE.MathUtils.lerp(previousTime, t, fraction);
        landed = true;
      }
      trace(previous, next);
      previous.copy(next);
      previousTime = t;
      previousVy = velocityY;
    },
    readout: () => [
      { label: ['理论射程', 'Ideal range'], value: Number.isFinite(range) ? range.toFixed(2) + ' m' : '—' },
      { label: landed ? ['实测射程', 'Measured range'] : ['水平位移', 'Horizontal travel'], value: (previous.x - x0).toFixed(2) + ' m' },
      { label: ['飞行时间', 'Flight time'], value: previousTime.toFixed(2) + ' s' },
    ],
  };
}

function incline(bridge, camera, controls, { angle, frictionA, frictionB }) {
  const theta = THREE.MathUtils.degToRad(angle), c = Math.cos(theta), s = Math.sin(theta);
  const h = 0.57 + 5.5 * s;
  const world = (x, y, z) => [x * c + y * s, h - x * s + y * c, z];
  const deck = new THREE.Group();
  deck.position.y = h;
  deck.rotation.z = -theta;
  bridge.simGroup.add(deck);
  const rotation = [0, 0, -theta];
  const start = -4.5, finish = start + slideLength;
  for (const x of [-4.8, 0, 4.8]) {
    const [px, py] = world(x, -0.32, 0);
    box(bridge.simGroup, [0.57, 0.14, 4.65], [px, 0.07, 0], rubber, 0.06);
    for (const z of [-1.77, 1.77]) {
      box(bridge.simGroup, [0.27, py, 0.27], [px, py / 2, z], steel, 0.05);
      box(bridge.simGroup, [0.39, py * 0.43, 0.39], [px, py * 0.215, z], graphite, 0.04);
    }
  }
  for (const z of [-2.05, 0, 2.05]) {
    bridge.createStaticBox([11, 0.48, 0.1], world(0, -0.09, z), rotation, steel);
  }
  const lanes = [frictionA, frictionB].map((mu, i) => {
    const z = i ? -1.025 : 1.025, color = i ? amber : lagoon;
    const material = bridge.physics.createMaterial(mu, mu, 0);
    bridge.createStaticBox([11, 0.34, 1.95], world(0, -0.17, z), rotation, graphite, { material });
    bridge.createStaticBox([0.32, 0.72, 1.95], world(5.34, 0.36, z), rotation, rubber, { material });
    box(deck, [0.21, 0.045, 1.84], [5.34, 0.72, z], color, 0.02);
    box(deck, [0.09, 0.014, 1.95], [finish, 0.01, z], color);
    ruler(deck, start, finish - start, 0.012, z - 0.63);
    const progress = box(deck, [1, 0.024, 0.085], [start, 0.02, z + 0.64], color);
    progress.scale.x = 0.001;
    const body = skid(bridge, [1.32, 0.66, 1.11], world(start, 0.331, z), -theta, 2, color, material, i ? 'Sled_B' : 'Sled_A');
    return { body, material, progress, z, distance: 0, time: null };
  });
  let lastTime = 0;
  camera.position.set(6.3, h + 5.0, 11.6 + Math.max(0, h - 3));
  controls.target.set(0, h * 0.83, 0);
  controls.update();
  return {
    id: 'incline',
    sweepValue: () => lanes[0].time,
    signal: {
      key: 'lead_A_minus_B_m', label: ['A 领先距离', 'A − B travel'], unit: 'm',
      value: () => lanes[0].distance - lanes[1].distance,
    },
    dispose: () => lanes.forEach(l => l.material.release()),
    onAfterSync(t) {
      for (const lane of lanes) {
        if (lane.time !== null) continue;
        const p = lane.body.mesh.position;
        const x = c * p.x - s * (p.y - h);
        const dy = s * p.x + c * (p.y - h);
        if (Math.abs(p.z - lane.z) > 0.95 || Math.abs(dy - 0.33) > 0.25) continue;
        const d = x - start;
        if (d >= finish - start && d > lane.distance) {
          lane.time = THREE.MathUtils.lerp(lastTime, t, (finish - start - lane.distance) / (d - lane.distance));
        }
        lane.distance = THREE.MathUtils.clamp(d, 0, finish - start);
        lane.progress.scale.x = Math.max(lane.distance, 0.001);
        lane.progress.position.x = start + lane.distance / 2;
      }
      lastTime = t;
    },
    readout: () => [
      ...lanes.map((lane, i) => ({
        label: i ? ['橙色 B', 'Amber B'] : ['青色 A', 'Teal A'],
        value: lane.time === null ? lane.distance.toFixed(2) + ' m' : lane.time.toFixed(2) + ' s',
      })),
      { label: ['临界 μ', 'Ideal μ limit'], value: Math.tan(theta).toFixed(3) },
    ],
  };
}

function collision(bridge, camera, controls, { massA, massB, speed, restitution }) {
  const root = bridge.simGroup, P = bridge.PhysX;
  const material = bridge.physics.createMaterial(0, 0, restitution);
  const bumper = bridge.physics.createMaterial(0, 0, 0);
  bumper.setRestitutionCombineMode(P.PxCombineModeEnum.eMIN);
  bridge.createStaticBox([14, 0.4, 2.3], [0, 0.58, 0], [0, 0, 0], graphite);
  ruler(root, -6, 12, 0.793, 1.09);
  for (const side of [-1, 1]) {
    box(root, [14, 0.12, 0.14], [0, 0.82, side * 0.53], silver, 0.035);
    box(root, [13.8, 0.065, 0.035], [0, 0.56, side * 1.15], steel);
    bridge.createStaticBox([0.48, 1.2, 2.3], [side * 6.76, 1.38, 0], [0, 0, 0], rubber, { material: bumper });
    box(root, [0.5, 0.075, 2.33], [side * 6.76, 1.86, 0], steel);
    for (const z of [-0.74, 0.74]) {
      box(root, [1, 0.41, 0.53], [side * 4.75, 0.2, z], steel, 0.055);
      box(root, [1.2, 0.1, 0.69], [side * 4.75, 0.05, z], rubber, 0.045);
    }
  }
  const lock = P.PxRigidDynamicLockFlagEnum;
  const carts = [massA, massB].map((mass, i) => {
    const color = i ? amber : lagoon;
    const body = skid(bridge, [1.6, 1, 1.44], [i ? 0.65 : -4.65, 1.4, 0], 0, mass, color, material, i ? 'Cart_B' : 'Cart_A');
    body.actor.setActorFlag(P.PxActorFlagEnum.eDISABLE_GRAVITY, true);
    for (const flag of [lock.eLOCK_LINEAR_Y, lock.eLOCK_LINEAR_Z, lock.eLOCK_ANGULAR_X, lock.eLOCK_ANGULAR_Y, lock.eLOCK_ANGULAR_Z]) {
      body.actor.setRigidDynamicLockFlag(flag, true);
    }
    for (let j = 0; j < mass; j++) {
      box(body.mesh, [0.58, 0.09, 0.96], [0, 0.55 + j * 0.11, 0], steel, 0.025);
    }
    const arrow = new THREE.Group();
    root.add(arrow);
    box(arrow, [1, 0.075, 0.075], [0.5, 0, 0], color);
    part(arrow, new THREE.ConeGeometry(0.13, 0.29, 16), [1.1, 0, 0], color).rotation.z = -Math.PI / 2;
    return { ...body, arrow };
  });
  carts[0].actor.setLinearVelocity(bridge.scratchVec(speed, 0, 0), true);
  let measured = null;
  const velocities = () => carts.map(c => c.actor.getLinearVelocity().get_x());
  camera.position.set(4.15, 6.3, 13.7);
  controls.target.set(0, 1.23, 0);
  controls.update();
  return {
    id: 'collision',
    onReplay() { for (const {arrow} of carts) arrow.visible=false; },
    sweepValue: () => measured?.[1] ?? null,
    signal: {
      key: 'cart_A_vx_m_s', label: ['A 车速度', 'Cart A velocity'], unit: 'm/s',
      value: () => carts[0].actor.getLinearVelocity().get_x(),
    },
    dispose() {
      material.release();
      bumper.release();
    },
    onAfterSync() {
      const v = velocities();
      carts.forEach(({ mesh, arrow }, i) => {
        arrow.visible = Math.abs(v[i]) > 0.04;
        arrow.position.set(mesh.position.x, 3, 0);
        arrow.rotation.y = v[i] < 0 ? Math.PI : 0;
        arrow.scale.x = Math.max(0.29, Math.abs(v[i]) * 0.32);
      });
      // Latch the first separation, before the rail stops exchange momentum with the carts.
      const dx = carts[1].mesh.position.x - carts[0].mesh.position.x;
      if (!measured && dx < 1.9 && v[1] >= v[0] - 0.001) measured = v;
    },
    readout() {
      const [a, b] = measured || velocities();
      return [
        { label: measured ? ['碰后 A', 'After · A'] : ['青色 A', 'Teal A'], value: a.toFixed(2) + ' m/s' },
        { label: measured ? ['碰后 B', 'After · B'] : ['橙色 B', 'Amber B'], value: b.toFixed(2) + ' m/s' },
        { label: ['总动量', 'Momentum'], value: (massA * a + massB * b).toFixed(2) + ' kg·m/s' },
      ];
    },
  };
}

export const mechanics = {
  projectile: {
    title: ['斜抛运动', 'Projectile range'],
    sub: ['理论与实测轨迹', 'Predicted vs measured'],
    guide: [
      '青色虚线按发射时的重力预测，橙线记录球心轨迹，射程取球底首次到达地面高度的估计值。改变重力后可重置实验。',
      'Teal dashes use gravity at launch. The amber trace estimates when the ball’s base reaches floor level. Reset after changing gravity.',
    ],
    params: [
      { key: 'speed', label: ['初速度', 'Launch speed'], min: 5, max: 15, step: 0.5, value: 11, unit: 'm/s' },
      { key: 'angle', label: ['仰角', 'Elevation'], min: 15, max: 75, step: 1, value: 45, unit: '°' },
      { key: 'height', label: ['球底高度', 'Clearance'], min: 1.4, max: 3.5, step: 0.1, value: 1.8, unit: 'm' },
    ],
    build: projectile,
  },
  incline: {
    title: ['双轨斜面', 'Incline race'],
    sub: ['摩擦与临界角', 'Friction and slip'],
    guide: [
      '两个滑块各走 8 m，到线后读数切换为用时。理想起滑条件为 μ < tan θ，试着让一个滑块保持静止。',
      'Each lane switches from distance to time at 8 m. Ideal sliding starts at μ < tan θ. Try keeping one block at rest.',
    ],
    params: [
      { key: 'angle', label: ['坡度', 'Slope'], min: 8, max: 45, step: 1, value: 28, unit: '°' },
      { key: 'frictionA', label: ['青色 A · μ', 'Teal A · μ'], min: 0, max: 1, step: 0.01, value: 0.09, unit: '' },
      { key: 'frictionB', label: ['橙色 B · μ', 'Amber B · μ'], min: 0, max: 1, step: 0.01, value: 0.36, unit: '' },
    ],
    build: incline,
  },
  collision: {
    title: ['一维碰撞', 'Air track'],
    sub: ['动量与恢复系数', 'Linear momentum'],
    guide: [
      '两车沿无摩擦轨道运动，箭头表示实时速度。读数锁定首次碰撞后的速度和总动量，试试等质量完全弹性碰撞。',
      'Arrows show live velocity on a frictionless track. Readings freeze after the first collision. Try equal masses with e = 1.',
    ],
    params: [
      { key: 'massA', label: ['青色 A 质量', 'Teal A mass'], min: 1, max: 6, step: 1, value: 2, unit: 'kg' },
      { key: 'massB', label: ['橙色 B 质量', 'Amber B mass'], min: 1, max: 6, step: 1, value: 3, unit: 'kg' },
      { key: 'speed', label: ['A 初速度', 'A speed'], min: 2.5, max: 7, step: 0.5, value: 4, unit: 'm/s' },
      { key: 'restitution', label: ['恢复系数 e', 'Restitution e'], min: 0, max: 1, step: 0.05, value: 0.9, unit: '' },
    ],
    build: collision,
  },
};
