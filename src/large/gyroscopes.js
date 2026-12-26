import * as THREE from 'three';

const NAVY = 0x183358, STEEL = 0x7090b8, BLUE = 0x074cf6, ORANGE = 0xff5c09;
const SHAFT = 1.07; // Pivot to centre of mass, in wheel radii.
const ARC = 1.5 * Math.PI;
const up = new THREE.Vector3(0, 1, 0);

export function buildGyroscopes(b, camera, controls, options = {}) {
  const P = b.PhysX;
  const rows = [4, 8, 17][(options.scale ?? 2) - 1];
  let spin = 20, tilt = 40;
  const rotors = [];
  const matrix = new THREE.Matrix4();
  const axis = new THREE.Vector3();
  const q = new THREE.Quaternion();

  function mount(x, z, radius, yaw, fraction, color, label) {
    const pivot = new THREE.Vector3(x, radius * 1.6, z);
    const mass = 2 * (radius / 0.365) ** 3;
    const entry = b.createDynamicActor({
      type: 'sphere', dims: [radius], pos: pivot.toArray(), visual: false,
      mass, color, label, angularDamping: 0.035, linearDamping: 1,
    });
    // The sphere is a collision envelope only. Retain full quaternions for
    // the visible flywheel and use the inertia of a thick annular rotor.
    entry.pointVisual = false;
    const { actor } = entry;
    const axial = 0.88 * mass * radius ** 2;
    actor.setMassSpaceInertiaTensor(b.scratchVec(0.53 * axial, axial, 0.53 * axial));
    actor.setRigidBodyFlag(P.PxRigidBodyFlagEnum.eENABLE_GYROSCOPIC_FORCES, true);
    actor.setMaxAngularVelocity(32);
    b.tmpLocalPose0.set_p(b.scratchVec(x, pivot.y, z));
    b.tmpLocalPose0.set_q(b.scratchQuat(0, 0, 0, 1));
    b.tmpLocalPose1.set_p(b.scratchVec(0, -SHAFT * radius, 0));
    b.tmpLocalPose1.set_q(b.scratchQuat(0, 0, 0, 1));
    b.sceneJoints.push(P.SphericalJointCreate(b.physics, null, b.tmpLocalPose0, actor, b.tmpLocalPose1));
    rotors.push({ actor, mesh: entry.mesh, pivot, radius, yaw, fraction });
  }

  // Two matched reference rotors turn in opposite directions. The bank
  // behind them sweeps initial spin magnitude from 55% to 100% by row.
  mount(-4, 1, 1.7, 0, 1, BLUE, 'Gyro_Blue');
  mount(4, 1, 1.7, 0, -1, ORANGE, 'Gyro_Orange');
  const extent = 8.2 + (rows - 1) * 1.6;
  for (let row = 0; row < rows; row++) {
    const distance = 8.2 + row * 1.6;
    const n = 20 + row * 5;
    const f = row / (rows - 1);
    for (let i = 0; i < n; i++) {
      const yaw = Math.PI / 4 + (i + 0.5) * ARC / n;
      const left = i >= n / 2;
      const color = new THREE.Color(left ? BLUE : ORANGE)
        .lerp(new THREE.Color(left ? 0x00d7ed : 0xffbf16), f ** 2);
      mount(
        distance * Math.sin(yaw), distance * Math.cos(yaw), 0.365, yaw,
        (left ? 1 : -1) * (0.55 + 0.45 * f), color, `Gyro_${row + 1}_${i + 1}`,
      );
    }
  }

  function batch(geometry, color, count = rotors.length) {
    const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshStandardMaterial({
      color, metalness: 0.32, roughness: 0.32,
    }), count);
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = true;
    b.simGroup.add(mesh);
    return mesh;
  }
  // All dimensions are normalised by each rotor's radius. The moving
  // layers share one GPU transform buffer, including during playback.
  const cylinder = (r, h, y) => new THREE.CylinderGeometry(r, r, h, 24).translate(0, y, 0);
  const rim = batch(cylinder(1, 0.34, 0), 0xffffff);
  rim.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  for (const layer of [
    batch(cylinder(0.78, 0.36, 0), NAVY),
    batch(cylinder(0.36, 0.41, 0), STEEL),
    batch(cylinder(0.11, SHAFT + 0.56, (0.56 - SHAFT) / 2), 0xd9ecff),
    batch(cylinder(0.16, 0.16, 0.52), 0xffbe23),
    batch(new THREE.BoxGeometry(0.61, 0.39, 0.14).translate(0.66, 0, 0), 0xffffff),
  ]) layer.instanceMatrix = rim.instanceMatrix;

  const posts = batch(cylinder(0.11, 1.6, 0.8), STEEL);
  const sockets = batch(new THREE.IcosahedronGeometry(0.2, 1).translate(0, 1.6, 0), NAVY);
  const feet = batch(new THREE.CylinderGeometry(0.46, 0.77, 0.23, 16).translate(0, 0.115, 0), NAVY);
  rotors.forEach(({ pivot, radius }, i) => {
    matrix.makeScale(radius, radius, radius).setPosition(pivot.x, 0, pivot.z);
    for (const part of [posts, sockets, feet]) part.setMatrixAt(i, matrix);
  });

  // Painted scales lie just above the permanent collision floor. The
  // needles show the axes projected onto XZ, independently of wheel phase.
  const pointers = batch(new THREE.BoxGeometry(0.16, 0.048, 3.55).translate(0, 0, 1.775), 0xffffff, 2);
  const ticks = batch(new THREE.BoxGeometry(), NAVY, 72);
  for (let i = 0; i < 2; i++) {
    const { pivot, mesh } = rotors[i];
    pointers.setColorAt(i, mesh.material.color);
    const plate = batch(cylinder(3.75, 0.05, 0.026), 0xdae9ff, 1);
    plate.setMatrixAt(0, matrix.makeTranslation(pivot.x, 0, pivot.z));
    const band = batch(new THREE.RingGeometry(3.66, 3.8, 96).rotateX(-Math.PI / 2), mesh.material.color, 1);
    band.setMatrixAt(0, matrix.makeTranslation(pivot.x, 0.054, pivot.z));
    for (let j = 0; j < 36; j++) {
      const a = j * Math.PI / 18;
      const length = j % 3 ? 0.18 : 0.42;
      const d = 3.6 - length / 2;
      matrix.makeRotationY(a).scale(axis.set(j % 3 ? 0.045 : 0.09, 0.01, length));
      ticks.setMatrixAt(i * 36 + j, matrix.setPosition(pivot.x + d * Math.sin(a), 0.06, pivot.z + d * Math.cos(a)));
    }
  }
  const tracks = batch(new THREE.RingGeometry(0.991, 1, 144, 1, -Math.PI / 4, ARC).rotateX(-Math.PI / 2), STEEL, rows);
  for (let i = 0; i < rows; i++) {
    const r = 8.2 + i * 1.6;
    tracks.setMatrixAt(i, matrix.makeScale(r, 1, r).setPosition(0, 0.01, 0));
  }

  const azimuth = [0, 0];
  let upright = 0;
  function sync() {
    upright = 0;
    for (let i = 0; i < rotors.length; i++) {
      const { mesh, radius, pivot } = rotors[i];
      mesh.updateMatrix();
      rim.setMatrixAt(i, matrix.copy(mesh.matrix).scale(axis.setScalar(radius)));
      rim.setColorAt(i, mesh.material.color);
      axis.copy(up).applyQuaternion(mesh.quaternion);
      if (axis.y > 0) upright++;
      if (i < 2) {
        const a = Math.atan2(axis.x, axis.z);
        azimuth[i] = THREE.MathUtils.radToDeg(a);
        pointers.setMatrixAt(i, matrix.makeRotationY(a).setPosition(pivot.x, 0.1, pivot.z));
      }
    }
    rim.instanceMatrix.needsUpdate = rim.instanceColor.needsUpdate = pointers.instanceMatrix.needsUpdate = true;
  }

  function release() {
    for (const { actor, mesh, pivot, radius, yaw, fraction } of rotors) {
      q.setFromEuler(new THREE.Euler(THREE.MathUtils.degToRad(tilt), yaw, 0, 'YXZ'));
      axis.copy(up).applyQuaternion(q);
      mesh.quaternion.copy(q);
      const p = mesh.position.copy(pivot).addScaledVector(axis, SHAFT * radius);
      actor.setGlobalPose(b.scratchPose(p.x, p.y, p.z, q.x, q.y, q.z, q.w));
      actor.setLinearVelocity(b.scratchVec(0, 0, 0));
      axis.multiplyScalar(spin * fraction);
      actor.setAngularVelocity(b.scratchVec(axis.x, axis.y, axis.z));
    }
    sync();
  }
  release();
  const distance = extent * Math.max(1, 1.25 / Math.max(1.06, camera.aspect));
  camera.position.set(0, 1.75 * distance, 1.5 * distance);
  controls.target.set(0, 0.9, -0.04 * extent);
  controls.update();
  return {
    id: 'gyroscopes',
    controls: [
      {
        label: ['初始自转', 'Initial spin'], min: 0, max: 24, step: 1, value: spin, unit: ' rad/s',
        restart: true, onInput(v) { spin = v; release(); },
      },
      {
        label: ['初始倾角', 'Initial tilt'], min: 5, max: 75, step: 1, value: tilt, unit: '°',
        restart: true, onInput(v) { tilt = v; release(); },
      },
      {
        label: ['反转自旋', 'Reverse spin'],
        onClick() {
          // An axial impulse leaves the transverse component untouched.
          for (const { actor, mesh } of rotors) {
            axis.copy(up).applyQuaternion(mesh.quaternion);
            const w = actor.getAngularVelocity();
            const twice = 2 * axis.dot(w);
            actor.setAngularVelocity(b.scratchVec(w.x - twice * axis.x, w.y - twice * axis.y, w.z - twice * axis.z));
          }
        },
      },
    ],
    onAfterSync: sync,
    onReplay: sync,
    metrics() {
      return {
        blue_azimuth_deg: azimuth[0], orange_azimuth_deg: azimuth[1],
        upright_count: upright, gyro_count: rotors.length,
      };
    },
    readout(lang) {
      const [blue, orange] = azimuth.map(Math.round);
      const count = upright + '/' + rotors.length;
      return lang === 'zh'
        ? `蓝 ${blue}° · 橙 ${orange}° · 朝上 ${count}`
        : `Blue ${blue}° · Orange ${orange}° · Up ${count}`;
    },
  };
}
