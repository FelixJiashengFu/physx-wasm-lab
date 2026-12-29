import { prediction, referenceCases } from './references.js';

export function referenceAt(run, x) {
  return prediction(run.scene, { ...run.values, [run.key]: x }, run.gravity);
}

function subtract(a, b) {
  if (a === undefined || b === undefined) return undefined;
  return Number.isFinite(a) && Number.isFinite(b) ? a - b : null;
}

function read(run, x, solver, hz) {
  return run.rows.find(row => row.x === x && row.solver === solver && row.hz === hz)?.y;
}

// Undefined is still pending, null is a completed trial without a reading.
// Never pair different solvers or different parameter values.
export function stepDifference(run, x, solver) {
  return subtract(read(run, x, solver, 120), read(run, x, solver, 60));
}

export function sweepSeries(run, mode) {
  const { points, solvers, rates } = run;
  const lines = [];
  const reference = points.map(x => referenceAt(run, x));
  for (const solver of solvers) {
    if (mode === 'step') {
      lines.push({ solver, label: solver, values: points.map(x => stepDifference(run, x, solver)) });
      continue;
    }
    for (const hz of rates) {
      const values = points.map((x, i) => {
        const y = read(run, x, solver, hz);
        return mode === 'residual' ? subtract(y, reference[i]) : y;
      });
      lines.push({ solver, hz, label: solver + ' ' + hz, values });
    }
  }
  if (mode === 'measured' && referenceCases.includes(run.scene)) {
    lines.push({ label: run.lang === 'zh' ? '理论' : 'Ideal', values: reference, ideal: true });
  }
  return lines;
}

export function sweepCsv(run) {
  const keys = Object.keys(run.values);
  const metric = run.metric[0];
  const lines = [['scene', 'solver', 'gravity_y_m_s2', 'default_position_iterations',
    'duration_s', 'default_static_friction', 'default_restitution', 'swept_key', ...keys, metric,
    'hz', 'steps', 'ideal_' + metric, 'measured_minus_ideal_' + metric, 'hz120_minus_60_' + metric].join(',')];
  for (const { solver, x, y, hz } of run.rows) {
    const ref = referenceAt(run, x);
    lines.push([run.scene, solver, run.gravity, run.iterations, run.duration, run.friction, run.restitution, run.key,
      ...keys.map(key => key === run.key ? x : run.values[key]), y, hz, run.duration * hz,
      ref, subtract(y, ref), hz === 120 ? stepDifference(run, x, solver) : null].join(','));
  }
  return lines.join('\r\n') + '\r\n';
}
