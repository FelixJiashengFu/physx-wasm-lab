import { STRIDE } from './protocol.js';
import { frameSignal } from './results.js';

// Reference solutions for the three prescribed ball experiments. They have
// instantaneous contacts, no contact margin or damping, and constant e.
export function idealCentres(spec, t) {
  if (spec.id === 'stack') return null;
  const { bodies: [a, b], gravity, restitution: e } = spec;
  if (spec.id === 'flight') {
    return [[a.x + a.vx * t, a.y + a.vy * t + gravity * t * t / 2, a.z]];
  }
  if (spec.id === 'collision') {
    const speed = a.vx - b.vx;
    const contact = (b.x - a.x - a.hx - b.hx) / speed;
    const impulse = (1 + e) * speed / (1 / a.mass + 1 / b.mass);
    const after = Math.max(0, t - contact);
    return [[a.x + a.vx * t - impulse * after / a.mass, a.y, a.z],
      [b.x + b.vx * t + impulse * after / b.mass, b.y, b.z]];
  }

  const floor = b.y + b.hy + a.hy;
  const drop = Math.sqrt(2 * (a.y - floor) / -gravity);
  if (t <= drop) return [[a.x, a.y + gravity * t * t / 2, a.z]];

  // Each flight's half-duration shrinks by e. Handle the limiting rest
  // time explicitly, so a dissipative ball never bounces indefinitely.
  let dt = t - drop, half = e * drop;
  if (e < 1 && dt >= 2 * half / (1 - e)) return [[a.x, floor, a.z]];
  while (dt > 2 * half && half > 1e-12) {
    dt -= 2 * half;
    half *= e;
  }
  return [[a.x, floor + Math.max(0, -gravity * dt * (half - dt / 2)), a.z]];
}

function squared(a, i, b, j) {
  return (a[i] - b[j]) ** 2 + (a[i + 1] - b[j + 1]) ** 2 + (a[i + 2] - b[j + 2]) ** 2;
}

// Match by creation index. Compare centres, not rendered projections or
// quaternion components. Distances are in mm, body labels start at 1.
export function compareFrames(spec, a, b) {
  if (!a || !b) return null;
  const n = spec.dynamic, length = (spec.steps + 1) * n * STRIDE;
  if (a.length !== length || b.length !== length) throw Error('Incomplete recording');
  const rms = [], worst = [], body = [], errorA = [], errorB = [];
  let peak = 0;
  for (let k = 0; k <= spec.steps; k++) {
    const ideal = idealCentres(spec, k * spec.dt);
    let sum = 0, max = 0, index = 0, ea = 0, eb = 0;
    for (let j = 0; j < n; j++) {
      const i = (k * n + j) * STRIDE;
      const distance = squared(a, i, b, i);
      sum += distance;
      if (distance > max) { max = distance; index = j + 1; }
      if (ideal) {
        ea += squared(a, i, ideal[j], 0);
        eb += squared(b, i, ideal[j], 0);
      }
    }
    if (!Number.isFinite(sum + ea + eb)) throw Error('Invalid recording');
    rms.push(1000 * Math.sqrt(sum / n));
    worst.push(1000 * Math.sqrt(max));
    body.push(index);
    if (rms[k] > rms[peak]) peak = k;
    if (ideal) {
      errorA.push(1000 * Math.sqrt(ea / n));
      errorB.push(1000 * Math.sqrt(eb / n));
    }
  }
  return { rms, worst, body, peak, errorA, errorB,
    signals: [a, b].map(frames => frameSignal(frames, spec.id, n)) };
}

export const crossing = (data, toleranceMm) => data.rms.findIndex(value => value > toleranceMm);

export function traceCsv(spec, pair, data) {
  const signal = spec.id === 'stack' ? 'mean_y' : spec.id === 'collision' ? 'x2_minus_x1' : 'y';
  const lines = ['scene,dimension,engine_a,engine_b,bodies,hz,frame,time_s,a_' + signal + '_m,b_' + signal +
    '_m,rms_mm,max_mm,max_body_1based,a_vs_ideal_rms_mm,b_vs_ideal_rms_mm'];
  for (let k = 0; k <= spec.steps; k++) {
    lines.push([spec.id, spec.dimension, ...pair, spec.dynamic, 1 / spec.dt, k, k * spec.dt,
      data.signals[0][k], data.signals[1][k], data.rms[k], data.worst[k], data.body[k] || '',
      data.errorA[k], data.errorB[k]].join(','));
  }
  return lines.join('\r\n') + '\r\n';
}
