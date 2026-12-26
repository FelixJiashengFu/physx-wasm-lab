import * as THREE from 'three';

const INK = 0x1c3554,
  STEEL = 0x557696,
  BLUE = 0x1150e5,
  ORANGE = 0xff6510;
const R = 0.215,
  STEP = 0.456;
export const PER_LAYER = 18 * 12;

// A discrete granular dam break. Every grain is independently pickable and
// collides against the walls, baffles, moving gate and other grains in PhysX.
export function buildSluice(b, camera, controls, options = {}) {
  const layers = options.grainLayers ?? 8;
  const random = options.random ?? Math.random;
  const material = b.physics.createMaterial(0.095, 0.064, 0.07);
  const rampSlope = 0.25;
  const angle = -Math.atan(rampSlope);
  const floor = (x) => 0.49 + (8 - x) * rampSlope;
  const gateX = -5.9,
    gateBottom = floor(gateX) - 0.12;
  const wallZ = 2.92,
    width = wallZ * 2;
  const height = 1 + STEP * layers + 2.1;
  const gateTop = gateBottom + height;
  function box(parent, size, pos, color, tilt = 0, glass = false) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(...size),
      new THREE.MeshStandardMaterial({
        color,
        roughness: 0.32,
        metalness: 0.22,
        transparent: glass,
        opacity: glass ? 0.14 : 1,
        depthWrite: !glass,
      }),
    );
    mesh.position.set(...pos);
    mesh.rotation.z = tilt;
    mesh.castShadow = !glass;
    mesh.receiveShadow = !glass;
    parent.add(mesh);
    return mesh;
  }
  const trim = (size, pos, color, tilt) => box(b.simGroup, size, pos, color, tilt);
  function fixture(size, pos, color, tilt = 0, glass = false) {
    b.createStaticBox(size, pos, [0, 0, tilt], color, { material, invisible: true });
    return box(b.simGroup, size, pos, color, tilt, glass);
  }
  function plate(x1, x2, y, depth, w, color, z = 0) {
    const mid = (x1 + x2) / 2;
    return trim([(x2 - x1) * Math.hypot(1, rampSlope), depth, w], [mid, floor(mid) + y, z], color, angle);
  }

  // Single smooth 23 m incline meets a level runout basin.
  fixture([23.2 * Math.hypot(1, rampSlope), 0.36, 6.45], [-3.5, floor(-3.5) - 0.185, 0], 0xdce9ff, angle);
  fixture([7.52, 0.46, 6.45], [11.75, 0.26, 0], 0xb8d0ef);
  fixture([0.42, height + 2, 6.45], [-14.87, gateTop / 2 + 2.7, 0], INK);
  fixture([0.45, 4, 6.45], [15.3, 2, 0], INK);
  // The thick transparent side walls preserve visibility into both bins.
  for (const side of [-1, 1]) {
    const z = side * wallZ;
    fixture([8.85, gateTop + 0.25, 0.18], [-10.38, (gateTop + 0.25) / 2, z], 0x498ada, 0, true);
    fixture([13.97 * Math.hypot(1, rampSlope), 3.4, 0.18], [1.06, floor(1.06) + 1.4, z], 0x7cbfff, angle, true);
    fixture([7.35, 3.85, 0.18], [11.66, 2.04, z], 0x7cbfff, 0, true);
    trim([9.1, 0.14, 0.25], [-10.42, gateTop + 0.15, z], STEEL);
    plate(-15, 8, -0.28, 0.46, 0.32, INK, side * 3.14);
    plate(-15, 8, -0.13, 0.085, 0.34, BLUE, side * 3.14);
    plate(-5.94, 8, 3.07, 0.12, 0.19, STEEL, z);
    trim([7.61, 0.12, 0.25], [11.71, 3.96, z], STEEL);
    trim([7.6, 0.45, 0.32], [11.7, 0.25, side * 3.14], INK);
    for (let i = 0; i < 14; i++) {
      const x = i - 5.6;
      trim([0.06, i % 5 ? 0.16 : 0.32, 0.05], [x, floor(x) - 0.25, side * 3.32], 0xfff8e1, angle);
    }
    for (const x of [-14.73, -10.25, -6.02, -1.52, 3.12, 7.8]) {
      const h = floor(x);
      trim([0.38, h - 0.25, 0.43], [x, (h - 0.25) / 2, z], STEEL);
      trim([0.86, 0.26, 0.78], [x, 0.13, z], INK);
      trim([0.55, 0.25, 0.55], [x, h - 0.48, z], BLUE);
    }
    for (let i = 0; i < layers + 4; i++) {
      trim([i % 4 === 0 ? 0.66 : 0.32, 0.047, 0.05], [-14.02, 6.46 + i * STEP, side * 3.03], 0xffffff);
    }
  }
  // Staggered flow splitters, positioned well below the discharge opening.
  for (const [x, z] of [
    [0.45, 0],
    [3.7, -1.5],
    [3.7, 1.5],
  ]) {
    const peg = fixture([0.91, 1.55, 0.91], [x, floor(x) + 0.63, z], ORANGE);
    trim([0.97, 0.13, 0.97], [x, peg.position.y + 0.77, z], INK);
    trim([0.72, 0.075, 0.72], [x, peg.position.y + 0.85, z], 0xffac20);
  }
  for (let i = 0; i < 9; i++) {
    trim([0.18, 0.012, 0.31], [8.26, 0.503, -2.56 + i * 0.64], BLUE);
  }
  const lift = gateTop + 2.4;
  for (const side of [-1, 1]) {
    const z = side * 3.21;
    trim([0.68, lift, 0.52], [gateX, lift / 2, z], INK);
    trim([0.24, lift - 1, 0.12], [gateX, lift / 2, side * 3.5], ORANGE);
    trim([1.12, 0.6, 0.87], [gateX, 0.3, z], STEEL);
    trim([0.9, 0.58, 0.84], [gateX, lift, z], ORANGE);
  }
  trim([0.78, 0.43, 7.12], [gateX, lift, 0], INK);
  for (const z of [-1.8, 1.8]) trim([0.94, 0.73, 0.94], [gateX, lift + 0.2, z], BLUE);

  let opening = 0,
    target = 0,
    speed = 3,
    aperture = 2.6;
  const gate = b.createKinematicBox(
    [0.28, height, 5.63],
    [gateX, gateBottom + height / 2, 0],
    ORANGE,
    (_, actor) => {
      const diff = target - opening;
      if (Math.abs(diff) < 1e-6) return;
      opening += THREE.MathUtils.clamp(diff, -speed / 60, speed / 60);
      actor.setKinematicTarget(b.scratchPose(gateX, gateBottom + height / 2 + opening, 0));
    },
  );
  gate.mesh.material.metalness = 0.18;
  for (let i = 0; i < 5; i++) {
    const y = ((i - 2) * (height - 0.6)) / 4;
    box(gate.mesh, [0.43, 0.11, 5.6], [0, y, 0], INK);
  }
  for (const z of [-1.85, 0, 1.85]) box(gate.mesh, [0.42, height, 0.13], [0, 0, z], 0xffa323);

  const colors = [0x0635bc, 0x0754eb, 0x008afb, 0x00aeff, 0x36cdfb, 0x94edff];
  const count = PER_LAYER * layers;
  const particles = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(R, 1),
    new THREE.MeshStandardMaterial({ roughness: 0.24, metalness: 0.1 }),
    count,
  );
  particles.castShadow = particles.receiveShadow = true;
  particles.frustumCulled = false;
  particles.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  b.simGroup.add(particles);
  const grains = [];
  for (let j = 0; j < layers; j++) {
    for (let i = 0; i < 18; i++) {
      for (let k = 0; k < 12; k++) {
        const x = -14.35 + i * STEP + (random() - 0.5) * 0.015;
        const z = (k - 5.5) * STEP + (random() - 0.5) * 0.012;
        const color =
          random() < 0.018
            ? 0xffad1f
            : colors[Math.min(colors.length - 1, Math.floor(((j + random()) * colors.length) / layers))];
        const grain = b.createDynamicActor({
          visual: false,
          type: 'sphere',
          dims: [R],
          pos: [x, floor(x) + 0.254 + j * STEP, z],
          mass: 0.23,
          material,
          color,
          label: 'Grain_' + (grains.length + 1),
        });
        grain.actor.setSolverIterationCounts(5, 1);
        grains.push(grain);
      }
    }
  }
  material.release();
  const matrix = new THREE.Matrix4();
  let collected = 0;
  function sync() {
    collected = 0;
    for (let i = 0; i < count; i++) {
      const { mesh } = grains[i];
      const { x, y, z } = mesh.position;
      if (x >= 8 && x < 15.3 && Math.abs(z) < wallZ && y < 4) collected++;
      particles.setMatrixAt(i, matrix.makeTranslation(x, y, z));
      particles.setColorAt(i, mesh.material.color);
    }
    particles.instanceMatrix.needsUpdate = true;
    particles.instanceColor.needsUpdate = true;
  }
  sync();
  camera.position.set(21, 21, 34);
  controls.target.set(-0.4, 4.8, 0);
  controls.update();
  return {
    id: 'sluice',
    controls: [
      {
        label: ['闸门开度', 'Gate lift'],
        min: 0.5,
        max: 5,
        step: 0.1,
        value: aperture,
        unit: ' m',
        onInput(v) {
          aperture = v;
          if (target) target = v;
        },
      },
      {
        label: ['提升速度', 'Lift speed'],
        min: 0.5,
        max: 8,
        step: 0.5,
        value: speed,
        unit: ' m/s',
        onInput(v) {
          speed = v;
        },
      },
      {
        label: ['开闸 / 关闸', 'Open / close gate'],
        onClick() {
          target = target ? 0 : aperture;
        },
      },
    ],
    onAfterSync: sync,
    onReplay: sync,
    readout(lang) {
      const h = Math.max(0, gate.mesh.position.y - height / 2 - gateBottom).toFixed(2);
      return (
        (lang === 'zh' ? '闸高 ' : 'Lift ') +
        h +
        ' m  ·  ' +
        (lang === 'zh' ? '入池 ' : 'In basin ') +
        collected +
        ' / ' +
        count
      );
    },
  };
}
