import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const BLUE = 0x125df4,
  WHITE = 0xf5faff,
  AMBER = 0xff7015,
  NAVY = 0x233854;
const RUBBER = 0x131d2c,
  GLASS = 0x17466a,
  ALLOY = 0x93acc3;
const UP = new THREE.Vector3(0, 1, 0);
const { clamp } = THREE.MathUtils;
const RADIUS = 0.51,
  REST = 0.7,
  MASS = 900;
const START = [-15, 1.07, 18];
const gates = [
  [-15, 10, 0],
  [-15, -14, 0],
  [0, -22, -Math.PI / 2],
  [18, -13, Math.PI],
  [18, 11, Math.PI],
  [7, 22, Math.PI / 2],
  [-6, 22, Math.PI / 2],
];

function mesh(parent, geometry, pos, color, metalness = 0.14) {
  const material = new THREE.MeshStandardMaterial({ color, metalness, roughness: 0.39 });
  const obj = new THREE.Mesh(geometry, material);
  obj.position.set(...pos);
  obj.castShadow = obj.receiveShadow = true;
  parent.add(obj);
  return obj;
}

function box(parent, size, pos, color, radius = 0) {
  const geo = radius ? new RoundedBoxGeometry(...size, 2, radius) : new THREE.BoxGeometry(...size);
  return mesh(parent, geo, pos, color);
}

function cylinder(parent, radius, length, pos, color, metalness) {
  const object = mesh(parent, new THREE.CylinderGeometry(radius, radius, length, 24), pos, color, metalness);
  object.rotation.z = Math.PI / 2;
  return object;
}

// One draw per set of repeating track markings, obstacles or tread blocks.
function copies(parent, geometry, transforms, color) {
  const material = new THREE.MeshStandardMaterial({ color, roughness: 0.7 });
  const all = new THREE.InstancedMesh(geometry, material, transforms.length);
  const obj = new THREE.Object3D();
  transforms.forEach(([pos, rot = [0, 0, 0], scale = [1, 1, 1]], index) => {
    obj.position.set(...pos);
    obj.rotation.set(...rot);
    obj.scale.set(...scale);
    obj.updateMatrix();
    all.setMatrixAt(index, obj.matrix);
  });
  all.castShadow = all.receiveShadow = true;
  parent.add(all);
  return all;
}

function makeWheel(parent, side, z) {
  const pivot = new THREE.Group(),
    rim = new THREE.Group();
  parent.add(pivot);
  pivot.position.set(1.085 * side, -0.55, z);
  pivot.add(rim);
  cylinder(rim, 0.476, 0.415, [0, 0, 0], RUBBER);
  cylinder(rim, 0.35, 0.436, [0, 0, 0], ALLOY, 0.62);
  cylinder(rim, 0.305, 0.447, [0, 0, 0], NAVY);
  cylinder(rim, 0.17, 0.51, [0, 0, 0], AMBER, 0.43);
  cylinder(rim, 0.085, 0.525, [0, 0, 0], RUBBER);
  const lugs = [],
    spokes = [];
  for (let i = 0; i < 22; i++) {
    const a = (Math.PI * i) / 11;
    for (const s of [-1, 1]) {
      lugs.push([
        [s * 0.112, 0.482 * Math.cos(a), 0.482 * Math.sin(a)],
        [a, s * 0.28, 0],
      ]);
    }
    if (i < 8) {
      const b = (i * Math.PI) / 4;
      spokes.push([
        [side * 0.222, 0.224 * Math.cos(b), 0.224 * Math.sin(b)],
        [b, 0, 0],
      ]);
    }
  }
  copies(rim, new THREE.BoxGeometry(0.22, 0.056, 0.091), lugs, 0x2a3444);
  copies(rim, new THREE.BoxGeometry(0.044, 0.162, 0.052), spokes, WHITE);
  const strut = mesh(parent, new THREE.CylinderGeometry(0.066, 0.066, 1, 10), [0, 0, 0], AMBER);
  return { pivot, rim, strut, side, z, spin: 0, steer: 0, extension: 0.55 };
}

function bodywork(entry) {
  const body = entry.mesh;
  body.geometry.dispose();
  body.geometry = new RoundedBoxGeometry(1.82, 0.56, 3.58, 2, 0.095);
  box(body, [1.75, 0.14, 3.65], [0, -0.2, 0], NAVY, 0.04);
  box(body, [1.7, 0.2, 3.47], [0, 0.28, 0], BLUE, 0.06);
  box(body, [1.52, 0.94, 1.84], [0, 0.77, -0.44], WHITE, 0.13);
  const windscreen = box(body, [1.38, 0.57, 0.12], [0, 0.86, -1.345], GLASS, 0.05);
  windscreen.rotation.x = 0.19;
  box(body, [1.59, 0.1, 1.97], [0, 1.255, -0.44], BLUE, 0.042);
  box(body, [1.56, 0.1, 0.14], [0, 1.32, -1.19], NAVY, 0.025);
  for (let i = -3; i <= 3; i++) {
    box(body, [0.14, 0.079, 0.045], [i * 0.2, 1.32, -1.266], WHITE).material.emissive.set(0xd5eeff);
  }
  box(body, [1.36, 0.72, 0.94], [0, 0.66, 1.01], NAVY, 0.12);
  box(body, [1.44, 0.13, 0.99], [0, 1.0, 1.01], AMBER, 0.024);
  box(body, [1.35, 0.29, 0.13], [0, 0.58, 0.53], ALLOY, 0.021);
  for (const side of [-1, 1]) {
    box(body, [0.06, 0.54, 1.4], [side * 0.753, 0.85, -0.44], GLASS, 0.04);
    box(body, [0.09, 0.57, 0.08], [side * 0.758, 0.85, -0.16], WHITE);
    box(body, [0.07, 0.082, 1.77], [side * 0.764, 0.49, -0.44], AMBER, 0.022);
    box(body, [0.12, 0.13, 3.25], [side * 0.91, 0.225, 0], NAVY, 0.027);
    box(body, [0.13, 0.7, 0.105], [side * 0.47, 0.68, 1.478], ALLOY, 0.011);
    box(body, [0.31, 0.14, 0.09], [side * 0.622, 0.07, -1.785], WHITE).material.emissive.set(0xf6fdff);
    box(body, [0.39, 0.14, 0.077], [side * 0.58, 0.07, 1.794], 0xe22e10).material.emissive.set(0xe02900);
    for (const z of [-1.18, 0, 1.18]) {
      box(body, [0.47, 0.085, 0.92], [side * 1.07, 0.226, z], WHITE, 0.034);
    }
  }
  box(body, [1.71, 0.14, 0.16], [0, -0.2, -1.853], ALLOY, 0.043);
  box(body, [1.72, 0.14, 0.16], [0, -0.2, 1.853], ALLOY, 0.043);
  const mast = mesh(body, new THREE.CylinderGeometry(0.045, 0.065, 0.42, 12), [0, 1.48, 0.09], ALLOY);
  box(body, [0.61, 0.245, 0.29], [0, mast.position.y + 0.19, 0.09], WHITE, 0.036);
  for (const x of [-0.165, 0.165]) {
    const sensor = cylinder(body, 0.086, 0.12, [x, 1.676, -0.071], NAVY);
    sensor.rotation.set(Math.PI / 2, 0, 0);
  }
  return [-1.24, 0, 1.24].flatMap((z) => [-1, 1].map((side) => makeWheel(body, side, z)));
}

function roadStrip(parent, samples, left, right, height, color) {
  const data = [],
    triangles = [];
  for (let i = 0; i < samples.length; i++) {
    const { p, side } = samples[i];
    for (const offset of [left, right]) {
      data.push(p.x + side.x * offset, height, p.z + side.z * offset);
    }
    const a = 2 * i,
      b = (a + 2) % (samples.length * 2);
    triangles.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(data, 3));
  geometry.setIndex(triangles);
  geometry.computeVertexNormals();
  const strip = mesh(parent, geometry, [0, 0, 0], color, 0);
  strip.castShadow = false;
}

function checkpoint(bridge, [x, z, yaw], index) {
  const posts = [];
  const start = bridge.simGroup.children.length;
  for (const side of [-1, 1]) {
    const u = x + side * Math.cos(yaw) * 4.3;
    const v = z - side * Math.sin(yaw) * 4.3;
    bridge.createStaticBox([0.45, 4.42, 0.45], [u, 2.21, v], undefined, NAVY);
    box(bridge.simGroup, [0.7, 0.5, 0.7], [u, 0.25, v], ALLOY);
    posts.push(box(bridge.simGroup, [0.48, 1, 0.48], [u, 1.5, v], BLUE));
  }
  bridge.createStaticBox([9, 0.56, 0.44], [x, 4.54, z], [0, yaw, 0], NAVY);
  const lamp = box(bridge.simGroup, [8.68, 0.16, 0.49], [x, 4.38, z], BLUE);
  lamp.rotation.y = yaw;
  posts.push(lamp);

  const sign = new THREE.Group();
  sign.position.set(x, 4.66, z);
  sign.rotation.y = yaw;
  bridge.simGroup.add(sign);
  posts.push(box(sign, [1.36, 1.42, 0.58], [0, 0, 0], BLUE, 0.08));
  // Segmented gate numbers remain legible without textures or fonts.
  const segments = ['bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'acdefg', 'abc'][index];
  for (const key of segments) {
    const [x, y] = {
      a: [0, 0.48],
      b: [0.25, 0.24],
      c: [0.25, -0.24],
      d: [0, -0.48],
      e: [-0.25, -0.24],
      f: [-0.25, 0.24],
      g: [0, 0],
    }[key];
    box(sign, x ? [0.1, 0.42, 0.61] : [0.49, 0.1, 0.61], [x, y, 0], WHITE);
  }
  return { x, z, yaw, posts, parts: bridge.simGroup.children.slice(start) };
}

function course(bridge) {
  const points = [
    [-15, 14],
    [-15, 4],
    [-15, -12],
    [-13, -18],
    [-8, -21],
    [0, -22],
    [11, -22],
    [16, -19],
    [18, -12],
    [18, 0],
    [18, 12],
    [15, 19],
    [10, 22],
    [0, 22],
    [-7, 22],
    [-12.4, 20.7],
    [-14.8, 17.6],
  ];
  const path = new THREE.CatmullRomCurve3(
    points.map(([x, z]) => new THREE.Vector3(x, 0, z)),
    true,
  );
  const samples = Array.from({ length: 240 }, (_, i) => {
    const p = path.getPointAt(i / 240);
    const dir = path.getTangentAt(i / 240);
    return { p, dir, side: new THREE.Vector3().crossVectors(dir, UP) };
  });
  const group = bridge.simGroup;
  roadStrip(group, samples, -4.7, 4.7, 0.013, 0x536782);
  const kerbs = [];
  for (const s of [-1, 1]) {
    roadStrip(group, samples, s * 4 - 0.05, s * 4 + 0.05, 0.018, WHITE);
    for (let i = 0; i < samples.length; i += 4) {
      const { p, dir, side } = samples[i];
      kerbs.push([
        [p.x + side.x * 4.41 * s, 0.026, p.z + side.z * 4.41 * s],
        [0, Math.atan2(dir.x, dir.z), 0],
      ]);
    }
  }
  copies(group, new THREE.BoxGeometry(0.54, 0.023, 1.2), kerbs, WHITE);
  const checks = gates.map((g, i) => checkpoint(bridge, g, i));

  // Flat-topped climb with continuous entry/exit planes. Contact is resolved
  // by the actual rotated boxes, not by a procedural height function.
  const angle = Math.atan2(1.95, 6);
  bridge.createStaticBox([7.3, 0.36, 5.2], [-15, 1.77, -3], undefined, 0x546985);
  for (const s of [-1, 1]) {
    const z = -3 + s * 5.6;
    const pitch = s * angle;
    const pos = [-15, 0.975 - 0.18 * Math.cos(pitch), z - 0.18 * Math.sin(pitch)];
    bridge.createStaticBox([7.3, 0.36, Math.hypot(6, 1.95)], pos, [pitch, 0, 0], 0x7087a6);
    for (const side of [-1, 1]) {
      const stripe = box(group, [0.23, 0.022, 6.3], [-15 + side * 3.39, 0.98, z], AMBER);
      stripe.rotation.x = pitch;
      box(group, [0.23, 0.022, 5.23], [-15 + side * 3.39, 1.96, -3], AMBER);
    }
    box(group, [6.4, 1.6, 0.38], [-15, 0.8, -3 + s * 2.25], NAVY);
    box(group, [0.7, 1.6, 5], [-15 + s * 2.75, 0.8, -3], NAVY);
  }

  // Staggered sleepers articulate the left and right banks separately.
  for (let i = 0; i < 13; i++) {
    const x = 18 + (i % 2 ? 1.83 : -1.83);
    const z = -8.5 + i * 1.34;
    const high = 0.08 + (i % 4) * 0.035;
    bridge.createStaticBox([3.52, high, 0.8], [x, high * 0.5, z], undefined, i % 3 ? ALLOY : AMBER);
  }

  const fences = [],
    caps = [];
  for (const side of [-1, 1])
    for (let i = -8; i <= 8; i++) {
      for (const alongX of [true, false]) {
        const p = alongX ? [i * 4, 0.52, side * 34] : [side * 34, 0.52, i * 4];
        const yaw = alongX ? 0 : Math.PI / 2;
        bridge.createStaticBox([4, 1.04, 0.42], p, [0, yaw, 0], NAVY, { invisible: true });
        (i % 2 ? fences : caps).push([p, [0, yaw, 0]]);
      }
    }
  copies(group, new THREE.BoxGeometry(3.98, 1.04, 0.42), fences, BLUE);
  copies(group, new THREE.BoxGeometry(3.98, 1.04, 0.42), caps, WHITE);

  const rocks = [];
  for (let i = 0; i < 85; i++) {
    const x = ((i * 7.31) % 18) - 7;
    const z = ((i * 13.44) % 26) - 13;
    const r = 0.39 + ((i * 1.7) % 1.2);
    const h = r * (0.47 + Math.abs(Math.sin(i * 4)));
    rocks.push([
      [x, 0, z],
      [0, i * 0.47, 0],
      [r, h, r],
    ]);
    bridge.createStaticBox([r * 1.13, h, r * 1.12], [x, 0, z], [0, i * 0.47, 0], NAVY, { invisible: true });
  }
  copies(group, new THREE.DodecahedronGeometry(1), rocks, ALLOY);

  // Collidable lightweight pylons make route deviations visible.
  for (let i = 0; i < samples.length; i += 10) {
    const { p, side } = samples[i];
    for (const s of [-1, 1]) {
      const c = p.clone().addScaledVector(side, s * 3.73);
      if (checks.some((g) => Math.hypot(c.x - g.x, c.z - g.z) < 4.3) || (c.x < -10 && c.z < 7 && c.z > -12))
        continue;
      const cone = bridge.createDynamicActor({
        dims: [0.47, 0.78, 0.47],
        pos: [c.x, 0.394, c.z],
        mass: 3,
        color: AMBER,
        label: 'Pylon_' + i + '_' + s,
      });
      cone.mesh.geometry.dispose();
      cone.mesh.geometry = new THREE.CylinderGeometry(0.055, 0.213, 0.72, 12);
      box(cone.mesh, [0.49, 0.07, 0.49], [0, -0.353, 0], NAVY);
      mesh(cone.mesh, new THREE.CylinderGeometry(0.101, 0.129, 0.127, 12), [0, 0.104, 0], WHITE);
    }
  }
  return { checks, samples };
}

function readVector(v) {
  return new THREE.Vector3(v.get_x(), v.get_y(), v.get_z());
}

// Independent suspension with a load-limited tire friction circle. Forces and
// moments are integrated by PhysX on the chassis, including pitch and roll.
function suspension(bridge, entry, wheels, dt, throttle, steering, braking, stiffness, maxSpeed) {
  const { actor, mesh: body } = entry;
  const { position, quaternion } = body;
  const driving = Boolean(throttle || steering || braking);
  if (!driving && actor.isSleeping()) return;
  const v = readVector(actor.getLinearVelocity());
  const omega = readVector(actor.getAngularVelocity());
  const down = new THREE.Vector3(0, -1, 0).applyQuaternion(quaternion);
  const total = new THREE.Vector3(),
    moment = new THREE.Vector3();
  const longitudinal = new THREE.Vector3(0, 0, -1).applyQuaternion(quaternion).dot(v);
  const maxAngle = clamp(17 / (1 + longitudinal ** 2), 0.13, 0.58);

  for (const w of wheels) {
    const mount = new THREE.Vector3(w.pivot.position.x, 0, w.z).applyQuaternion(quaternion).add(position);
    const hit = bridge.raycast(mount, down, REST + RADIUS + 0.12);
    const alignment = hit ? -hit.normal.dot(down) : 0;
    w.steer += clamp(steering * maxAngle * (0.26 - 0.6 * w.z) - w.steer, -2.6 * dt, 2.6 * dt);
    w.extension = alignment > 0.45 ? clamp(hit.distance - RADIUS / alignment, 0.11, REST) : REST;
    if (w.extension >= REST || hit.record) continue;

    const arm = hit.position.clone().sub(position);
    const velocity = new THREE.Vector3().crossVectors(omega, arm).add(v);
    const normal = hit.normal;
    const nose = new THREE.Vector3(-Math.sin(w.steer), 0, -Math.cos(w.steer))
      .applyQuaternion(quaternion)
      .projectOnPlane(normal)
      .normalize();
    const right = new THREE.Vector3().crossVectors(nose, normal);
    const rolling = nose.dot(velocity);
    const sideways = right.dot(velocity);
    const damping = 1.42 * Math.sqrt((stiffness * MASS) / 6);
    const load = clamp((REST - w.extension) * stiffness - velocity.dot(normal) * damping, 0, MASS * 1.4 * 9.81);
    const traction = braking
      ? -rolling * 12
      : throttle
        ? clamp(throttle * maxSpeed - rolling, -8, 8)
        : -rolling * 0.85;
    const tire = nose
      .multiplyScalar((traction * MASS) / 6)
      .addScaledVector(right, (-sideways * 9.6 * MASS) / 6)
      .clampLength(0, 1.22 * load);
    tire.addScaledVector(normal, load);
    total.add(tire);
    moment.add(arm.cross(tire));
    w.spin -= (rolling * dt) / RADIUS;
  }
  const force = bridge.PhysX.PxForceModeEnum.eFORCE;
  actor.addForce(bridge.scratchVec(total.x, total.y, total.z), force, driving);
  actor.addTorque(bridge.scratchVec(moment.x, moment.y, moment.z), force, driving);
}

// A short lookahead tracks the closed path using the same steering and motor
// commands as a human driver. It never sets a pose or velocity.
function pilot(samples, body, speed) {
  let closest = 0;
  for (let i = 1; i < samples.length; i++) {
    if (samples[i].p.distanceToSquared(body.position) < samples[closest].p.distanceToSquared(body.position))
      closest = i;
  }
  const point = samples[(closest + 8) % samples.length].p;
  const local = point.clone().sub(body.position).applyQuaternion(body.quaternion.clone().invert());
  const turn = Math.atan2(-local.x, -local.z);
  return [clamp((5.7 - Math.min(1.8, Math.abs(turn) * 2.7) - speed) * 0.22, -1, 1), clamp(turn * 2, -1, 1)];
}

export function buildRover(bridge, camera, controls) {
  const { checks, samples } = course(bridge);
  const entry = bridge.createDynamicActor({
    pos: START,
    dims: [1.82, 0.85, 3.58],
    mass: MASS,
    color: WHITE,
    label: 'Rover_6x6',
    linearDamping: 0.038,
    angularDamping: 0.85,
  });
  const { actor, mesh: body } = entry;
  const wheels = bodywork(entry);
  const previous = body.position.clone();
  const link = new THREE.Vector3();
  const nose = new THREE.Vector3();
  let driver = {},
    auto = false,
    speed = 0,
    maxSpeed = 12,
    stiffness = 10000;
  let passed = 0,
    laps = 0,
    heading = 0;
  // Wheel angles, spring lengths and gate lights share the 12 s replay window.
  const saved = Array.from({ length: 721 }, () => new Float32Array(19));
  let frame = 0;

  let lit = -1;
  function lights(n) {
    if (n === lit) return;
    lit = n;
    checks.forEach((gate, i) => {
      const color = i === n ? AMBER : i < n ? 0x1cc4a5 : BLUE;
      for (const light of gate.posts) light.material.color.setHex(color);
    });
  }

  function recenter() {
    controls.target.copy(body.position).add(new THREE.Vector3(0, 0.85, -1.32).applyAxisAngle(UP, heading));
    camera.position.copy(controls.target).add(new THREE.Vector3(4.15, 4.5, 10.35).applyAxisAngle(UP, heading));
    controls.update();
  }

  // A gate behind the rover must not block its chase camera.
  function cullGates() {
    for (const g of checks) {
      const distance = (p) => (p.x - g.x) * Math.sin(g.yaw) + (p.z - g.z) * Math.cos(g.yaw);
      const near = distance(camera.position),
        far = distance(body.position);
      const lateral = (p) => (p.x - g.x) * Math.cos(g.yaw) - (p.z - g.z) * Math.sin(g.yaw);
      const fraction = near === far ? 0 : clamp(near / (near - far), 0, 1);
      const intersection = THREE.MathUtils.lerp(lateral(camera.position), lateral(body.position), fraction);
      const blocked = (near * far < 0 || Math.abs(near) < 0.5) && Math.abs(intersection) < 4.85;
      for (const part of g.parts) part.visible = !blocked;
    }
  }

  function sync(time) {
    const replay = time !== undefined;
    const state = saved[(replay ? Math.round(time * 60) : frame) % saved.length];
    if (!replay) state[18] = passed;
    lights(state[18]);
    for (const [i, wheel] of wheels.entries()) {
      const { pivot, rim, strut, spin, steer, extension } = wheel;
      if (!replay) state.set([spin, steer, extension], i * 3);
      rim.rotation.x = state[i * 3];
      pivot.rotation.y = state[i * 3 + 1];
      pivot.position.y = -state[i * 3 + 2];
      const anchor = link.set(wheel.side * 0.69, 0.08, wheel.z);
      strut.position.lerpVectors(anchor, pivot.position, 0.5);
      strut.scale.y = anchor.distanceTo(pivot.position);
      strut.quaternion.setFromUnitVectors(UP, anchor.sub(pivot.position).normalize());
    }
    nose.set(0, 0, -1).applyQuaternion(body.quaternion);
    const yaw = Math.atan2(-nose.x, -nose.z);
    const shift = body.position.clone().sub(previous);
    camera.position
      .sub(controls.target)
      .applyAxisAngle(UP, yaw - heading)
      .add(controls.target)
      .add(shift);
    controls.target.add(shift);
    // OrbitControls resets relative to the current vehicle even after a lap.
    controls.position0?.add(shift);
    controls.target0?.add(shift);
    previous.copy(body.position);
    heading = yaw;
    cullGates();
  }

  function recover() {
    const next = checks[passed];
    const pos = new THREE.Vector3(0, 1.12, 5.3)
      .applyAxisAngle(UP, next.yaw)
      .add(new THREE.Vector3(next.x, 0, next.z));
    if (passed === 0) pos.set(...START);
    if (passed === 1) pos.set(-15, 3.2, -4);
    const rotation = new THREE.Quaternion().setFromAxisAngle(UP, next.yaw);
    actor.setGlobalPose(bridge.scratchPose(...pos.toArray(), ...rotation.toArray()), true);
    actor.setLinearVelocity(bridge.scratchVec(0, 0, 0), true);
    actor.setAngularVelocity(bridge.scratchVec(0, 0, 0), true);
    body.position.copy(pos);
    body.quaternion.copy(rotation);
    driver = {};
    auto = false;
    speed = 0;
    for (const w of wheels) {
      w.steer = w.spin = 0;
      w.extension = 0.55;
    }
    sync();
    recenter();
  }

  controls.addEventListener?.('change', cullGates);
  lights(0);
  recenter();
  sync();
  return {
    id: 'rover',
    controls: [
      {
        label: ['驱动限速', 'Motor speed limit'],
        min: 4,
        max: 18,
        step: 1,
        value: maxSpeed,
        unit: ' m/s',
        onInput(v) {
          maxSpeed = v;
        },
      },
      {
        label: ['悬挂刚度', 'Spring stiffness'],
        min: 6,
        max: 22,
        step: 1,
        value: stiffness / 1000,
        unit: ' kN/m',
        onInput(v) {
          stiffness = v * 1000;
          actor.wakeUp();
        },
      },
      {
        label: ['切换自动巡航', 'Toggle autopilot'],
        onClick() {
          auto = !auto;
        },
      },
      { label: ['救援至下一道门前', 'Recover before next gate'], onClick: recover },
    ],
    recenter,
    dispose() {
      controls.removeEventListener?.('change', cullGates);
    },
    drive(input) {
      driver = input;
      if (input.forward || input.back || input.left || input.right || input.brake) auto = false;
    },
    onBeforeStep(dt, time = frame / 60) {
      frame = Math.round(time * 60) + 1;
      const throttle = (driver.forward ? 1 : 0) - (driver.back ? 0.6 : 0);
      const steer = (driver.left ? 1 : 0) - (driver.right ? 1 : 0);
      const [gas, turn] = auto ? pilot(samples, body, speed) : [throttle, steer];
      suspension(bridge, entry, wheels, dt, gas, turn, driver.brake, stiffness, maxSpeed);
    },
    onAfterSync() {
      const goal = checks[passed];
      const x = body.position.x - goal.x,
        z = body.position.z - goal.z;
      const lateral = x * Math.cos(goal.yaw) - z * Math.sin(goal.yaw);
      const along = x * Math.sin(goal.yaw) + z * Math.cos(goal.yaw);
      if (Math.abs(lateral) < 4.1 && Math.abs(along) < 0.36 && body.position.y > 0 && body.position.y < 3.8) {
        if (++passed === checks.length) {
          passed = 0;
          laps++;
        }
      }
      const v = actor.getLinearVelocity();
      speed = Math.hypot(v.get_x(), v.get_z());
      sync();
    },
    onReplay(time = frame / 60) {
      sync(time);
    },
    readout(lang) {
      const zh = lang === 'zh';
      const mode = auto ? (zh ? '巡航' : 'Auto') : zh ? '手动' : 'Manual';
      return (
        mode +
        ' · ' +
        (speed * 3.6).toFixed(1) +
        ' km/h · ' +
        (zh ? '过门 ' : 'Gates ') +
        passed +
        '/7 · ' +
        (zh ? '圈数 ' : 'Laps ') +
        laps
      );
    },
  };
}
