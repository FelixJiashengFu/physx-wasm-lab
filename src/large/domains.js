import * as THREE from 'three';
import { seededRandom } from '../history.js';
import { instances, housing } from './instruments.js';

// A damped planar rotor model. Only nearest neighbours exchange torque.
// Field, coupling and easy-axis strength are normalized by rotor inertia.
export function buildDomains(b, camera, controls, options = {}) {
  const scale = options.scale ?? 2;
  const nx = 32 * scale, nz = 24 * scale, n = nx * nz, pitch = 24 / nx;
  const random = options.random ?? seededRandom(12345);
  const { block, assemble } = housing(b);
  block([26.6, 0.6, 19.8], [0, 0.38, 0], 0x213653);
  block([25.8, 0.22, 19.25], [0, 0.79, 0], 0xadc6d8);
  block([24.1, 0.13, 18.1], [0, 0.96, 0], 0x142535);
  for (const side of [-1, 1]) {
    block([1.04, 1.22, 19.8], [12.79 * side, 0.92, 0], 0x244463);
    for (let j = -14; j <= 14; j++) {
      block([1.23, 1.42, 0.39], [12.8 * side, 0.92, 0.63 * j], 0xe58e43);
    }
    for (let i = -23; i <= 23; i++) {
      block([0.044, 0.02, i % 4 ? 0.18 : 0.47], [i / 2, 0.91, 9.3 * side], 0x1a3354);
    }
  }
  assemble();
  const plate = instances(b, new THREE.BoxGeometry(pitch * 0.98, 0.08, pitch * 0.98), n);
  const arrows = instances(b, new THREE.ConeGeometry(pitch * 0.175, pitch * 0.66, 5).rotateZ(-Math.PI / 2), n);
  const rotors = [];
  const cos = new Float32Array(n), sin = new Float32Array(n);
  const flags = b.PhysX.PxRigidDynamicLockFlagEnum;
  const q = new THREE.Quaternion(), axis = new THREE.Vector3(0, 1, 0);
  let field = 0, coupling = 14, anisotropy = 10;
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i;
      const x = (i + 0.5 - nx / 2) * pitch, z = (j + 0.5 - nz / 2) * pitch;
      const seed = Math.cos(0.9 * x + 0.52 * z) + Math.sin(1.08 * z - 0.4 * x) + 0.8 * Math.sin(x * 0.5 - z);
      const theta = (seed > 0 ? 0 : Math.PI) + (random() - 0.5) * 1.9;
      const entry = b.createDynamicActor({
        type: 'sphere', dims: [pitch * 0.39], pos: [x, 1.11 + 0.16 * pitch, z], rotEuler: [0, theta, 0],
        mass: 0.2, visual: false, angularDamping: 4.4, label: 'Dipole_' + (k + 1), color: 0xf4f8ff,
      });
      // Even though collision proxies are spheres, arrow orientation is observable.
      entry.pointVisual = false;
      for (const flag of [flags.eLOCK_LINEAR_X, flags.eLOCK_LINEAR_Y, flags.eLOCK_LINEAR_Z,
        flags.eLOCK_ANGULAR_X, flags.eLOCK_ANGULAR_Z]) entry.actor.setRigidDynamicLockFlag(flag, true);
      entry.actor.setSleepThreshold(0);
      const easy = 0.55 * (random() - 0.5);
      const neighbours = [];
      if (i > 0) neighbours.push(k - 1);
      if (i < nx - 1) neighbours.push(k + 1);
      if (j > 0) neighbours.push(k - nx);
      if (j < nz - 1) neighbours.push(k + nx);
      rotors.push({ entry, neighbours, ca: Math.cos(2 * easy), sa: Math.sin(2 * easy) });
      plate.setMatrixAt(k, new THREE.Matrix4().makeTranslation(x, 1.064, z));
    }
  }

  const m = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1);
  const blue = new THREE.Color(0x0454c5), orange = new THREE.Color(0xff530a);
  const neutral = new THREE.Color(0x597285), tint = new THREE.Color();
  let mx = 0, mz = 0, boundaries = 0;
  function sync() {
    mx = mz = boundaries = 0;
    for (let k = 0; k < n; k++) {
      const { mesh } = rotors[k].entry;
      const { y, w } = mesh.quaternion;
      cos[k] = 1 - 2 * y * y;
      sin[k] = 2 * y * w;
      mx += cos[k];
      mz -= sin[k];
      if (k % nx && cos[k] * cos[k - 1] < 0) boundaries++;
      if (k >= nx && cos[k] * cos[k - nx] < 0) boundaries++;
      plate.setColorAt(k, tint.copy(neutral).lerp(cos[k] > 0 ? orange : blue, Math.abs(cos[k])));
      arrows.setMatrixAt(k, m.compose(mesh.position, mesh.quaternion, one));
      arrows.setColorAt(k, mesh.material.color);
    }
    plate.instanceColor.needsUpdate = true;
    arrows.instanceMatrix.needsUpdate = arrows.instanceColor.needsUpdate = true;
    mx /= n;
    mz /= n;
  }
  function step() {
    for (let k = 0; k < n; k++) {
      const { entry, neighbours, ca, sa } = rotors[k];
      const c = cos[k], s = sin[k];
      let exchange = 0;
      for (const j of neighbours) exchange += c * sin[j] - s * cos[j];
      const alpha = coupling * exchange - field * s - anisotropy * (2 * c * s * ca - (c * c - s * s) * sa);
      entry.actor.addTorque(b.scratchVec(0, alpha, 0), b.PhysX.PxForceModeEnum.eACCELERATION, true);
    }
  }
  function scramble() {
    for (const { entry: { actor, mesh } } of rotors) {
      const { x, y, z } = mesh.position;
      q.setFromAxisAngle(axis, 2 * Math.PI * random());
      actor.setGlobalPose(b.scratchPose(x, y, z, 0, q.y, 0, q.w), true);
      actor.setAngularVelocity(b.scratchVec(0, 0, 0), true);
      mesh.quaternion.copy(q);
    }
    sync();
  }
  sync();
  camera.position.set(3.8, 34.8, 19.8);
  controls.target.set(0, 1, 0.4);
  controls.update();
  return {
    id: 'domains',
    controls: [
      { label: ['外场', 'Field'], min: -40, max: 40, step: 1, value: field, onInput(v) { field = v; } },
      { label: ['近邻耦合', 'Coupling'], min: 0, max: 32, step: 1, value: coupling, onInput(v) { coupling = v; } },
      { label: ['易轴强度', 'Anisotropy'], min: 0, max: 16, step: 1, value: anisotropy, onInput(v) { anisotropy = v; } },
      { label: ['随机打乱磁矩', 'Randomize dipoles'], onClick: scramble },
    ],
    onAfterSync: sync, onReplay: sync, onBeforeStep: step,
    metrics: () => ({ field_normalized: field, magnetization_x: mx, magnetization_z: mz, opposite_pairs: boundaries }),
    readout(lang) {
      return 'Mₓ ' + mx.toFixed(3) + (lang === 'zh' ? '  ·  反向邻对 ' : '  ·  Opposed pairs ') + boundaries;
    },
  };
}
