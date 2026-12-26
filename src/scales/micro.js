import * as THREE from 'three';
import { housing, instances, memory } from '../large/instruments.js';
import { seededRandom } from '../history.js';

// PhysX uses mm, mg and sqrt(0.001) s here. Acceleration retains its SI
// numerical value, while 1 velocity unit is 1 / SECOND millimetres per second.
const SECOND = Math.sqrt(0.001);
const NAVY = 0x152e53,
  STEEL = 0x738cad,
  SILVER = 0xd2e0ef;
const CYAN = 0x00c8cf,
  ORANGE = 0xff7512,
  BLUE = 0x175bfc,
  RED = 0xff4139;
const TAU = Math.PI * 2;

function part(b, geometry, color, pos, opacity = 1) {
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({
      color,
      metalness: 0.25,
      roughness: 0.29,
      opacity,
      transparent: opacity < 1,
      depthWrite: opacity === 1,
    }),
  );
  mesh.position.set(...pos);
  mesh.castShadow = mesh.receiveShadow = opacity === 1;
  b.simGroup.add(mesh);
  return mesh;
}

// Transparent walls still confine the beads but mustn't intercept the probe.
function glass(b, size, pos, yaw = 0) {
  const body = b.createStaticBox(size, pos, [0, yaw, 0], SILVER, { invisible: true });
  const shape = b.PhysX.SupportFunctions.prototype.PxActor_getShape(body, 0);
  shape.setFlag(b.PhysX.PxShapeFlagEnum.eSCENE_QUERY_SHAPE, false);
}

function aim(camera, controls, pos, height) {
  camera.position.set(...pos);
  controls.target.set(0, height, 0);
  controls.update();
}

// A fresh batch replaces the current sample. PoseHistory owns the subsequent
// motion; this helper stores only quantities not recoverable from poses.
function recorder(sample, paint = () => {}) {
  const data = memory();
  let now = 0;
  function sync(t = now) {
    now = t;
    data.record(t, sample());
    paint(data.read());
  }
  sync();
  return {
    metrics: data.read,
    onAfterSync: sync,
    onReplay(t) {
      data.seek(t);
      paint(data.read());
    },
  };
}

// Keep a single draw call for the dense arrays. Each sphere retains an
// independent collision shape, selectable mesh and recorded position.
function batch(b, entries) {
  const balls = instances(b, new THREE.SphereGeometry(1, 16, 12), entries.length);
  const transform = new THREE.Matrix4();
  return () => {
    for (let i = 0; i < entries.length; i++) {
      const { mesh, radius } = entries[i].entry;
      balls.setMatrixAt(i, transform.makeScale(radius, radius, radius).setPosition(mesh.position));
      balls.setColorAt(i, mesh.material.color);
    }
    balls.instanceMatrix.needsUpdate = balls.instanceColor.needsUpdate = true;
  };
}

function release(b, entries) {
  for (const {
    entry: { actor, mesh },
    start,
  } of entries) {
    actor.setGlobalPose(b.scratchPose(...start), true);
    actor.setLinearVelocity(b.scratchVec(0, 0, 0), true);
    actor.setAngularVelocity(b.scratchVec(0, 0, 0), true);
    mesh.position.set(...start);
    mesh.quaternion.identity();
  }
}

function sieve(b, camera, controls, options = {}) {
  const random = options.random ?? seededRandom(12345);
  const { block, assemble } = housing(b);
  const pitch = 1.08,
    half = 7 * pitch,
    level = 4.8;
  let [gap = 0.55, frequency = 70, amplitude = 0.2] = options.trial ?? [];
  let phase = 0;
  block([17.4, 0.56, 10.7], [0, 0.31, 0], NAVY);
  b.createStaticBox([16.4, 0.24, 9.9], [0, 0.71, 0], undefined, SILVER);
  for (const side of [-1, 1]) {
    glass(b, [0.32, 10, 9.6], [side * (half + 0.16), 5.65, 0]);
    glass(b, [15.6, 10, 0.32], [0, 5.65, side * 4.66]);
    part(b, new THREE.BoxGeometry(15.6, 9, 0.05), 0x57ccfa, [0, 5.4, side * 4.53], 0.075);
    block([16.5, 0.28, 0.38], [0, 9.91, side * 4.72], NAVY);
    block([16.3, 0.3, 0.26], [0, 1, side * 4.67], BLUE);
    block([0.28, 0.28, 9.8], [8.05 * side, 9.91, 0], NAVY);
    block([0.65, 1.3, 6.2], [8.08 * side, level, 0], BLUE);
    for (const end of [-1, 1]) {
      const x = side * 7.95,
        z = end * 4.65;
      block([0.38, 9.4, 0.38], [x, 5.2, z], STEEL);
      block([0.68, 1.16, 0.65], [x, level, z], ORANGE);
      block([0.64, 0.63, 0.64], [x, 9.75, z], BLUE);
      for (let i = 0; i < 9; i++) block([0.59, 0.105, 0.59], [x, 1.42 + 0.296 * i, z], NAVY);
    }
  }
  assemble();

  // Adjacent blades move together. The end blades overlap the walls throughout
  // the cycle to prevent grains bypassing the calibrated apertures.
  const blades = [];
  for (let i = -7; i <= 7; i++) {
    const blade = b.createKinematicBox(
      [pitch - gap, 0.28, 9.72],
      [i * pitch, level, 0],
      i % 2 ? STEEL : SILVER,
      () => {},
    );
    blades.push(blade);
    if (!i) {
      for (const side of [-1, 1]) {
        const rim = new THREE.Mesh(
          new THREE.BoxGeometry(15.74, 0.35, 0.25),
          new THREE.MeshStandardMaterial({ color: ORANGE }),
        );
        rim.position.z = side * 4.78;
        blade.mesh.add(rim);
      }
    }
  }
  const grains = [];
  const material = b.physics.createMaterial(0.32, 0.24, 0.18);
  for (let k = 0; k < 2; k++) {
    for (let j = 0; j < 8; j++) {
      for (let i = 0; i < 15; i++) {
        const fine = (i + j + k) % 2 === 0;
        const start = [
          i - 7 + 0.16 * (random() - 0.5),
          6.4 + k * 1.08 + random() * 0.13,
          (j - 3.5) * 1.06 + 0.16 * (random() - 0.5),
        ];
        const entry = b.createDynamicActor({
          type: 'sphere',
          dims: [fine ? 0.18 : 0.38],
          pos: start,
          density: 2.5,
          material,
          visual: false,
          color: fine ? CYAN : ORANGE,
          label: (fine ? 'Fine_' : 'Coarse_') + (grains.length + 1),
        });
        grains.push({ entry, start, fine });
      }
    }
  }
  material.release();
  const rec = recorder(
    () => {
      let small = 0,
        large = 0;
      for (const { entry, fine } of grains) {
        if (entry.mesh.position.y < level - 0.75) fine ? small++ : large++;
      }
      return {
        fine_below: small,
        coarse_below: large,
        gap_mm: gap,
        frequency_Hz: frequency,
        amplitude_mm: amplitude,
      };
    },
    batch(b, grains),
  );
  aim(camera, controls, [13, 16, 22], 4.8);
  return {
    ...rec,
    id: 'sieve',
    controls: [
      {
        label: ['筛缝宽度', 'Slot width'],
        min: 0.25,
        max: 0.95,
        step: 0.05,
        value: gap,
        unit: ' mm',
        restart: true,
      },
      {
        label: ['振动频率', 'Frequency'],
        min: 0,
        max: 100,
        step: 5,
        value: frequency,
        unit: ' Hz',
        onInput(v) {
          frequency = v;
          rec.onAfterSync();
        },
      },
      {
        label: ['竖直振幅', 'Amplitude'],
        min: 0,
        max: 0.3,
        step: 0.01,
        value: amplitude,
        unit: ' mm',
        onInput(v) {
          amplitude = v;
          rec.onAfterSync();
        },
      },
      {
        label: ['再投一批', 'Reload grains'],
        invalidatesHistory: true,
        onClick() {
          release(b, grains);
          rec.onAfterSync();
        },
      },
    ],
    onBeforeStep(dt) {
      phase = (phase + TAU * frequency * SECOND * dt) % TAU;
      const y = level + amplitude * Math.sin(phase);
      const x = amplitude * 0.52 * Math.sin(phase * 2);
      for (const { actor, basePos } of blades) actor.setKinematicTarget(b.scratchPose(basePos[0] + x, y, 0));
    },
    readout(lang) {
      const d = rec.metrics();
      return (
        (lang === 'zh' ? '筛下  青 ' : 'Passed  Cyan ') +
        d.fine_below +
        '/120  ·  ' +
        (lang === 'zh' ? '橙 ' : 'Orange ') +
        d.coarse_below +
        '/120'
      );
    },
  };
}

function settling(b, camera, controls, options = {}) {
  const { block, assemble } = housing(b);
  let [viscosity = 90, flow = 0] = options.trial ?? [];
  const diameters = [0.6, 0.9, 1.2],
    beads = [];
  const density = 3000; // kg/m³; test liquid 1000 kg/m³
  const colors = [BLUE, CYAN, ORANGE];
  block([17.3, 0.6, 6.3], [0, 0.36, 0], NAVY);
  block([17.1, 0.13, 6.1], [0, 0.72, 0], STEEL);
  for (const [i, diameter] of diameters.entries()) {
    const x = (i - 1) * 5.64;
    const cap = (r, y, h, color) => part(b, new THREE.CylinderGeometry(r, r, h, 64), color, [x, y, 0]);
    cap(2.63, 1.08, 0.6, NAVY);
    cap(2.61, 1.25, 0.16, colors[i]);
    cap(2.46, 1.42, 0.08, SILVER);
    cap(2.51, 12.68, 0.42, NAVY);
    cap(2.45, 12.96, 0.16, colors[i]);
    cap(2.14, 13.15, 0.24, SILVER);
    cap(0.52, 13.52, 0.5, NAVY);
    part(b, new THREE.CylinderGeometry(2.39, 2.39, 11, 64), 0x39adff, [x, 6.96, 0], 0.13);
    for (const y of [1.52, 12.36]) {
      part(b, new THREE.TorusGeometry(2.39, 0.055, 8, 64), 0x9de6ff, [x, y, 0]).rotation.x = Math.PI / 2;
    }
    glass(b, [4.91, 0.3, 4.91], [x, 1.31, 0]);
    glass(b, [4.91, 0.3, 4.91], [x, 12.61, 0]);
    for (let j = 0; j < 18; j++) {
      const a = (TAU * j) / 18;
      glass(b, [0.92, 11, 0.16], [x + Math.sin(a) * 2.44, 6.96, Math.cos(a) * 2.44], a);
    }
    for (let j = 0; j <= 20; j++) {
      const y = 1.96 + 0.5 * j;
      block([j % 2 ? 0.25 : 0.52, 0.045, 0.075], [x - 1.46, y, 1.93], STEEL);
    }
    for (let k = 0; k < 4; k++) {
      const a = ((k + 0.5) * TAU) / 4;
      const start = [x + 1.21 * Math.cos(a), 10.72 + 0.72 * Math.sin(a), 1.21 * Math.sin(a)];
      const entry = b.createDynamicActor({
        type: 'sphere',
        dims: [diameter / 2],
        density: density / 1000,
        pos: start,
        color: colors[i],
        linearDamping: 0,
        label: 'Bead_' + diameter + 'mm_' + (k + 1),
      });
      // Gravity, buoyancy and drag are integrated together below.
      entry.actor.setActorFlag(b.PhysX.PxActorFlagEnum.eDISABLE_GRAVITY, true);
      entry.actor.setSleepThreshold(0);
      beads.push({ entry, start, i, diameter });
    }
  }
  assemble();
  const rec = recorder(() => {
    const down = [0, 0, 0],
      heights = [0, 0, 0];
    for (const { entry, i } of beads) {
      down[i] -= entry.actor.getLinearVelocity().get_y() / (SECOND * 4);
      heights[i] += entry.mesh.position.y / 4;
    }
    return {
      viscosity_mPa_s: viscosity,
      upflow_mm_s: flow,
      blue_down_mm_s: down[0],
      cyan_down_mm_s: down[1],
      orange_down_mm_s: down[2],
      blue_y_mm: heights[0],
      cyan_y_mm: heights[1],
      orange_y_mm: heights[2],
    };
  });
  aim(camera, controls, [7, 11, 24], 6.9);
  return {
    ...rec,
    id: 'settling',
    controls: [
      {
        label: ['动力黏度', 'Viscosity'],
        min: 80,
        max: 240,
        step: 10,
        value: viscosity,
        unit: ' mPa·s',
        onInput(v) {
          viscosity = v;
          rec.onAfterSync();
        },
      },
      {
        label: ['向上流速', 'Upflow'],
        min: 0,
        max: 25,
        step: 0.5,
        value: flow,
        unit: ' mm/s',
        onInput(v) {
          flow = v;
          rec.onAfterSync();
        },
      },
      {
        label: ['重新释放', 'Release beads'],
        invalidatesHistory: true,
        onClick() {
          release(b, beads);
          rec.onAfterSync();
        },
      },
    ],
    onBeforeStep(dt) {
      // Closed-form Stokes relaxation in a prescribed uniform flow. No
      // wall corrections or fluid back-reaction. PhysX resolves contacts.
      for (const {
        entry: { actor },
        diameter,
      } of beads) {
        const tau = (density * (diameter / 1000) ** 2) / ((18 * viscosity) / 1000);
        const decay = Math.exp((-dt * SECOND) / tau);
        const terminal = flow * SECOND + (b.gravityY * (1 - 1000 / density) * tau) / SECOND;
        const v = actor.getLinearVelocity();
        actor.setLinearVelocity(
          b.scratchVec(v.get_x() * decay, terminal + (v.get_y() - terminal) * decay, v.get_z() * decay),
          true,
        );
      }
    },
    readout(lang) {
      const m = rec.metrics();
      return (
        (lang === 'zh' ? '向下 ' : 'Down ') +
        [m.blue_down_mm_s, m.cyan_down_mm_s, m.orange_down_mm_s].map((n) => n.toFixed(1)).join(' / ') +
        ' mm/s'
      );
    },
  };
}

function deflector(b, camera, controls, options = {}) {
  const { block, assemble } = housing(b);
  let [field = 16, speed = 260] = options.trial ?? [];
  const length = 16,
    radius = 0.13,
    y = 1.72;
  // Water at 1 mg/mm³. Signed charges are +1, 0 and -1 pC.
  const mass = (4 * Math.PI * radius ** 3) / 3;
  const bands = [RED, CYAN, BLUE];
  const drops = [],
    plates = [],
    indicators = [];
  block([21.7, 0.6, 13.5], [0, 0.32, 0], NAVY);
  block([21.4, 0.14, 13.2], [0, 0.68, 0], SILVER);
  block([16, 0.14, 11.6], [0, 0.82, 0], 0x122840);
  for (let i = -7; i <= 7; i++) block([0.025, 0.018, 10.95], [i, 0.9, 0], STEEL);
  for (let i = -5; i <= 5; i++) block([16, 0.018, 0.025], [0, 0.9, i], i ? STEEL : CYAN);
  for (const side of [-1, 1]) {
    plates.push(part(b, new THREE.BoxGeometry(16.5, 1.21, 0.52), BLUE, [0, 1.46, side * 5.95]));
    block([16.5, 0.29, 0.25], [0, 0.95, side * 6.35], NAVY);
    for (const x of [-7.2, -2.4, 2.4, 7.2]) {
      block([0.52, 1.29, 0.78], [x, 1.46, side * 5.95], STEEL);
      block([0.24, 0.05, 0.36], [x, 2.11, side * 5.95], SILVER);
    }
  }
  block([1.96, 2.34, 4.12], [-9.62, 1.86, 0], NAVY);
  block([1.83, 0.12, 3.97], [-9.62, 3.06, 0], STEEL);
  for (let i = 0; i < 3; i++) {
    block([1.18, 0.05, 0.27], [-9.62, 3.14, i - 1], bands[i]);
    const tube = new THREE.CylinderGeometry(0.21, 0.21, 0.86, 24).rotateZ(Math.PI / 2);
    part(b, tube, bands[i], [-8.37, y + (1 - i) * 0.44, 0]);
    indicators.push(part(b, new THREE.BoxGeometry(0.47, 0.37, 0.2), bands[i], [8.28, y + (1 - i) * 0.44, 0]));
  }
  block([1.88, 1.12, 11.4], [9.27, 1.26, 0], NAVY);
  for (let i = -22; i <= 22; i++) {
    block([i % 4 ? 0.43 : 1.03, 0.05, 0.064], [9, 1.83, i / 4], i % 4 ? STEEL : SILVER);
  }
  assemble();

  const perBand = 32;
  for (let i = 0; i < perBand * 3; i++) {
    const band = i % 3;
    const entry = b.createDynamicActor({
      type: 'sphere',
      dims: [radius],
      pos: [-8, y, 0],
      mass,
      color: bands[band],
      linearDamping: 0,
      queryOnly: true,
      visual: false,
      label: ['Positive_', 'Neutral_', 'Negative_'][band] + (1 + Math.floor(i / 3)),
    });
    drops.push({ entry, band, phase: (Math.floor(i / 3) + 0.5) / perBand });
  }
  const hits = [0, 0, 0],
    total = [0, 0, 0];
  const acceleration = (band) => ((1 - band) * field * 1e-9) / (mass * 1e-6);
  function inject({ entry: { actor, mesh }, band }, fraction, time) {
    const flight = (fraction * length) / (speed * SECOND);
    const a = acceleration(band);
    mesh.position.set(length * (fraction - 0.5), y + (1 - band) * 0.44, (a * flight ** 2) / 2);
    mesh.userData.trailFrom = Math.ceil(time * 60);
    actor.setGlobalPose(b.scratchPose(...mesh.position.toArray()), true);
    actor.setLinearVelocity(b.scratchVec(speed * SECOND, 0, a * flight), true);
  }
  function refill(time) {
    hits.fill(0);
    total.fill(0);
    for (const drop of drops) inject(drop, drop.phase, time);
  }
  let elapsed = 0;
  refill(0);
  const paintDrops = batch(b, drops);
  const rec = recorder(
    () => ({
      field_kV_m: field,
      injection_mm_s: speed,
      hits: hits[0] + hits[1] + hits[2],
      red_z_mm: hits[0] ? total[0] / hits[0] : null,
      cyan_z_mm: hits[1] ? total[1] / hits[1] : null,
      blue_z_mm: hits[2] ? total[2] / hits[2] : null,
    }),
    (d) => {
      paintDrops();
      const means = [d.red_z_mm, d.cyan_z_mm, d.blue_z_mm];
      indicators.forEach((marker, i) => {
        marker.visible = means[i] != null;
        marker.position.z = means[i] ?? 0;
      });
      plates.forEach((plate, i) => {
        plate.material.color.setHex(d.field_kV_m ? ((i ? -1 : 1) * d.field_kV_m > 0 ? RED : BLUE) : STEEL);
      });
    },
  );
  function reset() {
    refill(elapsed);
    rec.onAfterSync(elapsed);
  }
  aim(camera, controls, [3, 24, 15], 1.3);
  return {
    ...rec,
    id: 'deflector',
    controls: [
      {
        label: ['横向电场', 'Electric field'],
        min: -20,
        max: 20,
        step: 1,
        value: field,
        unit: ' kV/m',
        onInput(v) {
          field = v;
          reset();
        },
      },
      {
        label: ['入射速度', 'Injection speed'],
        min: 240,
        max: 440,
        step: 10,
        value: speed,
        unit: ' mm/s',
        onInput(v) {
          speed = v;
          reset();
        },
      },
      {
        label: ['发射一簇微滴', 'Pulse droplets'],
        onClick() {
          hits.fill(0);
          total.fill(0);
          for (const d of drops) inject(d, d.phase * 0.2, elapsed);
          rec.onAfterSync(elapsed);
        },
      },
    ],
    onBeforeStep(dt, time) {
      elapsed = time + dt;
      for (const d of drops) {
        const {
          entry: { actor },
          band,
        } = d;
        const p = actor.getGlobalPose().get_p();
        const x = p.get_x(),
          height = p.get_y(),
          z = p.get_z();
        const v = actor.getLinearVelocity();
        if (x >= length / 2 || x < -9 || Math.abs(z) > 5.6 || height < 0.9 || height > 3) {
          if (x >= length / 2 && Math.abs(z) <= 5.6 && v.get_x() > 0) {
            // Backtrack the fraction of one substep past the detector plane.
            const over = (x - length / 2) / v.get_x();
            total[band] += z - v.get_z() * over;
            hits[band]++;
          }
          inject(d, 0, time);
        }
        actor.addForce(b.scratchVec(0, 0, acceleration(band)), b.PhysX.PxForceModeEnum.eACCELERATION, true);
      }
    },
    readout(lang) {
      const d = rec.metrics();
      const z = [d.red_z_mm, d.cyan_z_mm, d.blue_z_mm].map((n) => (n == null ? '—' : n.toFixed(2)));
      return (lang === 'zh' ? '红 / 青 / 蓝  ' : 'R / C / B  ') + z.join(' / ') + ' mm';
    },
  };
}

export const micro = { sieve, settling, deflector };
