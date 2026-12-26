import * as THREE from 'three';
import { scales } from './scales.js';
import { housing, instances, memory } from './instruments.js';
import { seededRandom } from '../history.js';

const X = -11.5, Z = 4.5;
const masses = [1, 1.5, 2];
const colors = [0x2673ff, 0x00e2c4, 0xff8216];
const navy = 0x102542, steel = 0x49657f, ice = 0xd4e6fa;

function chamber(b) {
  const { block, assemble } = housing(b);
  block([28, 0.54, 16.5], [0, 0.33, -0.8], navy);
  block([27.6, 0.12, 16.2], [0, 0.66, -0.8], steel);
  block([26.9, 0.14, 15.6], [0, 0.79, -0.8], 0x132d4a);
  for (let x = -12; x <= 12; x++) block([0.014, 0.02, 12], [x, 0.86, -1.6], steel);
  for (let z = -7; z <= 4; z++) block([26, 0.02, 0.014], [0, 0.86, z], steel);
  for (const side of [-1, 1]) {
    block([0.56, 0.78, 16.1], [side * 13.6, 0.92, -0.8], ice);
    for (const z of [-7, -1, 5.2]) {
      block([0.9, 1.4, 2.9], [side * 13.65, 0.91, z], navy);
      for (let j = -3; j <= 3; j++) block([0.96, 1.42, 0.16], [side * 13.65, 0.95, z + j * 0.37], 0xd27532);
    }
  }
  block([26.7, 0.8, 0.55], [0, 1.04, -8.56], ice);
  // Slotted collector with metre marks and 20 cm subdivisions.
  block([24.2, 0.51, 2], [0.9, 1.11, 5.56], 0xabbfd2);
  block([24.2, 0.42, 0.54], [0.9, 1.56, 4.83], navy);
  for (let j = 1; j <= 122; j++) {
    const x = X + j * 0.2;
    block([0.12, 0.55, 0.43], [x, 1.74, 4.8], steel);
    block([0.054, 0.02, j % 5 ? 0.27 : 0.75], [x, 1.37, 5.68], j % 25 ? navy : 0xff5c00);
  }
  // Injector and concentric copper pole windings.
  block([2.05, 1.48, 2.9], [X, 1.55, 6.13], ice);
  block([1.63, 0.2, 2.85], [X, 2.36, 6.13], navy);
  for (let j = 0; j < 7; j++) block([1.28, 0.12, 0.12], [X, 2.47, 5.13 + 0.34 * j], 0x259afe);
  for (let j = 0; j < 3; j++) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.72, 0.1, 10, 36),
      new THREE.MeshStandardMaterial({ color: 0xff8d36, metalness: 0.44, roughness: 0.28 }),
    );
    ring.position.set(X, 1.89, Z - 0.28 * j);
    b.simGroup.add(ring);
  }
  assemble();
}

export function buildSpectrometer(b, camera, controls, options = {}) {
  chamber(b);
  const n = scales.spectrometer[(options.scale ?? 2) - 1];
  const random = options.random ?? seededRandom(12345);
  const particles = instances(b, new THREE.IcosahedronGeometry(0.086, 1), n);
  particles.castShadow = false;
  const ions = [];
  let field = 1.6, speed = 8, spread = 3, elapsed = 0;
  const readings = memory();
  const hits = [0, 0, 0], sums = [0, 0, 0];
  const rotation = masses.map(() => ({ cos: 1, sin: 0 }));
  const m = new THREE.Matrix4();
  const detectors = instances(b, new THREE.BoxGeometry(0.47, 0.12, 1.65), 3);
  colors.forEach((c, i) => detectors.setColorAt(i, new THREE.Color(c)));
  for (let i = 0; i < n; i++) {
    const band = i % 3;
    // Mark short packets in each stream to make their motion visible even at
    // high flux. Tracers follow the same velocity law as their neighbours.
    const phase = random();
    const tracer = (phase * 4) % 1 < 0.045;
    const entry = b.createDynamicActor({
      type: 'sphere', dims: [0.086], pos: [X, 1.9, Z], mass: masses[band],
      visual: false, queryOnly: true, color: tracer ? 0xfff9bf : colors[band], linearDamping: 0,
      label: 'Ion_' + masses[band] + '_' + (i + 1),
    });
    ions.push({
      entry, band, phase, delta: random() * 2 - 1,
      y: 1.62 + random() * 0.54 + (tracer ? 0.25 : 0), offset: (random() - 0.5) * 0.19,
    });
  }

  // Unit positive charge. Pre-fill a steady beam at random flight phases.
  // A half-step velocity offset centres each discrete chord on its arc.
  function inject(ion, angle, nextFrame = false) {
    const { entry, band, y, offset, delta } = ion;
    const v = speed * (1 + delta * spread / 100);
    const omega = field / masses[band], radius = v / omega;
    const x = X + offset + radius * (1 - Math.cos(angle));
    const z = Z - radius * Math.sin(angle);
    entry.actor.setGlobalPose(b.scratchPose(x, y, z), true);
    entry.mesh.position.set(x, y, z);
    entry.mesh.userData.trailFrom = Math.round(elapsed * 60) + Number(nextFrame);
    const a = angle - omega / 120;
    entry.actor.setLinearVelocity(b.scratchVec(v * Math.sin(a), 0, -v * Math.cos(a)), true);
  }
  function resetBeam(fraction) {
    hits.fill(0);
    sums.fill(0);
    for (const ion of ions) inject(ion, ion.phase * fraction * Math.PI);
    sync(elapsed);
  }
  function step(dt) {
    for (let j = 0; j < 3; j++) {
      const angle = dt * field / masses[j];
      rotation[j].cos = Math.cos(angle);
      rotation[j].sin = Math.sin(angle);
    }
    for (const ion of ions) {
      const { entry: { actor, mesh }, band } = ion;
      const { x, z, y } = mesh.position;
      if (z > Z || x < -13 || x > 13 || z < -8.6 || y < 1 || y > 3) {
        if (z > Z && x > X + 0.5 && x < 13 && y > 1 && y < 3) {
          sums[band] += x - X;
          hits[band]++;
        }
        inject(ion, 0, true);
      }
      // Rotate the live velocity instead of applying an Euler q v × B kick
      // that would spuriously increase kinetic energy. PhysX advances position.
      const v = actor.getLinearVelocity();
      const vx = v.get_x(), vz = v.get_z();
      const { cos, sin } = rotation[band];
      actor.setLinearVelocity(b.scratchVec(cos * vx - sin * vz, v.get_y(), sin * vx + cos * vz), true);
    }
  }
  function render() {
    for (let i = 0; i < n; i++) {
      const { mesh } = ions[i].entry;
      particles.setMatrixAt(i, m.makeTranslation(mesh.position));
      particles.setColorAt(i, mesh.material.color);
    }
    particles.instanceMatrix.needsUpdate = particles.instanceColor.needsUpdate = true;
    const { means } = readings.read();
    for (let i = 0; i < 3; i++) {
      detectors.setMatrixAt(i, m.makeTranslation(X + means[i], means[i] == null ? -2 : 2.06, 5.42));
    }
    detectors.instanceMatrix.needsUpdate = true;
  }
  function sync(time = elapsed) {
    elapsed = time;
    readings.record(time, {
      count: hits[0] + hits[1] + hits[2],
      means: sums.map((sum, j) => hits[j] ? sum / hits[j] : null),
    });
    render();
  }
  resetBeam(1);
  camera.position.set(5.8, 33, 26);
  controls.target.set(0, 1.1, -0.4);
  controls.update();
  return {
    id: 'spectrometer',
    controls: [
      { label: ['磁场强度', 'Field'], min: 1.6, max: 3.2, step: 0.1, value: field, unit: ' T',
        onInput(v) { field = v; resetBeam(1); } },
      { label: ['注入速率', 'Beam speed'], min: 4, max: 9, step: 0.1, value: speed, unit: ' m/s',
        onInput(v) { speed = v; resetBeam(1); } },
      { label: ['速率展宽 ±', 'Speed spread ±'], min: 0, max: 8, step: 1, value: spread, unit: '%',
        onInput(v) { spread = v; resetBeam(1); } },
      { label: ['发射离子脉冲', 'Pulse beam'], onClick() { resetBeam(0.13); } },
    ],
    onBeforeStep: step,
    onAfterSync: sync,
    onReplay(time) { readings.seek(time); render(); },
    metrics() {
      const { count, means } = readings.read();
      return { hits: count, blue_m: means[0], teal_m: means[1], orange_m: means[2], field_T: field, beam_m_s: speed };
    },
    readout(lang) {
      const { count, means } = readings.read();
      return (lang === 'zh' ? '命中 ' : 'Hits ') + count + '  ·  ' +
        means.map(v => v == null ? '—' : v.toFixed(2)).join(' / ') + ' m';
    },
  };
}
