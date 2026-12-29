import { vectors } from './runtime.js';

// One length unit = 10 kpc, one mass unit = 10^11 nominal solar masses.
// With G = 1, the time unit is sqrt(L^3 / GM). See docs/warp.md.
export const MYR = Math.sqrt((3.08567758e20) ** 3 / 1.3271244e31) / 3.15576e13;
export const DT = 1 / 120, PASSAGE = 360, END = 960, SAMPLE = 6;
export const counts = [4096, 16384, 32768, 65536];
export const refinements = [1, 2, 4];
export const defaults = { stars: 32768, peri: 14, ratio: 0.8, tilt: 25, substeps: 1 };
export const timeAt = frame => (frame - PASSAGE) * DT * MYR;

export function settings(input = {}) {
  const read = (key, min, max, step) => {
    const value = Number(input[key]);
    return String(input[key] ?? '').trim() !== '' && Number.isFinite(value) && value >= min && value <= max
      ? Math.round(value * step) / step : defaults[key];
  };
  return {
    stars: counts.includes(+input.stars) ? +input.stars : defaults.stars,
    peri: read('peri', 8, 28, 1),
    ratio: read('ratio', 0.25, 1.5, 20),
    tilt: read('tilt', 0, 180, 1),
    substeps: refinements.includes(+input.substeps) ? +input.substeps : defaults.substeps,
  };
}

// Invert Barker's equation with D = tan(true anomaly / 2). The massive
// centres follow a Kepler parabola in XZ. Time zero is closest approach.
export function orbit({ peri, ratio }, frame) {
  const q = peri / 10, mu = 1 + ratio, t = (frame - PASSAGE) * DT;
  const d = 2 * Math.sinh(Math.asinh(1.5 * t * Math.sqrt(mu / (2 * q ** 3))) / 3);
  const x = q * (1 - d * d), z = 2 * q * d;
  const speed = Math.sqrt(2 * mu / q) / (1 + d * d);
  const a = -ratio / mu, b = 1 / mu;
  return {
    positions: [a * x, a * z, b * x, b * z],
    velocities: [-a * d * speed, a * speed, -b * d * speed, b * speed],
    separation: 10 * q * (1 + d * d),
  };
}

// Fraction outside a sphere of radius 15 kpc around the original centre.
// This is an instantaneous distance cut, not an escape-energy estimate.
function measure(x, frame, { positions, separation }) {
  let outerA = 0, outerB = 0;
  const split = x.length / 2;
  for (let i = 0; i < x.length; i += 3) {
    const j = i < split ? 0 : 2;
    const dx = x[i] - positions[j], y = x[i + 1], dz = x[i + 2] - positions[j + 1];
    if (dx * dx + y * y + dz * dz > 2.25) {
      if (j) outerB++;
      else outerA++;
    }
  }
  return { frame, timeMyr: timeAt(frame), separationKpc: separation,
    primaryPct: outerA * 300 / split, companionPct: outerB * 300 / split };
}

export function encounter(wasm, input, { checkpoints = true } = {}) {
  const config = settings(input);
  const { stars, ratio, tilt, substeps } = config;
  if (stars > wasm.maxStars()) throw Error('Warp particle limit exceeded');
  const x = vectors(wasm, 'positions', stars), v = vectors(wasm, 'velocities', stars);
  // The physical clock and sampling grid are independent of refinement.
  // Evaluate the prescribed centres at each substep, never interpolate a
  // chord between outer frames during closest passage.
  const centres = Array.from({ length: END * substeps + 1 }, (_, i) => orbit(config, i / substeps));
  const path = substeps === 1 ? centres : centres.filter((_, i) => i % substeps === 0);
  const h = DT / substeps;
  const snapshots = [], samples = [];
  let frame = 0;
  wasm.seed(stars, ratio, tilt * Math.PI / 180, ...path[0].positions, ...path[0].velocities);
  function record() {
    if (frame % SAMPLE === 0) samples[frame / SAMPLE] = measure(x, frame, path[frame]);
    if (checkpoints && frame % 120 === 0) snapshots[frame / 120] ??= { x: x.slice(), v: v.slice() };
  }
  record();
  // A seek has a bounded work budget per call. Let the page draw and handle
  // cancellation between batches. Checkpoints include velocities for exact replay.
  function move(target, budget = END) {
    if (!Number.isInteger(target) || target < 0 || target > END) throw RangeError('Invalid frame');
    if (!checkpoints && target < frame) throw RangeError('Cannot rewind a forward-only run');
    const index = Math.min(Math.floor(target / 120), snapshots.length - 1);
    if (target < frame || index * 120 > frame) {
      x.set(snapshots[index].x);
      v.set(snapshots[index].v);
      frame = index * 120;
    }
    const until = Math.min(target, frame + budget);
    while (frame < until) {
      const start = frame * substeps;
      for (let i = start; i < start + substeps; i++) {
        wasm.tide(stars, ratio, h, ...centres[i].positions, ...centres[i + 1].positions);
      }
      frame++;
      record();
    }
    return frame === target;
  }
  return {
    config, path, x, v, samples, move,
    get frame() { return frame; },
    get metric() { return frame % SAMPLE ? measure(x, frame, path[frame]) : samples[frame / SAMPLE]; },
  };
}

export function csv(model) {
  const { stars, peri, ratio, tilt, substeps } = model.config;
  // Preserve the original single-run CSV at the default rate.
  const extra = substeps === 1 ? [] : [substeps, DT * MYR / substeps];
  const header = 'frame,time_Myr,separation_kpc,primary_outside_15kpc_pct,companion_outside_15kpc_pct,stars,peri_kpc,mass_ratio,tilt_deg' +
    (extra.length ? ',substeps,step_Myr' : '');
  const rows = model.samples.slice(0, Math.floor(model.frame / SAMPLE) + 1);
  if (model.frame % SAMPLE) rows.push(model.metric);
  return [header, ...rows.map(m => [m.frame, m.timeMyr, m.separationKpc, m.primaryPct, m.companionPct,
    stars, peri, ratio, tilt, ...extra].join(','))].join('\r\n') + '\r\n';
}
