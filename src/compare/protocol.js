// One coordinate system for every adapter. Dynamic bodies precede the floor.
// Positions are centres in metres, size is given by half extents, +Y is up.
export const GRAVITY = 9.81;
export const STRIDE = 7; // x, y, z, qx, qy, qz, qw
export const cases = ['flight', 'bounce', 'collision', 'stack'];
export const defaults = { hz: 60, count: 48, trials: 5 };
export const options = { hz: [60, 120], count: [24, 48, 96, 192], trials: [3, 5, 9] };

export function settings(input = {}) {
  return Object.fromEntries(Object.entries(options).map(([key, choices]) =>
    [key, choices.includes(+input[key]) ? +input[key] : defaults[key]]));
}

export function scene(id, dimension, config) {
  const { hz, count } = settings(config);
  const bodies = [];
  const body = (x, y, vx = 0, vy = 0, z = 0) => {
    const ball = id !== 'stack';
    const volume = dimension === 3 ? Math.PI / 6 : Math.PI / 4;
    bodies.push({ x, y, z, vx, vy, hx: 0.5, hy: 0.5, hz: 0.5, ball, mass: 1, density: ball ? 1 / volume : 1 });
  };
  const floor = () => bodies.push({
    x: 0, y: -0.5, z: 0, vx: 0, vy: 0, hx: 32, hy: 0.5, hz: 32, ball: false, mass: 0, density: 0,
  });
  let seconds = 3, restitution = 0, gravity = -GRAVITY, friction = 0;
  switch (id) {
    case 'flight':
      seconds = 1;
      body(-2.5, 4, 5, 2);
      break;
    case 'bounce':
      restitution = 0.7;
      body(0, 5);
      floor();
      break;
    case 'collision':
      seconds = 1.5;
      gravity = 0;
      restitution = 0.8;
      body(-2, 1, 3);
      body(2, 1, -1);
      break;
    case 'stack': {
      friction = 0.5;
      // Six boxes per column. Mirror every other layer to break perfect symmetry.
      const depth = dimension === 3 ? (count >= 96 ? 4 : 2) : 1;
      const width = count / (6 * depth);
      for (let row = 0; row < 6; row++) {
        for (let k = 0; k < depth; k++) {
          for (let j = 0; j < width; j++) {
            const offset = (row % 2 ? 1 : -1) * 0.035;
            body((j - (width - 1) / 2) * 1.08 + offset, 1.6 + row * 1.12, 0, 0, (k - (depth - 1) / 2) * 1.08);
          }
        }
      }
      floor();
      break;
    }
    default: throw Error('Unknown scene ' + id);
  }
  return {
    id, dimension, bodies, gravity, restitution, friction, dt: 1 / hz, steps: seconds * hz,
    dynamic: bodies.filter(b => b.mass).length,
  };
}

export function quantile(samples, q) {
  const sorted = [...samples].sort((a, b) => a - b);
  const pos = (sorted.length - 1) * q;
  const i = Math.floor(pos);
  return sorted[i] + (sorted[Math.ceil(pos)] - sorted[i]) * (pos - i);
}

export function capture(create, spec) {
  const sim = create(spec);
  const { dynamic, steps } = spec;
  const frames = new Float64Array((steps + 1) * dynamic * STRIDE);
  try {
    let cursor = 0;
    for (let step = 0; step <= steps; step++) {
      if (step) sim.step();
      for (let i = 0; i < dynamic; i++) {
        let pose = sim.read(i);
        if (spec.dimension === 2 && pose.length === 3) {
          const [x, y, angle] = pose;
          pose = [x, y, 0, 0, 0, Math.sin(angle / 2), Math.cos(angle / 2)];
        }
        if (pose.length !== STRIDE || !pose.every(Number.isFinite)) throw Error('Invalid pose at step ' + step);
        if (!step) {
          const b = spec.bodies[i];
          if (Math.hypot(pose[0] - b.x, pose[1] - b.y, pose[2] - b.z) > 0.001) {
            throw Error('Initial pose mismatch for body ' + i);
          }
        }
        frames.set(pose, cursor);
        cursor += STRIDE;
      }
    }
    return frames;
  } finally {
    sim.dispose?.();
  }
}

// The recording is a separate, untimed run. Even frame 0 is read from the engine.
export function measures(spec, frames) {
  const { id, steps, dynamic, dt } = spec;
  const pos = (step, axis, i = 0) => frames[(step * dynamic + i) * STRIDE + axis];
  const x = (step, i) => pos(step, 0, i);
  const y = (step, i) => pos(step, 1, i);
  if (id === 'flight') {
    const error = Math.hypot(x(steps) - 2.5, y(steps) - (6 - GRAVITY / 2));
    return { endX: x(steps), endY: y(steps), flightErrorMm: error * 1000 };
  }
  if (id === 'bounce') {
    let low = 0;
    while (low < steps && y(low + 1) <= y(low)) low++;
    let high = low;
    while (high < steps && y(high + 1) >= y(high)) high++;
    const rebound = high > low && high < steps ? Math.max(0, y(high) - 0.5) : 0;
    return { lowY: y(low), lowTime: low * dt, reboundM: rebound, effectiveE: Math.sqrt(rebound / 4.5) };
  }
  if (id === 'collision') {
    // Finite differences over the final quarter second avoid engine-specific velocity conventions.
    const span = Math.round(0.25 / dt);
    const v = i => (x(steps, i) - x(steps - span, i)) / (span * dt);
    const a = v(0), b = v(1);
    return { postA: a, postB: b, momentumError: Math.abs(a + b - 2), relativeE: (b - a) / 4 };
  }
  let sum = 0, min = Infinity, max = -Infinity, escaped = 0, rms = 0;
  for (let i = 0; i < dynamic; i++) {
    const h = y(steps, i);
    sum += h;
    min = Math.min(min, h);
    max = Math.max(max, h);
    if (h < 0 || Math.abs(x(steps, i)) > 32 || Math.abs(pos(steps, 2, i)) > 32) escaped++;
    for (let axis = 0; axis < 3; axis++) rms += ((pos(steps, axis, i) - pos(steps - 1, axis, i)) / dt) ** 2;
  }
  return { meanY: sum / dynamic, minY: min, maxY: max, escaped, finalRmsSpeed: Math.sqrt(rms / dynamic) };
}

export function runSuite(create, { dimension, stackOnly }, config, report = () => {}, now = () => performance.now()) {
  const opts = settings(config);
  const frames = {}, metrics = {};
  for (const id of stackOnly ? ['stack'] : cases) {
    const spec = scene(id, dimension, opts);
    report(id);
    frames[id] = capture(create, spec);
    Object.assign(metrics, measures(spec, frames[id]));
  }
  const stack = scene('stack', dimension, opts);
  const totalsMs = [];
  // One more unrecorded warm-up, then time only step calls in fresh worlds.
  for (let round = 0; round <= opts.trials; round++) {
    report('timing', round);
    const sim = create(stack);
    try {
      const start = now();
      for (let step = 0; step < stack.steps; step++) sim.step();
      const elapsed = now() - start;
      if (round) totalsMs.push(elapsed);
      for (let i = 0; i < stack.dynamic; i++) {
        if (!sim.read(i).every(Number.isFinite)) throw Error('Non-finite timed result');
      }
    } finally {
      sim.dispose?.();
    }
  }
  const perStep = totalsMs.map(t => t / stack.steps);
  const timing = {
    steps: stack.steps, totalsMs, medianMs: quantile(perStep, 0.5),
    q1Ms: quantile(perStep, 0.25), q3Ms: quantile(perStep, 0.75),
  };
  return { metrics, timing, frames };
}
