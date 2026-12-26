import * as THREE from 'three';
import { housing, memory } from '../large/instruments.js';

const navy = 0x142c4a,
  steel = 0x9baec7,
  blue = 0x1464ff,
  orange = 0xff670e;
const tau = 2 * Math.PI;
function part(parent, geometry, color, x, y, z) {
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({ color, metalness: 0.24, roughness: 0.36 }),
  );
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
function focus(camera, controls, pos, target) {
  camera.position.set(...pos);
  controls.target.set(...target);
  controls.update();
}
function resetBody(b, e, xyz, vx, vz = 0) {
  e.actor.setGlobalPose(b.scratchPose(...xyz), true);
  e.actor.setLinearVelocity(b.scratchVec(vx, 0, vz), true);
  e.actor.setAngularVelocity(b.scratchVec(0, 0, 0), true);
  e.mesh.position.set(...xyz);
  e.mesh.quaternion.identity();
}
function readings(id, controls, sync, readout) {
  const samples = memory();
  function record(t = 0) {
    samples.record(t, sync(false));
  }
  record();
  return {
    id,
    controls,
    onAfterSync: record,
    metrics: samples.read,
    onReplay(time) {
      samples.seek(time);
      sync(true);
    },
    readout(lang) {
      return readout(samples.read(), lang === 'zh');
    },
  };
}

// A closed practice table. Cushion rebound and ball-to-ball impulses are
// solved by PhysX; isotropic damping approximates losses on the cloth.
function breakshot(b, camera, controls) {
  const frame = housing(b);
  const balls = [],
    r = 0.205,
    y = 1 + r;
  const felt = b.physics.createMaterial(0.14, 0.11, 0.08);
  const rubber = b.physics.createMaterial(0.07, 0.06, 0.73);
  const resin = b.physics.createMaterial(0.04, 0.035, 0.94);
  b.createStaticBox([12, 0.32, 6], [0, 0.84, 0], undefined, 0x00796c, { material: felt });
  frame.block([12.8, 0.4, 6.8], [0, 0.53, 0], navy);
  for (const s of [-1, 1]) {
    b.createStaticBox([12.8, 0.46, 0.42], [0, 1.07, 3.21 * s], undefined, navy, { material: rubber });
    b.createStaticBox([0.42, 0.46, 6], [6.21 * s, 1.07, 0], undefined, navy, { material: rubber });
    frame.block([12, 0.08, 0.085], [0, 1.24, s * 3.03], 0x20a18d);
    frame.block([0.085, 0.08, 6], [s * 6.03, 1.24, 0], 0x20a18d);
    for (let i = -3; i <= 3; i++) frame.block([0.085, 0.016, 0.085], [i * 1.5, 1.302, 3.24 * s], 0xffd378);
    for (const end of [-1, 1]) {
      frame.block([0.57, 0.5, 0.57], [end * 5.72, 0.25, s * 2.75], steel);
      frame.block([0.46, 0.05, 0.46], [end * 6.21, 1.31, s * 3.21], 0xc88f46);
    }
  }
  frame.block([0.018, 0.008, 6], [-3.5, 1.002, 0], 0x8cdad0);
  frame.assemble();
  function ball(x, z, color, label) {
    const xyz = [x, y, z];
    const body = b.createDynamicActor({
      type: 'sphere',
      dims: [r],
      pos: xyz,
      color,
      mass: 0.18,
      linearDamping: 0.34,
      angularDamping: 0.35,
      label,
      material: resin,
      roughness: 0.19,
      metalness: 0.04,
    });
    if (balls.length > 8)
      part(body.mesh, new THREE.SphereGeometry(r + 0.002, 24, 12, 0, tau, 1.15, 0.84), 0xffffff, 0, 0, 0);
    balls.push({ body, xyz });
  }
  ball(-3.5, 0, 0xfffaf1, 'Cue');
  const colors = [0xffbc14, blue, 0xed3037, 0x743fcc, 0xff7016, 0x181d26, 0x20b9a6, 0x922349];
  for (let i = 0; i < 5; i++)
    for (let j = 0; j <= i; j++)
      ball(1.65 + i * 0.362, (j - i / 2) * 0.418, colors[(balls.length - 1) % 8], 'Ball_' + balls.length);
  for (const mat of [felt, rubber, resin]) mat.release();
  let speed = 11,
    angle = 0;
  const aim = new THREE.Group();
  aim.position.set(-3.5, y, 0);
  b.simGroup.add(aim);
  for (let i = 0; i < 16; i++)
    part(aim, new THREE.BoxGeometry(0.17, 0.021, 0.027), 0xd2fff4, 0.4 + i * 0.285, 0, 0);
  part(aim, new THREE.CylinderGeometry(0.025, 0.073, 2.4), 0xe7ba74, -1.52, 0, 0).rotation.z = -Math.PI / 2;
  function shoot() {
    const a = (angle * Math.PI) / 180;
    balls.forEach(({ body, xyz }, i) =>
      resetBody(b, body, xyz, i ? 0 : speed * Math.cos(a), i ? 0 : speed * Math.sin(a)),
    );
    aim.visible = false;
  }
  focus(camera, controls, [1.7, 11.6, 9.8], [0, 1, 0]);
  return readings(
    'breakshot',
    [
      {
        label: ['击球速度', 'Cue speed'],
        min: 4,
        max: 18,
        step: 0.5,
        unit: ' m/s',
        value: speed,
        onInput(v) {
          speed = v;
        },
      },
      {
        label: ['瞄准角', 'Aim'],
        min: -9,
        max: 9,
        step: 0.25,
        unit: '°',
        value: angle,
        onInput(v) {
          angle = v;
          aim.rotation.y = (-v * Math.PI) / 180;
        },
      },
      { label: ['重新摆球并开球', 'Rack and break'], invalidatesHistory: true, onClick: shoot },
    ],
    (replay) => {
      aim.visible =
        balls[0].body.mesh.position.x < -3.49 &&
        balls[0].body.mesh.position.distanceToSquared(aim.position) < 0.001;
      if (replay) return;
      let sum = 0,
        moving = 0;
      for (const { body, xyz } of balls.slice(1)) {
        const p = body.mesh.position;
        sum += (p.x - xyz[0]) ** 2 + (p.z - xyz[2]) ** 2;
        if (body.actor.getLinearVelocity().magnitude() > 0.1) moving++;
      }
      return {
        rack_rms_m: Math.sqrt(sum / 15),
        moving_colored_balls: moving,
        cue_speed_m_s: balls[0].body.actor.getLinearVelocity().magnitude(),
      };
    },
    (d, zh) =>
      (zh ? '运动彩球 ' : 'Moving ') +
      d.moving_colored_balls +
      '/15  ·  ' +
      (zh ? '均方根位移 ' : 'RMS shift ') +
      d.rack_rms_m.toFixed(2) +
      ' m',
  );
}

// Equal masses with three Hooke springs. Each cart has one unconstrained DOF.
// Rebuild only the coil transforms between frames, including during replay.
function beats(b, camera, controls) {
  const frame = housing(b),
    base = 1.45;
  frame.block([14, 0.46, 3], [0, 0.34, 0], navy);
  for (const s of [-1, 1]) {
    frame.block([0.38, 2.45, 2.85], [6.7 * s, 1.3, 0], navy);
    frame.block([0.52, 0.11, 2.9], [6.7 * s, 2.54, 0], steel);
    frame.block([13.2, 0.14, 0.12], [0, 0.74, 0.79 * s], steel);
    for (let i = -12; i <= 12; i++)
      frame.block([0.035, 0.014, i % 2 ? 0.2 : 0.4], [i / 2, 0.58, s * 1.17], 0xe1efff);
  }
  frame.assemble();
  const cars = [-1, 1].map((s, i) => {
    const e = b.createDynamicActor({
      dims: [1.9, 1.12, 2.15],
      pos: [s * 2.5 + (i ? 0 : -1.75), base, 0],
      label: i ? 'Orange' : 'Blue',
      mass: 1,
      linearDamping: 0,
      color: i ? orange : blue,
    });
    const flags = b.PhysX.PxRigidDynamicLockFlagEnum;
    for (const flag of ['LINEAR_Y', 'LINEAR_Z', 'ANGULAR_X', 'ANGULAR_Y', 'ANGULAR_Z'])
      e.actor.setRigidDynamicLockFlag(flags['eLOCK_' + flag], true);
    e.actor.setSleepThreshold(0);
    for (const x of [-0.61, 0.61])
      for (const z of [-0.87, 0.87]) {
        part(e.mesh, new THREE.CylinderGeometry(0.31, 0.31, 0.31, 24), navy, x, -0.39, z).rotation.x =
          Math.PI / 2;
        part(e.mesh, new THREE.CylinderGeometry(0.15, 0.15, 0.35, 24), steel, x, -0.39, z).rotation.x =
          Math.PI / 2;
      }
    for (const x of [-0.37, 0, 0.37])
      part(e.mesh, new THREE.BoxGeometry(0.14, 0.05, 1.67), 0xf1f6ff, x, 0.56, 0);
    return e;
  });
  const curve = new THREE.CatmullRomCurve3(
    Array.from(
      { length: 201 },
      (_, i) => new THREE.Vector3(i / 200, 0.3 * Math.cos((i * tau) / 20), 0.3 * Math.sin((i * tau) / 20)),
    ),
  );
  const coils = [0, 1, 2].map((i) =>
    part(b.simGroup, new THREE.TubeGeometry(curve, 240, 0.045, 7), i === 1 ? 0xcf7720 : 0x516e90, 0, base, 0),
  );
  let stiffness = 6,
    damping = 0.04;
  function dx() {
    return cars.map((car, i) => car.mesh.position.x - (i ? 2.5 : -2.5));
  }
  function release() {
    cars.forEach((e, i) => resetBody(b, e, [i ? 2.5 : -4.25, base, 0], 0));
  }
  const ctx = readings(
    'beats',
    [
      {
        label: ['耦合刚度', 'Coupling'],
        value: stiffness,
        min: 0,
        max: 18,
        step: 0.5,
        unit: ' N/m',
        onInput(v) {
          stiffness = v;
        },
      },
      {
        label: ['阻尼系数', 'Damping'],
        value: damping,
        min: 0,
        max: 1,
        step: 0.02,
        unit: ' kg/s',
        onInput(v) {
          damping = v;
        },
      },
      { label: ['拉开蓝车并释放', 'Release blue cart'], onClick: release, invalidatesHistory: true },
    ],
    (replay) => {
      const [a, c] = dx();
      const edges = [
        [-6.51, a - 3.45],
        [a - 1.55, c + 1.55],
        [c + 3.45, 6.51],
      ];
      edges.forEach(([x, end], i) => {
        coils[i].position.x = x;
        coils[i].scale.x = Math.max(0.01, end - x);
      });
      if (!replay)
        return { blue_m: a, orange_m: c, spring_J: 12 * (a * a + c * c) + (stiffness * (c - a) ** 2) / 2 };
    },
    (d, zh) =>
      (zh ? '蓝车 ' : 'Blue ') +
      d.blue_m.toFixed(2) +
      ' m  ·  ' +
      (zh ? '橙车 ' : 'Orange ') +
      d.orange_m.toFixed(2) +
      ' m',
  );
  focus(camera, controls, [2, 8.1, 17.3], [0, 1.22, 0]);
  ctx.extraPotential = () => ctx.metrics().spring_J;
  ctx.onBeforeStep = (dt) => {
    const offsets = dx();
    cars.forEach(({ actor }, i) => {
      const force =
        -24 * offsets[i] +
        stiffness * (offsets[1 - i] - offsets[i]) -
        damping * actor.getLinearVelocity().get_x();
      actor.setLinearVelocity(b.scratchVec(actor.getLinearVelocity().get_x() + dt * force, 0, 0), true);
    });
  };
  return ctx;
}

// The circular guide is built from tangent contact plates. The sphere can
// lose contact and fall freely. No radial force or prescribed path is used.
function loop(b, camera, controls, { trial = [] } = {}) {
  const radius = 3.5,
    r = 0.35,
    cy = 4.6,
    count = 128;
  const mat = b.physics.createMaterial(0, 0, 0);
  const frame = housing(b);
  frame.block([9.5, 0.58, 3.2], [0, 0.32, 0], navy);
  for (const s of [-1, 1]) {
    frame.block([0.5, 1.76, 2], [s * 2, 1.06, 0], steel);
    frame.block([0.78, 0.2, 2.22], [s * 2, 0.69, 0], orange);
  }
  frame.assemble();
  for (let i = 0; i < count; i++) {
    const a = (tau * i) / count,
      d = radius + 0.09;
    const body = b.createStaticBox(
      [2 * radius * Math.tan(Math.PI / count), 0.18, 1.03],
      [d * Math.sin(a), cy - d * Math.cos(a), 0],
      [0, 0, a],
      navy,
      { invisible: true, material: mat },
    );
    b.PhysX.SupportFunctions.prototype.PxActor_getShape(body, 0).setContactOffset(0.001);
  }
  const ring = (d, width, z, color) =>
    part(b.simGroup, new THREE.TorusGeometry(d, width, 10, 144), color, 0, cy, z);
  for (const s of [-1, 1]) ring(radius + 0.09, 0.095, 0.45 * s, navy);
  ring(radius + 0.12, 0.115, 0, blue);
  for (let i = 0; i < 48; i++) {
    const a = (tau * i) / 48;
    part(
      b.simGroup,
      new THREE.BoxGeometry(0.078, 0.18, 1.12),
      i % 6 ? steel : orange,
      (radius + 0.13) * Math.sin(a),
      cy - (radius + 0.13) * Math.cos(a),
      0,
    ).rotation.z = a;
  }
  const xyz = [0, cy - radius + r, 0];
  const ball = b.createDynamicActor({
    type: 'sphere',
    dims: [r],
    pos: xyz,
    material: mat,
    mass: 1,
    color: orange,
    label: 'Loop ball',
    linearDamping: 0,
  });
  b.PhysX.SupportFunctions.prototype.PxActor_getShape(ball.actor, 0).setContactOffset(0.001);
  ball.actor.setRigidDynamicLockFlag(b.PhysX.PxRigidDynamicLockFlagEnum.eLOCK_LINEAR_Z, true);
  mat.release();
  let speed = trial[0] ?? 14,
    peak = 0,
    passed = false;
  function launch() {
    resetBody(b, ball, xyz, speed);
    peak = 0;
    passed = false;
  }
  launch();
  focus(camera, controls, [3.7, 6.6, 15.5], [0, 4.25, 0]);
  return readings(
    'loop',
    [
      {
        label: ['入环速度', 'Entry speed'],
        min: 4,
        max: 18,
        step: 0.1,
        unit: ' m/s',
        value: speed,
        restart: true,
      },
      { label: ['重新发射', 'Launch again'], onClick: launch, invalidatesHistory: true },
    ],
    (replay) => {
      if (replay) return;
      const { x, y } = ball.mesh.position;
      peak = Math.max(peak, y - xyz[1]);
      if (Math.abs(x) < 0.17 && y > cy + radius - r - 0.03 && ball.actor.getLinearVelocity().get_x() < 0)
        passed = true;
      return {
        rise_m: peak,
        crossed_top: Number(passed),
        ideal_threshold_m_s: Math.sqrt(5 * Math.max(0, -b.gravityY) * (radius - r)),
      };
    },
    (d, zh) =>
      (zh ? '理想临界速度 ' : 'Ideal threshold ') +
      d.ideal_threshold_m_s.toFixed(2) +
      ' m/s · ' +
      (zh ? '上升 ' : 'Rise ') +
      d.rise_m.toFixed(2) +
      ' m' +
      (d.crossed_top ? (zh ? ' · 已过顶' : ' · Over the top') : ''),
  );
}

export const bench = { breakshot, beats, loop };
