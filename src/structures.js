import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const steel = 0x586f86, graphite = 0x23384d, zinc = 0xc2d5df;
const teal = 0x42dbc0, amber = 0xffb350, blue = 0x6199ff;
const sides = [-1, 1];
const upright = new THREE.Vector3(0, 1, 0);
const identity = [0, 0, 0, 1];
const hingeZ = [0, -Math.SQRT1_2, 0, Math.SQRT1_2];

function joint(b, factory, a, pa, c, pc, axis = identity) {
  const p0 = b.tmpLocalPose0, p1 = b.tmpLocalPose1;
  p0.set_p(b.scratchVec(...pa));
  p0.set_q(b.scratchQuat(...axis));
  p1.set_p(b.scratchVec(...pc));
  p1.set_q(b.scratchQuat(...axis));
  const j = b.PhysX[factory](b.physics, a, p0, c, p1);
  b.sceneJoints.push(j);
  return j;
}

function rounded(mesh, size, radius) {
  mesh.geometry.dispose();
  mesh.geometry = new RoundedBoxGeometry(...size, 2, radius);
}

function fixture(b, size, pos, color, material) {
  const actor = b.createStaticBox(size, pos, [0, 0, 0], color,
    { metalness: 0.38, roughness: 0.36, material });
  rounded(b.simGroup.children.at(-1), size, 0.045);
  return actor;
}

// Batch all non-colliding paint, hardware and cables into two draw calls.
// Parent transforms come from syncMeshes, including during single steps.
function detailing(b) {
  const blocks = [], rods = [];
  const scratch = new THREE.Object3D();
  const end = new THREE.Vector3(), direction = new THREE.Vector3();
  const matrix = new THREE.Matrix4();
  function box(pos, size, color, parent = null, roll = 0) {
    scratch.position.set(...pos);
    scratch.rotation.set(0, 0, roll);
    scratch.scale.set(...size);
    scratch.updateMatrix();
    blocks.push({ local: scratch.matrix.clone(), parent, color });
  }
  function cable(a, z, radius, color, parent = null) {
    rods.push({ start: new THREE.Vector3(...a), tip: new THREE.Vector3(...z), radius, color, parent });
  }
  function batch(items, geometry) {
    const mesh = new THREE.InstancedMesh(geometry,
      new THREE.MeshStandardMaterial({ metalness: 0.35, roughness: 0.32 }), items.length);
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    items.forEach((item, i) => mesh.setColorAt(i, new THREE.Color(item.color)));
    b.simGroup.add(mesh);
    return mesh;
  }
  function finish() {
    const trim = batch(blocks, new THREE.BoxGeometry());
    const wires = batch(rods, new THREE.CylinderGeometry(1, 1, 1, 10));
    const parents = new Set(blocks.map(item => item.parent).filter(Boolean));
    function sync(first = false) {
      for (const p of parents) p.updateMatrix();
      blocks.forEach(({ parent, local }, i) => {
        if (parent) trim.setMatrixAt(i, matrix.multiplyMatrices(parent.matrix, local));
        else if (first) trim.setMatrixAt(i, local);
      });
      rods.forEach(({ start, tip, radius, parent }, i) => {
        if (!parent && !first) return;
        end.copy(tip);
        if (parent) end.applyQuaternion(parent.quaternion).add(parent.position);
        direction.subVectors(end, start);
        scratch.position.addVectors(start, end).multiplyScalar(0.5);
        scratch.scale.set(radius, direction.length(), radius);
        scratch.quaternion.setFromUnitVectors(upright, direction.normalize());
        scratch.updateMatrix();
        wires.setMatrixAt(i, scratch.matrix);
      });
      trim.instanceMatrix.needsUpdate = true;
      wires.instanceMatrix.needsUpdate = true;
    }
    sync(true);
    return { sync };
  }
  return { box, cable, finish };
}

function buildBridge(b, camera, controls, { mass, speed, stiffness }) {
  const kit = detailing(b);
  const count = 16, pitch = 0.72, halfSpan = count * pitch / 2;
  const y = 2.18, thickness = 0.24, width = 2.64, landing = 1.68;
  const pylon = 3.24, top = 6.28;
  const road = b.physics.createMaterial(0.56, 0.48, 0.025);
  const stop = b.physics.createMaterial(0.32, 0.24, 0.83);
  stop.setRestitutionCombineMode(b.PhysX.PxCombineModeEnum.eMAX);
  const ends = {}, pylons = {};

  for (const s of sides) {
    const x = s * (halfSpan + landing / 2);
    ends[s] = fixture(b, [landing, thickness, width], [x, y, 0], steel, road);
    fixture(b, [1.36, y - thickness / 2, width], [x, (y - thickness / 2) / 2, 0], graphite);
    fixture(b, [0.22, 1.26, width], [x + s * 0.73, y + 0.75, 0], steel, stop);
    for (const z of sides) {
      const towerX = s * pylon, towerZ = z * 1.57;
      fixture(b, [0.92, 0.52, 0.94], [towerX, 0.26, towerZ], steel);
      fixture(b, [0.42, top - 0.52, 0.43], [towerX, (top + 0.52) / 2, towerZ], zinc);
      kit.box([towerX, 3.48, z * 1.79], [0.15, 5.46, 0.016], graphite);
      kit.box([towerX, 5.25, z * 1.805], [0.075, 1.49, 0.02], teal);
      kit.box([towerX, top - 0.47, towerZ], [0.45, 0.12, 0.46], teal);
      kit.box([towerX, top + 0.23, towerZ], [0.23, 0.12, 0.24], amber);
      kit.box([x, 0.3, 1.33 * z], [1.35, 0.22, 0.035], steel);
      kit.box([x, y + 0.131, 1.08 * z], [1.6, 0.02, 0.063], zinc);
      for (let k = 0; k < 5; k++) {
        kit.box([x + (k - 2) * 0.25, 1.61, 1.33 * z], [0.12, 0.41, 0.035], amber, null, -0.46);
      }
    }
    pylons[s] = fixture(b, [0.51, 0.36, 3.63], [s * pylon, top, 0], graphite);
    kit.box([s * pylon, top + 0.19, 0], [0.29, 0.025, 2.62], teal);
    kit.box([x + s * 0.61, y + 0.78, 0], [0.04, 0.57, 2.5], amber);
  }

  // A little play at the pins allows the hinged deck to bow. Each stay
  // resists extension only, with zero preload at the horizontal position.
  const panels = [];
  let previous = ends[-1];
  const pin = pitch / 2 + 0.001;
  const flags = b.PhysX.PxDistanceJointFlagEnum;
  for (let i = 0; i < count; i++) {
    const x = (i + 0.5) * pitch - halfSpan;
    const side = Math.sign(x);
    const dims = [pitch - 0.018, thickness, width];
    const panel = b.createDynamicActor({
      dims, pos: [x, y, 0], mass: 3.2, material: road, color: i % 2 ? 0x40556b : 0x4b6176,
      angularDamping: 0.2, label: `Deck_${i + 1}`,
    });
    rounded(panel.mesh, dims, 0.023);
    panels.push(panel);
    joint(b, 'RevoluteJointCreate', previous, [i ? pin : landing / 2, 0, 0],
      panel.actor, [-pin, 0, 0], hingeZ);
    previous = panel.actor;
    kit.box([0, 0.124, 0], [0.38, 0.009, 0.055], zinc, panel.mesh);
    for (const s of sides) {
      kit.box([0, 0.124, s * 1.08], [0.7, 0.009, 0.055], zinc, panel.mesh);
      kit.box([0, 0, s * 1.324], [0.69, 0.125, 0.035], teal, panel.mesh);
      const tip = [0, 0.12, s * 1.25];
      const stay = joint(b, 'DistanceJointCreate', pylons[side], [0, 0, s * 1.57],
        panel.actor, tip);
      stay.setMaxDistance(Math.hypot(x - side * pylon, top - y - tip[1], 1.57 - 1.25));
      stay.setTolerance(0.001);
      stay.setStiffness(stiffness);
      stay.setDamping(36);
      stay.setDistanceJointFlag(flags.eMAX_DISTANCE_ENABLED, true);
      stay.setDistanceJointFlag(flags.eSPRING_ENABLED, true);
      kit.cable([side * pylon, top, s * 1.57], tip, 0.018, i % 2 ? teal : zinc, panel.mesh);
      kit.box(tip, [0.15, 0.16, 0.15], zinc, panel.mesh);
    }
  }
  joint(b, 'RevoluteJointCreate', previous, [pin, 0, 0], ends[1], [-landing / 2, 0, 0], hingeZ);

  const r = 0.68;
  const load = b.createDynamicActor({
    type: 'sphere', dims: [r], pos: [-halfSpan - 0.6, y + thickness / 2 + r + 0.005, 0],
    color: amber, mass, material: road, metalness: 0.46, roughness: 0.2, label: 'Rolling_load',
  });
  load.actor.setLinearVelocity(b.scratchVec(speed, 0, 0), true);
  load.actor.setAngularVelocity(b.scratchVec(0, 0, -speed / r), true);
  const band = new THREE.Mesh(
    new THREE.TorusGeometry(r - 0.015, 0.027, 8, 64),
    new THREE.MeshStandardMaterial({ color: graphite, metalness: 0.38 })
  );
  band.rotation.y = Math.PI / 2;
  load.mesh.add(band);
  const trim = kit.finish();
  let sag = 0, peak = 0;
  camera.position.set(7.9, 8.3, 12.4);
  controls.target.set(0.58, 2.56, 0);
  controls.update();
  return {
    id: 'bridge',
    onReplay: () => trim.sync(),
    sweepValue: () => 100 * peak,
    signal: {
      key: 'midspan_sag_cm', label: ['跨中下挠', 'Midspan sag'], unit: 'cm',
      value: () => Math.abs(sag) < 1e-6 ? 0 : 100 * sag,
    },
    onAfterSync() {
      trim.sync();
      sag = y - (panels[count / 2 - 1].mesh.position.y + panels[count / 2].mesh.position.y) / 2;
      peak = Math.max(peak, sag);
    },
    readout: () => [
      { label: ['载荷位置 x', 'Load x'], value: `${load.mesh.position.x.toFixed(2)} m` },
      { label: ['跨中下挠', 'Midspan sag'], value: `${(Math.abs(sag) < 0.0005 ? 0 : sag * 100).toFixed(1)} cm` },
      { label: ['峰值下挠', 'Peak sag'], value: `${(peak * 100).toFixed(1)} cm` },
    ],
    dispose() {
      road.release();
      stop.release();
    },
  };
}

function buildWave(b, camera, controls, { count, length, angle }) {
  const kit = detailing(b);
  const pivotY = 5.34, span = 9.9, r = 0.327, cycles = 11;
  const theta = THREE.MathUtils.degToRad(angle);
  const axle = fixture(b, [span + 0.86, 0.22, 0.3], [0, pivotY, 0], steel);
  const post = span / 2 + 0.28;
  for (const s of sides) {
    const x = s * post;
    fixture(b, [0.56, 0.2, 3.96], [x, 0.1, 0], graphite);
    fixture(b, [0.31, pivotY - 0.31, 0.31], [x, (pivotY + 0.09) / 2, 0], zinc);
    kit.box([x, 2.91, 0.16], [0.12, 4.48, 0.02], steel);
    kit.box([x, pivotY, 0], [0.46, 0.36, 0.44], graphite);
    kit.box([x, pivotY + 0.18, 0], [0.32, 0.045, 0.3], teal);
    for (const z of sides) {
      kit.cable([x, 0.19, z * 1.63], [x, 2.5, 0], 0.068, steel);
      kit.box([x, 0.21, z * 1.64], [0.35, 0.14, 0.35], teal);
    }
  }
  // A solid sphere has I/m = 2r²/5. Account for its spin about the
  // horizontal pivot so each bob completes cycles+i ideal oscillations.
  const k2 = 0.4 * r * r;
  const equivalent = length + k2 / length;
  let first;
  for (let i = 0; i < count; i++) {
    const u = i / (count - 1), x = (u - 0.5) * (span - 0.5);
    const effective = equivalent * (cycles / (cycles + i)) ** 2;
    const L = (effective + Math.sqrt(effective * effective - 4 * k2)) / 2;
    const color = u < 0.5
      ? new THREE.Color(amber).lerp(new THREE.Color(teal), u * 2)
      : new THREE.Color(teal).lerp(new THREE.Color(blue), u * 2 - 1);
    const bob = b.createDynamicActor({
      type: 'sphere', dims: [r], mass: 1.5, pos: [x, pivotY - L * Math.cos(theta), L * Math.sin(theta)],
      rotEuler: [-theta, 0, 0], color, roughness: 0.155, metalness: 0.48,
      angularDamping: 0, linearDamping: 0, label: `Pendulum_${i + 1}`,
    });
    if (!i) first = bob;
    joint(b, 'RevoluteJointCreate', axle, [x, 0, 0], bob.actor, [0, L, 0]);
    kit.box([x, pivotY, 0], [0.25, 0.25, 0.34], graphite);
    kit.box([x, pivotY, 0.177], [0.14, 0.1, 0.024], color);
    kit.box([x, 0.008, 0], [0.044, 0.012, 2 * L * Math.sin(theta) + 0.3], steel);
    for (const s of sides) {
      kit.cable([x + 0.087 * s, pivotY - 0.1, 0], [0, 0, 0], 0.012, zinc, bob.mesh);
      kit.box([x, 0.01, L * Math.sin(theta) * s], [0.38, 0.016, 0.068], color);
    }
    kit.box([x, 0.01, 0], [0.36, 0.018, 0.084], zinc);
  }
  const trim = kit.finish();
  camera.position.set(-8.1, 7.05, 10.7);
  controls.target.set(-0.91, 2.02, 0);
  controls.update();

  // Time two successive crossings in the same direction, interpolating
  // between fixed steps. The theoretical period uses a finite-angle series.
  let previousZ = first.mesh.position.z, previousTime = 0, gravity = b.gravityY;
  let lastCrossing, period;
  const correction = 1 + theta ** 2 / 16 + 11 * theta ** 4 / 3072;
  return {
    id: 'wave',
    sweepValue: () => period ?? null,
    signal: {
      key: 'long_bob_z_m', label: ['长摆位移', 'Long bob Z'], unit: 'm',
      value: () => first.mesh.position.z,
    },
    onAfterSync(t) {
      trim.sync();
      const z = first.mesh.position.z;
      if (gravity !== b.gravityY) {
        gravity = b.gravityY;
        lastCrossing = period = undefined;
      } else if (previousZ > 0 && z <= 0) {
        const crossing = previousTime + (t - previousTime) * previousZ / (previousZ - z);
        if (lastCrossing !== undefined) period = crossing - lastCrossing;
        lastCrossing = crossing;
      }
      previousZ = z;
      previousTime = t;
    },
    readout() {
      const ideal = b.gravityY < 0 ? 2 * Math.PI * Math.sqrt(equivalent / -b.gravityY) * correction : null;
      return [
        { label: ['长摆理论周期', 'Long bob · ideal'], value: ideal ? `${ideal.toFixed(2)} s` : '—' },
        { label: ['长摆实测周期', 'Long bob · measured'], value: period && gravity === b.gravityY ? `${period.toFixed(2)} s` : '—' },
        { label: ['理想重聚时间', 'Ideal rephasing'], value: ideal ? `${(cycles * ideal).toFixed(1)} s` : '—' },
      ];
    },
  };
}

function buildQuake(b, camera, controls, { amplitude, frequency, floors }) {
  const kit = detailing(b);
  const tableY = 0.67, thickness = 0.36, deckY = tableY + thickness / 2;
  const h = 0.53, depth = 1.8;
  const deckSize = [10.45, thickness, 3.18];
  const deck = b.createKinematicBox(deckSize, [0, tableY, 0], steel, (t, actor) => {
    // Ramp up over two seconds so initial conditions don't kick the stacks.
    const envelope = 0.5 - 0.5 * Math.cos(Math.PI * Math.min(t / 2, 1));
    const x = amplitude * 0.01 * envelope * Math.sin(2 * Math.PI * frequency * t);
    actor.setKinematicTarget(b.scratchPose(x, tableY, 0));
  });
  rounded(deck.mesh, deckSize, 0.06);
  fixture(b, [11.92, 0.24, 3.5], [0, 0.12, 0], graphite);
  for (const s of sides) {
    kit.cable([-5.68, 0.36, s * 1.23], [5.68, 0.36, s * 1.23], 0.09, zinc);
    kit.box([0, 0.1, 1.76 * s], [11.66, 0.056, 0.035], steel);
    for (const x of [-5.72, 5.72]) {
      kit.box([x, 0.39, s * 1.23], [0.32, 0.3, 0.48], steel);
      kit.box([x, 0.55, s * 1.23], [0.32, 0.034, 0.45], amber);
    }
    for (const x of [-4.27, -1.46, 1.46, 4.27]) {
      kit.box([x, -0.3, s * 1.23], [0.75, 0.24, 0.36], steel, deck.mesh);
    }
    for (let i = -19; i <= 19; i++) {
      kit.box([0.258 * i, 0, 1.595 * s], [0.13, 0.245, 0.018], amber, deck.mesh, -0.42);
    }
  }
  const towers = [];
  for (const [index, width] of [0.9, 1.48, 2.16].entries()) {
    const x = (index - 1) * 3.25;
    const color = [amber, teal, blue][index];
    const dims = [width, h, depth];
    const labels = [['窄塔顶层', 'Narrow roof'], ['中塔顶层', 'Medium roof'], ['宽塔顶层', 'Wide roof']];
    kit.box([x, thickness / 2 + 0.003, 1.26], [width, 0.008, 0.09], color, deck.mesh);
    for (let i = 0; i < floors; i++) {
      const story = b.createDynamicActor({
        dims, pos: [x, deckY + (i + 0.5) * h + i * 0.001, 0], mass: 2, color,
        metalness: 0.18, roughness: 0.36, label: `Tower_${index + 1}_floor_${i + 1}`,
      });
      rounded(story.mesh, dims, 0.032);
      for (const s of sides) {
        kit.box([0, 0.02, s * (depth / 2 + 0.002)], [width - 0.1, 0.24, 0.01], graphite, story.mesh);
        kit.box([s * (width / 2 + 0.002), 0.02, 0], [0.01, 0.24, depth - 0.1], graphite, story.mesh);
        for (let k = -index; k <= index; k++) {
          kit.box([0.31 * k, 0.02, s * (depth / 2 + 0.01)], [0.038, 0.24, 0.012], color, story.mesh);
        }
      }
      if (i === floors - 1) {
        kit.box([0, h / 2 + 0.004, 0], [width * 0.65, 0.01, 1.19], zinc, story.mesh);
        towers.push({ story, label: labels[index] });
      }
    }
  }
  const trim = kit.finish();
  camera.position.set(4.85, 5.8, 11.85 + Math.max(0, floors - 9) * 0.5);
  controls.target.set(0.34, deckY + floors * h * 0.35, 0);
  controls.update();
  return {
    id: 'quake',
    onReplay: () => trim.sync(),
    sweepValue: () => towers[0].story.mesh.position.y,
    signal: {
      key: 'narrow_roof_y_m', label: ['窄塔顶层高度', 'Narrow roof'], unit: 'm',
      value: () => towers[0].story.mesh.position.y,
    },
    onAfterSync: () => trim.sync(),
    readout: () => towers.map(({ label, story }) => ({
      label, value: `${story.mesh.position.y.toFixed(2)} m`,
    })),
  };
}

export const structures = {
  bridge: {
    title: ['斜拉桥载荷试验', 'Cable-stayed bridge'],
    sub: ['铰接桥面与弹性拉索', 'Hinges & elastic stays'],
    guide: [
      '让滚珠通过 16 节铰接桥面，比较不同载荷下的跨中下挠。32 根拉索只在伸长时提供弹性拉力。',
      'Compare midspan sag as the ball crosses 16 hinged panels. The 32 elastic stays resist extension only.',
    ],
    params: [
      { key: 'mass', label: ['滚珠质量', 'Ball mass'], min: 2, max: 50, step: 2, value: 24, unit: 'kg' },
      { key: 'speed', label: ['初速度', 'Launch speed'], min: 0, max: 8, step: 0.5, value: 3.5, unit: 'm/s' },
      { key: 'stiffness', label: ['单索刚度', 'Stay stiffness'], min: 150, max: 1800, step: 50, value: 550, unit: 'N/m' },
    ],
    build: buildBridge,
  },
  wave: {
    title: ['摆波阵列', 'Pendulum wave'],
    sub: ['变摆长与相位重聚', 'Periods & rephasing'],
    guide: [
      '相邻两摆在理想重聚时间内相差一次振荡。长摆连续两次同向过零后，比较实测周期和恒重力理论值。',
      'Adjacent bobs differ by one cycle per ideal reunion. Compare two same-direction crossings with the constant-gravity prediction.',
    ],
    params: [
      { key: 'angle', label: ['释放角', 'Release angle'], min: 8, max: 48, step: 1, value: 35, unit: '°' },
      { key: 'length', label: ['最大摆长', 'Longest length'], min: 3.2, max: 4.8, step: 0.1, value: 4.5, unit: 'm' },
      { key: 'count', label: ['摆球数', 'Bob count'], min: 7, max: 14, step: 1, value: 12, unit: '' },
    ],
    build: buildWave,
  },
  quake: {
    title: ['地震振动台', 'Shake table'],
    sub: ['水平激振与失稳', 'Base motion & stability'],
    guide: [
      '三座积木塔每层质量相等，宽度不同。观察振幅在两秒内升高时，各塔顶层质心离地高度如何变化。',
      'The stacks differ in width but have equal mass per floor. Watch the top blocks’ center heights as the shaking ramps up over two seconds.',
    ],
    params: [
      { key: 'amplitude', label: ['位移振幅', 'Amplitude'], min: 0, max: 46, step: 1, value: 35, unit: 'cm' },
      { key: 'frequency', label: ['振动频率', 'Frequency'], min: 0.2, max: 2.5, step: 0.1, value: 0.8, unit: 'Hz' },
      { key: 'floors', label: ['塔楼层数', 'Floors'], min: 4, max: 12, step: 1, value: 9, unit: '' },
    ],
    build: buildQuake,
  },
};
