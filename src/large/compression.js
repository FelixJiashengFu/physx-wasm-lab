import * as THREE from 'three';
import { seededRandom } from '../history.js';

const LEFT = -11, STROKE = 18, SIDE = 10, Y = 6.5, MASS = 0.05;
const NAVY = 0x122c52, BLUE = 0x0752df, ALLOY = 0xadc8e5, ORANGE = 0xff620c;

// A rectangular pressure vessel. Only the gas-facing surfaces participate in
// collisions. The moving seals and gauge pointers follow the piston mesh.
function buildVessel(b, material, update) {
  const { simGroup: frame, PhysX: P } = b;
  function part(parent, geometry, color, x, y, z) {
    const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
      color, roughness: 0.32, metalness: color === ALLOY ? 0.63 : 0.2,
    }));
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }
  function box(parent, color, x, y, z, w, h, d) {
    return part(parent, new THREE.BoxGeometry(w, h, d), color, x, y, z);
  }
  function axial(parent, color, x, y, z, radius, length) {
    const shape = new THREE.CylinderGeometry(radius, radius, length, 32).rotateZ(Math.PI / 2);
    return part(parent, shape, color, x, y, z);
  }
  // Overlap collision boxes at the corners and thicken their outer faces.
  // Otherwise fast spheres can round an exposed edge in one 1/60 s step.
  // The inner face stays exactly aligned with the visible chamber.
  function seal(body, size, outward) {
    const shape = P.SupportFunctions.prototype.PxActor_getShape(body, 0);
    const half = size.map((d, i) => d / 2 + (outward[i] ? 0.5 : 0.8));
    const geometry = new P.PxBoxGeometry(...half);
    shape.setGeometry(geometry);
    shape.setLocalPose(b.scratchPose(...outward.map((v) => v * 0.5)));
    P.destroy(geometry);
    return shape;
  }
  function wall(size, pos, outward, glass = false) {
    const body = b.createStaticBox(size, pos, [0, 0, 0], 0xd1e6ff, { material, invisible: glass });
    const shape = seal(body, size, outward);
    if (!glass) return;
    // Probes and grabs can reach the molecules through the inspection windows.
    shape.setFlag(P.PxShapeFlagEnum.eSCENE_QUERY_SHAPE, false);
    const pane = box(frame, 0x4ba1ef, ...pos, ...size);
    Object.assign(pane.material, { opacity: 0.09, transparent: true, depthWrite: false });
    pane.castShadow = pane.receiveShadow = false;
  }
  wall([0.5, 11, 11], [LEFT - 0.25, Y, 0], [-1, 0, 0]);
  wall([19, 0.5, 11], [-2, 1.25, 0], [0, -1, 0]);
  wall([19, 0.5, 11], [-2, 11.75, 0], [0, 1, 0], true);
  const plate = [0.5, SIDE, SIDE];
  const piston = b.createKinematicBox(plate, [7.25, Y, 0], ORANGE, update);
  seal(piston.actor, plate, [1, 0, 0]);
  piston.label = 'Piston';
  piston.mesh.material.metalness = 0.14;

  for (const side of [-1, 1]) {
    wall([19, SIDE, 0.5], [-2, Y, 5.25 * side], [0, 0, side], true);
    const z = 5.4 * side;
    box(frame, NAVY, -2, 1, z, 19.4, 1.1, 0.42);
    box(frame, NAVY, -2, 11.76, z, 19.4, 0.32, 0.4);
    for (const x of [-11.25, 7.45]) {
      box(frame, NAVY, x, Y, z, 0.46, 10.7, 0.5);
      for (const y of [1.15, 11.72]) {
        box(frame, BLUE, x, y, z, 0.9, 0.88, 0.69);
        box(frame, ALLOY, x, y, z + side * 0.35, 0.32, 0.32, 0.05);
      }
      box(frame, NAVY, x, 0.27, z, 1.52, 0.52, 1.31);
    }
    for (let i = 0; i <= 40; i++) {
      const h = i % 4 ? 0.21 : 0.51;
      box(frame, 0xf1fbff, LEFT + i * STROKE / 40, 1.5 - h / 2, z + 0.22 * side, 0.064, h, 0.04);
    }
    box(piston.mesh, ORANGE, -0.25, -5.11, z + side * 0.28, 0.16, 1.13, 0.09);
    box(piston.mesh, NAVY, 0.28, 0, 3.88 * side, 0.18, SIDE, 0.38);
    box(piston.mesh, ALLOY, 0.34, 0, 0, 0.17, 0.41, 9.83).rotation.x = side * 0.85;
  }
  // Four hydraulic rams and a fixed crosshead at the open end of the guides.
  box(frame, NAVY, 10.4, Y, 0, 0.93, 11.5, 1.27);
  box(frame, NAVY, 10.4, 0.53, 0, 1.9, 1.06, 8.2);
  const rams = [];
  for (const y of [-2.63, 2.63]) {
    box(frame, NAVY, 10.4, Y + y, 0, 0.96, 1.07, 5.3);
    for (const z of [-2.63, 2.63]) {
      axial(frame, BLUE, 9.61, Y + y, z, 0.97, 2.92);
      axial(frame, ALLOY, 8.19, Y + y, z, 1.02, 0.23);
      axial(frame, ORANGE, 11.13, Y + y, z, 0.74, 0.21);
      axial(piston.mesh, NAVY, 0.51, y, z, 0.89, 0.61);
      rams.push(axial(frame, ALLOY, 8, Y + y, z, 0.52, 1));
    }
  }
  return function fitRams() {
    const x = piston.mesh.position.x;
    for (const rod of rams) {
      rod.position.x = (x + 8.5) / 2;
      rod.scale.x = 8.5 - x;
    }
    return (x - 0.25 - LEFT) * SIDE * SIDE;
  };
}

export function buildCompression(b, camera, controls, options = {}) {
  const random = options.random ?? seededRandom(12345);
  const [nx, n, radius] = [[12, 7, 0.18], [20, 10, 0.145], [28, 16, 0.108]][(options.scale ?? 2) - 1];
  const count = nx * n * n;
  let fraction = 50, speed = 3, bath = 6, compressed = false, travel = STROKE;
  const material = b.physics.createMaterial(0, 0, 1);
  material.setRestitutionCombineMode(b.PhysX.PxCombineModeEnum.eMAX);
  material.setFrictionCombineMode(b.PhysX.PxCombineModeEnum.eMIN);
  const fitRams = buildVessel(b, material, (_, actor) => {
    const target = STROKE * (compressed ? fraction / 100 : 1);
    if (travel === target) return;
    travel += THREE.MathUtils.clamp(target - travel, -speed / 60, speed / 60);
    actor.setKinematicTarget(b.scratchPose(LEFT + travel + 0.25, Y, 0));
  });

  const cloud = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(radius, 1),
    new THREE.MeshStandardMaterial({ roughness: 0.24, metalness: 0.11 }),
    count,
  );
  cloud.frustumCulled = false;
  cloud.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  b.simGroup.add(cloud);
  const molecules = [];
  const jitter = () => 0.25 + random() * 0.5;
  // Three independent normal components give a thermal speed distribution.
  const normal = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
  for (let i = 0; i < count; i++) {
    const entry = b.createDynamicActor({
      type: 'sphere', dims: [radius], visual: false, mass: MASS, material,
      linearDamping: 0, color: BLUE, label: 'Gas_' + (i + 1),
      pos: [
        LEFT + STROKE * ((i % nx) + jitter()) / nx,
        Y - SIDE / 2 + SIDE * ((Math.floor(i / nx) % n) + jitter()) / n,
        SIDE * ((Math.floor(i / (nx * n)) + jitter()) / n - 0.5),
      ],
    });
    entry.actor.setLinearVelocity(b.scratchVec(normal(), normal(), normal()), true);
    entry.actor.setSleepThreshold(0);
    entry.actor.setMaxLinearVelocity(20); // less than one wall thickness per fixed step
    molecules.push(entry);
  }
  material.release();

  const colors = [0x102d99, 0x0653ed, 0x00adec, 0xff9207, 0xff4211].map((c) => new THREE.Color(c));
  const matrix = new THREE.Matrix4();
  // Retain one speed class per particle with the same window as PoseHistory.
  const history = new Float64Array(12 * 60 + 1);
  const bands = new Uint8Array(history.length * count);
  let volume, rms;
  function drawCloud(time = 0, replay = false) {
    const slot = Math.round(time * 60) % history.length;
    if (!replay) history[slot] = sample(slot).thermal;
    rms = history[slot];
    volume = fitRams();
    for (let i = 0; i < count; i++) {
      cloud.setMatrixAt(i, matrix.setPosition(molecules[i].mesh.position));
      cloud.setColorAt(i, colors[bands[slot * count + i]]);
    }
    cloud.instanceMatrix.needsUpdate = true;
    cloud.instanceColor.needsUpdate = true;
  }
  function sample(slot) {
    let sx = 0, sy = 0, sz = 0, squares = 0;
    for (let i = 0; i < count; i++) {
      const v = molecules[i].actor.getLinearVelocity();
      const x = v.get_x(), y = v.get_y(), z = v.get_z();
      sx += x;
      sy += y;
      sz += z;
      const vv = x * x + y * y + z * z;
      squares += vv;
      if (slot !== undefined) bands[slot * count + i] = vv < 9 ? 0 : vv < 25 ? 1 : vv < 49 ? 2 : vv < 81 ? 3 : 4;
    }
    // Remove bulk translational drift before estimating the kinetic pressure.
    const variance = squares / count - (sx * sx + sy * sy + sz * sz) / (count * count);
    return { mx: sx / count, my: sy / count, mz: sz / count, thermal: Math.sqrt(Math.max(0, variance)) };
  }
  function thermalize(initial) {
    const { mx, my, mz, thermal } = sample();
    if (thermal < 1e-6) return;
    const ratio = bath / thermal;
    const factor = initial ? ratio : Math.sqrt(1 + 0.2 * (ratio * ratio - 1));
    // Remove the initial bias, then preserve bulk motion at every subsequent update.
    const keep = initial ? 0 : 1;
    for (const { actor } of molecules) {
      const v = actor.getLinearVelocity();
      actor.setLinearVelocity(b.scratchVec(
        mx * keep + (v.get_x() - mx) * factor,
        my * keep + (v.get_y() - my) * factor,
        mz * keep + (v.get_z() - mz) * factor,
      ), true);
    }
  }
  function metrics() {
    return { volume_m3: volume, thermal_rms_m_s: rms, kinetic_pressure_pa: MASS * count * rms * rms / (3 * volume) };
  }
  thermalize(true);
  drawCloud();
  camera.position.set(14, 17, 29);
  controls.target.set(-0.5, 6, 0);
  controls.update();
  return {
    id: 'compression',
    controls: [
      { label: ['压缩后体积', 'Target volume'], min: 35, max: 85, step: 5, value: fraction, unit: '%',
        onInput(v) { fraction = v; } },
      { label: ['活塞速度', 'Piston speed'], min: 0.5, max: 5, step: 0.5, value: speed, unit: ' m/s',
        onInput(v) { speed = v; } },
      { label: ['热浴均方根速率', 'Bath RMS speed'], min: 2, max: 10, step: 0.5, value: bath, unit: ' m/s',
        onInput(v) { bath = v; } },
      { label: ['压缩 / 膨胀', 'Compress / expand'], onClick() { compressed = !compressed; } },
    ],
    onBeforeStep(dt, time) {
      // Weak thermal bath every 0.1 s. Relax the velocity variance over 0.5 s
      // without scaling the mean velocity or prescribing individual trajectories.
      if (Math.round(time / dt) % 6 === 0) thermalize(false);
    },
    onAfterSync: drawCloud,
    onReplay(time) {
      drawCloud(time, true);
    },
    metrics,
    readout(lang) {
      const pressure = metrics().kinetic_pressure_pa.toFixed(2);
      return 'V ' + volume.toFixed(0) + ' m³  ·  ' + (lang === 'zh' ? '热速 ' : 'RMS ') +
        rms.toFixed(2) + ' m/s  ·  Pₖ ' + pressure + ' Pa';
    },
  };
}
