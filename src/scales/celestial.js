import * as THREE from 'three';
import { memory } from '../large/instruments.js';
import { frame, globe, spacecraft, circle, path, beacon, trail } from './celestial-art.js';

// JPL DE440 and JUP365 GM values, converted to the local length/time units.
// https://ssd.jpl.nasa.gov/astro_par.html  https://ssd.jpl.nasa.gov/sats/phys_par/
const SUN = (1.3271244004127942e20 * 2e6 ** 2) / 14959787070 ** 3;
const EARTH = (398600.435507 * 2000 ** 2) / 2000 ** 3;
const JUPITER = (126686531.9 * 10000 ** 2) / 100000 ** 3;
const GOLD = 0xffbf45,
  BLUE = 0x57c6ff,
  JADE = 0x45fddd;
const TAU = 2 * Math.PI;

function slider(label, value, min, max, step, unit) {
  return { label, value, min, max, step, unit, restart: true };
}

function body(b, label, mass, radius, x, z, vx, vz, color) {
  const entry = b.createDynamicActor({
    type: 'sphere',
    dims: [radius],
    pos: [x, 0, z],
    queryOnly: true,
    mass,
    color,
    label,
    linearDamping: 0,
  });
  entry.actor.setSleepThreshold(0);
  entry.actor.setLinearVelocity(b.scratchVec(vx, 0, vz), true);
  entry.mesh.castShadow = false;
  entry.mesh.material.visible = false;
  return entry;
}

// Velocity Verlet in kick / drift / kick form. PhysX performs the drift.
// Only close encounters inside the body use a linear force (uniform sphere).
function kick(b, entry, relative, mu, minRadius, dt) {
  const f = (-0.5 * dt * mu) / Math.max(relative.length(), minRadius) ** 3;
  const v = entry.actor.getLinearVelocity();
  entry.actor.setLinearVelocity(
    b.scratchVec(v.get_x() + f * relative.x, v.get_y() + f * relative.y, v.get_z() + f * relative.z),
    true,
  );
}
function potential(radius, mu, min) {
  return radius >= min ? -mu / radius : (-mu * (3 - (radius / min) ** 2)) / (2 * min);
}

// Scrubbing changes only presentation. The live callback can be called again
// on return from playback, so a pending half kick must never be applied twice.
function experiment({ id, controls, pull, measure, readout, trails, extraPotential, before, render }) {
  const history = memory();
  let pending = 0;
  let cycle = 0;
  function update(time = 0) {
    if (pending) pull(pending);
    pending = 0;
    history.record(time, measure(time));
    for (const draw of trails) draw(time, cycle);
    render?.(time, history.read());
  }
  update();
  return {
    id,
    controls,
    extraPotential,
    metrics: history.read,
    readout(lang) {
      return readout(history.read(), lang === 'zh');
    },
    onBeforeStep(dt, time) {
      if (before?.(time)) cycle++;
      pending = dt;
      pull(dt);
    },
    onAfterSync: update,
    onReplay(time) {
      history.seek(time);
      for (const draw of trails) draw(time);
      render?.(time, history.read());
    },
  };
}

function binary(b, camera, controls, { trial = [] } = {}) {
  const mass = trial[0] ?? 0.55;
  const separation = trial[1] ?? 1.1;
  const distance = separation * 10;
  const omega = Math.sqrt((SUN * (1 + mass)) / distance ** 3);
  const x2 = distance / (1 + mass),
    x1 = -mass * x2;
  // Keep the enlarged star icons clear of the barycentre on tight orbits.
  const r1 = Math.min(1.35, -x1 * 0.7),
    r2 = Math.min(1.1 * Math.sqrt(mass), x2 * 0.7);
  const a = body(b, 'Primary', 1, r1, x1, 0, 0, x1 * omega, GOLD);
  const c = body(b, 'Companion', mass, r2, x2, 0, 0, x2 * omega, BLUE);
  globe(a.mesh, 'sun', r1);
  globe(c.mesh, 'companion', r2);
  circle(b.simGroup, -x1, GOLD, true);
  circle(b.simGroup, x2, BLUE, true);
  const center = beacon(b.simGroup, 0, 0, 0xffffff);
  const link = path(b.simGroup, (t) => [x1 + t * distance, 0], 0x4d638d, true);
  frame(camera, controls, Math.max(7, Math.max(-x1, x2) + 1.9));
  const p = a.mesh.position,
    q = c.mesh.position;
  const delta = new THREE.Vector3(),
    com = new THREE.Vector3();
  let lap = null,
    prevZ = 0,
    prevTime = 0;
  return experiment({
    id: 'binary',
    controls: [
      slider(['伴星质量', 'Companion mass'], mass, 0.25, 1.5, 0.05, ' M☉'),
      slider(['双星间距', 'Separation'], separation, 0.6, 1.5, 0.05, ' AU'),
    ],
    trails: [trail(b.simGroup, a.mesh, GOLD), trail(b.simGroup, c.mesh, BLUE)],
    pull(dt) {
      delta.subVectors(p, q);
      kick(b, a, delta, SUN * mass, 0.3, dt);
      kick(b, c, delta.negate(), SUN, 0.3, dt);
    },
    extraPotential: () => mass * potential(p.distanceTo(q), SUN, 0.3),
    measure(time) {
      // Interpolate the first full relative orbit across the +X axis.
      delta.subVectors(q, p);
      if (lap === null && prevZ < 0 && delta.z >= 0 && delta.x > 0) {
        lap = prevTime - (prevZ * (time - prevTime)) / (delta.z - prevZ);
      }
      prevZ = delta.z;
      prevTime = time;
      com
        .copy(p)
        .addScaledVector(q, mass)
        .divideScalar(1 + mass);
      return {
        separation_au: delta.length() / 10,
        barycenter_error_au: com.length() / 10,
        prediction_days: ((TAU / omega) * 2e6) / 86400,
        first_orbit_days: lap === null ? null : (lap * 2e6) / 86400,
        mass_ratio: mass,
      };
    },
    render() {
      center.position
        .copy(p)
        .addScaledVector(q, mass)
        .divideScalar(1 + mass);
      const attr = link.geometry.getAttribute('position');
      for (let i = 0; i < attr.count; ++i)
        delta.lerpVectors(p, q, i / (attr.count - 1)).toArray(attr.array, i * 3);
      attr.needsUpdate = true;
    },
    readout(m, zh) {
      const period = m.first_orbit_days?.toFixed(1) ?? '—';
      return (
        (zh ? '周期 实测 / 理论 ' : 'Period obs / model ') +
        period +
        ' / ' +
        m.prediction_days.toFixed(1) +
        ' d'
      );
    },
  });
}

function transfer(b, camera, controls, { trial = [] } = {}) {
  const target = trial[0] ?? 18000;
  const fraction = trial[1] ?? 100;
  const r0 = 4,
    r1 = target / 2000,
    a = (r0 + r1) / 2,
    planetRadius = 6371 / 2000;
  const speed = Math.sqrt(EARTH * (2 / r0 - 1 / a));
  const dv1 = speed - Math.sqrt(EARTH / r0);
  const dv2 = ((Math.sqrt(EARTH / r1) - Math.sqrt(EARTH * (2 / r1 - 1 / a))) * fraction) / 100;
  const craft = body(b, 'Orbiter', 1, 0.48, -r0, 0, 0, speed, GOLD);
  spacecraft(craft.mesh).scale.setScalar(0.63);
  const earth = globe(b.simGroup, 'earth', planetRadius);
  circle(b.simGroup, r0, BLUE, true);
  circle(b.simGroup, r1, JADE);
  const minor = Math.sqrt(r0 * r1);
  path(
    b.simGroup,
    (t) => [(r1 - r0) / 2 - a * Math.cos(t * Math.PI), minor * Math.sin(t * Math.PI)],
    GOLD,
    true,
  );
  beacon(b.simGroup, r1, 0, JADE);
  frame(camera, controls, r1 + 1.1);
  const p = craft.mesh.position,
    { actor } = craft;
  let fired = false;
  return experiment({
    id: 'transfer',
    controls: [
      slider(['目标轨道半径', 'Target radius'], target, 12000, 24000, 1000, ' km'),
      slider(['第二次点火量', 'Second burn'], fraction, 0, 100, 5, '%'),
    ],
    trails: [trail(b.simGroup, craft.mesh, GOLD, 180)],
    before() {
      if (!fired && p.x > 0 && p.z <= 0) {
        const v = actor.getLinearVelocity();
        const f = dv2 / Math.max(Math.hypot(p.x, p.z), 1e-6);
        actor.setLinearVelocity(b.scratchVec(v.get_x() + p.z * f, v.get_y(), v.get_z() - p.x * f), true);
        fired = true;
      }
    },
    pull(dt) {
      kick(b, craft, p, EARTH, planetRadius, dt);
    },
    extraPotential: () => potential(p.length(), EARTH, planetRadius),
    render(time) {
      earth.rotation.y = -0.24 + (time * 2000 * TAU) / 86164;
    },
    measure() {
      return {
        radius_km: p.length() * 2000,
        target_km: target,
        speed_km_s: actor.getLinearVelocity().magnitude(),
        dv1_km_s: dv1,
        dv2_km_s: fired ? dv2 : 0,
        apoapsis_reached: Number(fired),
        predicted_transfer_s: Math.PI * Math.sqrt(a ** 3 / EARTH) * 2000,
      };
    },
    readout(m, zh) {
      const phase = m.apoapsis_reached ? (zh ? '过远地点' : 'Past apoapsis') : zh ? '转移中' : 'Transfer';
      return (
        phase + ' · ' + Math.round(m.radius_km) + ' km · Δv ' + (m.dv1_km_s + m.dv2_km_s).toFixed(2) + ' km/s'
      );
    },
  });
}

function flyby(b, camera, controls, { trial = [] } = {}) {
  const peri = trial[0] ?? 250000;
  const side = trial[1] ?? 1;
  const excess = trial[2] ?? 18;
  // Jupiter at the focus. In local coordinates its heliocentric velocity
  // points towards -Z. Compare incoming/outgoing at the same radius.
  const vPlanet = 1.307,
    radius = 69911 / 100000,
    edge = 12,
    rp = peri / 1e5;
  const e = 1 + (rp * (excess / 10) ** 2) / JUPITER;
  const latus = rp * (1 + e),
    h = Math.sqrt(JUPITER * latus);
  const nu = Math.acos((latus / edge - 1) / e);
  const x0 = -edge * Math.sin(nu),
    z0 = side * edge * Math.cos(nu);
  const vx = (JUPITER * (e + Math.cos(nu))) / h,
    vz = (side * JUPITER * Math.sin(nu)) / h;
  const craft = body(b, 'Voyager', 1, 0.5, x0, z0, vx, vz, GOLD);
  spacecraft(craft.mesh).scale.setScalar(0.77);
  const jupiter = globe(b.simGroup, 'jupiter', radius);
  const p = craft.mesh.position,
    { actor } = craft;
  path(
    b.simGroup,
    (t) => {
      const angle = (2 * t - 1) * nu;
      const r = latus / (1 + e * Math.cos(angle));
      return [r * Math.sin(angle), side * r * Math.cos(angle)];
    },
    GOLD,
    true,
  );
  for (const x of [x0, -x0]) beacon(b.simGroup, x, z0, BLUE);
  // Reference rings at 0.5, 1 and 1.2 million km, plus Jupiter's velocity.
  for (const r of [5, 10, edge]) circle(b.simGroup, r, 0x395980, true);
  b.simGroup.add(
    new THREE.ArrowHelper(
      new THREE.Vector3(0, 0, -1),
      new THREE.Vector3(0, 0, -radius),
      2.2,
      JADE,
      0.45,
      0.28,
    ),
  );
  frame(camera, controls, 13);
  const incoming = Math.hypot(vx, vz - vPlanet) * 10;
  let lastDelta = null,
    passed = false,
    closest = edge,
    prevRadius = edge,
    previous = incoming;
  return experiment({
    id: 'flyby',
    controls: [
      slider(['近木点半径', 'Perijove radius'], peri, 150000, 450000, 25000, ' km'),
      slider(['飞掠侧 ±', 'Flyby side ±'], side, -1, 1, 2, ''),
      slider(['双曲线余速', 'Excess speed'], excess, 10, 25, 1, ' km/s'),
    ],
    trails: [trail(b.simGroup, craft.mesh, GOLD, 240)],
    before(time) {
      if (p.length() <= edge + 3) return false;
      actor.setGlobalPose(b.scratchPose(x0, 0, z0), true);
      actor.setLinearVelocity(b.scratchVec(vx, 0, vz), true);
      p.set(x0, 0, z0);
      craft.mesh.userData.trailFrom = Math.round(time * 60) + 1;
      closest = prevRadius = edge;
      previous = incoming;
      passed = false;
      return true;
    },
    pull(dt) {
      kick(b, craft, p, JUPITER, radius, dt);
    },
    extraPotential: () => potential(p.length(), JUPITER, radius),
    render(time) {
      jupiter.rotation.y = -0.24 + (time * 10000 * TAU) / 35730;
    },
    measure() {
      const r = p.length();
      const v = actor.getLinearVelocity();
      const solar = Math.hypot(v.get_x(), v.get_y(), v.get_z() - vPlanet) * 10;
      closest = Math.min(r, closest);
      // The initial WASM pose is rounded to float. Only accept a crossing
      // after the probe has actually travelled inside the reference sphere.
      if (!passed && closest < edge - 0.01 && prevRadius < edge && r >= edge) {
        lastDelta = previous + ((solar - previous) * (edge - prevRadius)) / (r - prevRadius) - incoming;
        passed = true;
      }
      prevRadius = r;
      previous = solar;
      return {
        range_km: r * 1e5,
        closest_km: closest * 1e5,
        jupiter_frame_km_s: v.magnitude() * 10,
        solar_frame_km_s: solar,
        entry_solar_km_s: incoming,
        last_speed_gain_km_s: lastDelta,
      };
    },
    readout(m, zh) {
      const gain = m.last_speed_gain_km_s;
      const result = gain === null ? '—' : (gain > 0 ? '+' : '') + gain.toFixed(2);
      return (
        (zh ? '日心速率 ' : 'Solar ') +
        m.solar_frame_km_s.toFixed(2) +
        ' km/s · ' +
        (zh ? '上次变化 ' : 'Last Δ ') +
        result +
        ' km/s'
      );
    },
  });
}

export const celestial = { binary, transfer, flyby };
