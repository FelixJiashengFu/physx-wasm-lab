import * as THREE from 'three';

const SPEED = 8.4, LEVEL = 1.5, TAU = Math.PI * 2;
const INK = 0x172d4b, STEEL = 0x496686, ALLOY = 0xb3c6dd, ORANGE = 0xff6510;

// A single buffer surface, with a diverging scale for signed displacement.
const ramp = [0x07145f, 0x0c54da, 0x00baff, 0xd2f9ff, 0xffcc60, 0xff6311, 0xbd1a0a]
  .map((hex) => new THREE.Color(hex));
const colors = Array.from({ length: 513 }, (_, i) => {
  const t = 3 + 3 * Math.tanh((i - 256) / 95);
  return ramp[Math.floor(t)].clone().lerp(ramp[Math.ceil(t)], t % 1);
});
const tint = (height) => colors[THREE.MathUtils.clamp(256 + Math.round(height * 720), 0, 512)];

function instrument(b, nx, nz, dx, wall, sensor) {
  const half = nz * dx / 2;
  const box = (size, position, color) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size),
      new THREE.MeshStandardMaterial({ color, roughness: 0.37, metalness: 0.32 }));
    mesh.position.set(...position);
    mesh.castShadow = mesh.receiveShadow = true;
    b.simGroup.add(mesh);
    return mesh;
  };
  b.createStaticBox([25.6, 0.35, 2 * half + 1.1], [0, 0.26, 0], undefined, INK);
  for (const side of [-1, 1]) {
    const z = side * (half + 0.19);
    b.createStaticBox([24, 1.23, 0.38], [0, 1.02, z], undefined, STEEL);
    box([24, 0.09, 0.48], [0, 1.68, z], INK);
    box([24, 0.08, 0.05], [0, 0.8, z + side * 0.2], ALLOY);
    const x = side * 12.33;
    b.createStaticBox([0.66, 1.48, 2 * half + 0.76], [x, 1.12, 0], undefined, INK);
    box([0.1, 0.09, 2 * half], [x + side * 0.26, 1.87, 0], side > 0 ? ALLOY : ORANGE);
    for (const end of [-1, 1]) {
      const p = [x, 1.22, end * half];
      box([1.05, 1.72, 1.04], p, STEEL);
      box([0.75, 0.12, 0.74], [x, 2.09, end * half], ALLOY);
      box([0.3, 0.06, 0.3], [x, 2.18, end * half], INK);
    }
    box([1.18, 1.85, 0.74], [wall, 1.31, z], INK);
    box([1.03, 0.12, 0.64], [wall, 2.25, z], ORANGE);
    box([0.32, 0.38, 0.58], [sensor, 1.65, z], 0x17e2c4);
  }
  function strip(count) {
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(),
      new THREE.MeshStandardMaterial({ roughness: 0.4 }), count);
    mesh.frustumCulled = false;
    b.simGroup.add(mesh);
    return mesh;
  }
  const ruler = strip(190);
  const mat = new THREE.Matrix4();
  for (let j = 0; j < 190; j++) {
    const i = j % 95 + 1, sign = j < 95 ? 1 : -1;
    ruler.setMatrixAt(j, mat.makeScale(0.045, 0.02, i % 4 ? 0.14 : 0.35)
      .setPosition(i * 0.25 - 12, 1.73, sign * (half + 0.16)));
    ruler.setColorAt(j, new THREE.Color(i % 4 ? ALLOY : 0xffffff));
  }
  // The obstacle is a cut in the spring network. Its cap covers the break
  // between columns, while the instrument remains open to injected projectiles.
  const shutters = Array.from({ length: 3 }, () => {
    const blade = box([dx + 0.04, 1.51, 1], [wall, 1.47, 0], INK);
    const cap = box([dx + 0.1, 0.12, 1], [wall, 2.24, 0], ORANGE);
    return [blade, cap];
  });
  function showBarrier(slits) {
    for (let i = 0; i < shutters.length; i++) {
      const a = i === 0 ? -half : slits[i - 1]?.[1];
      const z = i < slits.length ? slits[i][0] : half;
      for (const mesh of shutters[i]) {
        mesh.visible = z > a;
        if (!mesh.visible) continue;
        mesh.position.z = (z + a) / 2;
        mesh.scale.z = z - a;
      }
    }
  }
  const geometry = new THREE.PlaneGeometry(24 - dx, (nz - 1) * dx, nx - 1, nz - 1);
  geometry.rotateX(-Math.PI / 2);
  const field = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
    side: THREE.DoubleSide, roughness: 0.45, metalness: 0.08, vertexColors: true,
  }));
  field.name = 'Displacement';
  field.frustumCulled = false;
  b.simGroup.add(field);
  const positions = geometry.attributes.position.setUsage(THREE.DynamicDrawUsage);
  const paint = new THREE.BufferAttribute(new Float32Array(nx * nz * 3), 3);
  geometry.setAttribute('color', paint.setUsage(THREE.DynamicDrawUsage));
  const gauges = strip(nz * 3);
  gauges.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const marker = new THREE.Color(INK);
  function sync(nodes, probe) {
    for (let i = 0; i < nodes.length; i++) {
      const { y } = nodes[i].mesh.position;
      positions.setY(i, y);
      tint(y - LEVEL).toArray(paint.array, 3 * i);
    }
    positions.needsUpdate = paint.needsUpdate = true;
    geometry.computeVertexNormals();
    let sum = 0;
    for (let row = 0; row < nz; row++) {
      const { y, z } = nodes[row * nx + probe].mesh.position;
      const driver = nodes[row * nx].mesh.position.y;
      const height = y - LEVEL;
      sum += height * height;
      // A dotted sampling line and matching LED strip on the receiver rail.
      gauges.setMatrixAt(row, mat.makeScale(0.07, 0.05, dx * 0.61).setPosition(sensor, y + 0.03, z));
      gauges.setColorAt(row, marker);
      gauges.setMatrixAt(nz + row, mat.makeScale(0.41, 0.07, dx * 0.89).setPosition(12.28, 1.91, z));
      gauges.setColorAt(nz + row, tint(1.7 * height));
      gauges.setMatrixAt(2 * nz + row, mat.makeScale(0.4, 0.82, dx * 0.92)
        .setPosition(-12.28, driver + 0.3, z));
      gauges.setColorAt(2 * nz + row, tint(driver - LEVEL));
    }
    gauges.instanceMatrix.needsUpdate = gauges.instanceColor.needsUpdate = true;
    return Math.sqrt(sum / nz);
  }
  return { sync, showBarrier };
}

export function buildDiffraction(b, camera, controls, options = {}) {
  const P = b.PhysX;
  const [nx, nz] = [[40, 27], [60, 41], [96, 65]][(options.scale ?? 2) - 1];
  const dx = 24 / nx, count = nx * nz;
  const cut = Math.round(nx * 0.3), probe = Math.round(nx * 0.84);
  const rig = instrument(b, nx, nz, dx, cut * dx - 12, (probe + 0.5) * dx - 12);
  const stiffness = (SPEED / dx) ** 2;
  const nodes = [], u = new Float32Array(count), acceleration = new Float32Array(count);
  const damping = new Float32Array(count), links = new Float32Array(nz);
  const rowZ = (row) => (row - (nz - 1) / 2) * dx;
  let frequency = 2.4, width = 1.6, separation = 6, single = false;
  let phase = 0, frame = 0, rms = 0;
  const history = new Array(721);
  let shown;
  function layout() {
    const slits = (single ? [0] : [-separation / 2, separation / 2])
      .map((z) => [z - width / 2, z + width / 2]);
    for (let row = 0; row < nz; row++) {
      const z = rowZ(row);
      // Partial coverage of a cell gives a proportional spring constant.
      links[row] = 0;
      for (const [lo, hi] of slits)
        links[row] += Math.max(0, Math.min(hi, z + dx / 2) - Math.max(lo, z - dx / 2)) / dx;
    }
    return { slits, frequency, width, separation: single ? 0 : separation };
  }
  let settings = layout();
  function display(state) {
    if (shown !== state) rig.showBarrier(state.slits);
    shown = state;
    rms = rig.sync(nodes, probe);
  }

  // Flux form of the scalar wave equation. Each internal spring contributes
  // equal and opposite forces. A sinusoidal ghost column drives the left edge.
  // The largest Courant number is 0.56 at 60 Hz, below 1/sqrt(2).
  function forces() {
    acceleration.fill(0);
    const source = 0.32 * Math.sin(phase);
    for (let row = 0, i = 0; row < nz; row++) {
      acceleration[i] += stiffness * (source - u[i]);
      for (let x = 0; x < nx; x++, i++) {
        if (x) {
          const f = stiffness * (u[i] - u[i - 1]) * (x === cut ? links[row] : 1);
          acceleration[i - 1] += f;
          acceleration[i] -= f;
        }
        if (row) {
          const f = stiffness * (u[i] - u[i - nx]);
          acceleration[i - nx] += f;
          acceleration[i] -= f;
        }
      }
    }
  }
  // Quadratic damping layers at the ends and lateral edges reduce reflections.
  for (let i = 0; i < count; i++) {
    const x = i % nx, row = Math.floor(i / nx);
    const side = Math.min(row, nz - 1 - row) * dx;
    damping[i] = 0.16 + 10 * Math.max(0, 1 - side / 2.5) ** 2
      + 26 * Math.max(0, 1 - (nx - 1 - x) * dx / 3) ** 2 + 8 * Math.max(0, 1 - x * dx / 2) ** 2;
  }
  // Seed a developed wave at t=0 by marching the contact-free lattice from
  // rest for four seconds. Thereafter only PhysX integrates the oscillators.
  function initialState() {
    const v = new Float32Array(count);
    u.fill(0);
    for (let step = -240; step < 0; step++) {
      phase = TAU * frequency * step / 60;
      forces();
      for (let i = 0; i < count; i++) {
        v[i] = (v[i] + acceleration[i] / 60) * (1 - damping[i] / 60);
        u[i] += v[i] / 60;
      }
    }
    phase = 0;
    return v;
  }
  const v = initialState();
  const lock = P.PxRigidDynamicLockFlagEnum;
  const flags = new P.PxRigidDynamicLockFlags(lock.eLOCK_LINEAR_X | lock.eLOCK_LINEAR_Z |
    lock.eLOCK_ANGULAR_X | lock.eLOCK_ANGULAR_Y | lock.eLOCK_ANGULAR_Z);
  for (let i = 0; i < count; i++) {
    const x = i % nx, row = Math.floor(i / nx);
    const node = b.createDynamicActor({
      type: 'sphere', dims: [0.38 * dx], visual: false, mass: 1, color: 0x16c9ff,
      label: 'Wave_' + x + '_' + row, linearDamping: damping[i],
      pos: [(x + 0.5) * dx - 12, LEVEL + u[i], rowZ(row)],
    });
    node.actor.setActorFlag(P.PxActorFlagEnum.eDISABLE_GRAVITY, true);
    node.actor.setRigidDynamicLockFlags(flags);
    node.actor.setMaxLinearVelocity(20);
    node.actor.setLinearVelocity(b.scratchVec(0, v[i], 0));
    nodes.push(node);
  }
  P.destroy(flags);

  function update() {
    settings = layout();
    if (!frame) {
      // Setup links and resets must seed the requested incident frequency.
      const velocity = initialState();
      nodes.forEach(({ actor, mesh }, i) => {
        mesh.position.y = LEVEL + u[i];
        actor.setGlobalPose(b.scratchPose(mesh.position.x, mesh.position.y, mesh.position.z));
        actor.setLinearVelocity(b.scratchVec(0, velocity[i], 0));
      });
    }
    history[frame % history.length] = settings;
    display(settings);
  }
  controls.target.set(-0.4, 1.4, 1.2);
  const fit = Math.max(1, Math.min(1.18, 1.3 / camera.aspect));
  camera.position.set(8.4, 26.8, 21.8).multiplyScalar(fit).add(controls.target);
  controls.update();
  history[0] = settings;
  display(settings);
  return {
    id: 'diffraction',
    controls: [
      {
        label: ['波源频率', 'Drive frequency'], min: 1.2, max: 3.6, step: 0.1, value: frequency, unit: ' Hz',
        onInput(value) { frequency = value; update(); },
      },
      {
        label: ['缝宽', 'Slit width'], min: 0, max: 3.2, step: 0.2, value: width, unit: ' m',
        onInput(value) { width = value; update(); },
      },
      {
        label: ['双缝间距', 'Slit spacing'], min: 3.6, max: 9, step: 0.2, value: separation, unit: ' m',
        onInput(value) { separation = value; update(); },
      },
      {
        label: ['切换单缝 / 双缝', 'Single / double slit'],
        onClick() { single = !single; update(); },
      },
    ],
    onBeforeStep(dt) {
      for (let i = 0; i < count; i++) u[i] = nodes[i].actor.getGlobalPose().get_p().get_y() - LEVEL;
      forces();
      // Kick at the start of the step so TGS does not spread the sampled
      // spring force over its substeps and feed energy into short waves.
      for (let i = 0; i < count; i++) {
        const actor = nodes[i].actor;
        actor.setLinearVelocity(b.scratchVec(0, actor.getLinearVelocity().get_y() + dt * acceleration[i], 0));
      }
      phase = (phase + TAU * frequency * dt) % TAU;
      history[++frame % history.length] = settings;
    },
    onAfterSync() { display(settings); },
    onReplay(time) { display(history[Math.round(time * 60) % history.length]); },
    metrics() {
      return {
        drive_hz: shown.frequency, nominal_wavelength_m: SPEED / shown.frequency,
        slit_count: shown.width ? shown.slits.length : 0, slit_width_m: shown.width,
        slit_spacing_m: shown.separation, detector_rms_m: rms,
      };
    },
    readout(lang) {
      const mode = !shown.width ? ['全闭', 'Closed'] : shown.slits.length === 1 ? ['单缝', 'Single'] : ['双缝', 'Double'];
      return mode[lang === 'zh' ? 0 : 1] + ' · λ₀ ' + (SPEED / shown.frequency).toFixed(2)
        + ' m · RMS ' + (rms * 100).toFixed(1) + ' cm';
    },
  };
}
