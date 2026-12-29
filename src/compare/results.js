import { profiles } from './catalog.js';
import { settings, cases, scene, STRIDE } from './protocol.js';

export function stackStatus(metrics) {
  // These are descriptive thresholds for this particular six-layer scene only.
  if (metrics.escaped) return 'escaped';
  if (metrics.minY < 0.35 || Math.abs(metrics.meanY - 3) > 0.3) return 'shifted';
  if (metrics.finalRmsSpeed > 0.5) return 'moving';
  return 'settled';
}

export function summary(row) {
  const { id, timing, metrics, error } = row;
  const { name, dimension, version, type } = profiles.find(p => p.id === id);
  const profile = { id, name, dimension, version, type };
  if (row.recordedAt) {
    profile.recordedAt = row.recordedAt;
    profile.retained = Boolean(row.retained);
  }
  return error ? { ...profile, error } : { ...profile, status: stackStatus(metrics), metrics, timing };
}

function csvCell(value) {
  const str = String(value ?? '');
  return /[,"\n\r]/.test(str) ? '"' + str.replaceAll('"', '""') + '"' : str;
}

export function csv({ rows, config }) {
  const fields = ['endX', 'endY', 'flightErrorMm', 'lowY', 'lowTime', 'reboundM', 'effectiveE',
    'postA', 'postB', 'relativeE', 'momentumError', 'meanY', 'minY', 'maxY', 'escaped', 'finalRmsSpeed'];
  const header = ['id', 'name', 'dimension', 'version', 'runtime', 'status', 'boxes', 'hz', 'trials',
    ...fields, 'steps', 'medianMs', 'q1Ms', 'q3Ms', ...Array.from({ length: config.trials }, (_, i) => 'totalMs' + (i + 1))];
  const dated = rows.some(row => row.recordedAt);
  if (dated) header.push('recordedAt', 'retained');
  const lines = rows.map(({ id, name, dimension, version, type, metrics, timing, status, error, recordedAt, retained }) => [
    id, name, dimension, version, type, error ? 'failed' : status, config.count, config.hz, config.trials,
    ...fields.map(k => metrics?.[k]), timing?.steps, timing?.medianMs, timing?.q1Ms, timing?.q3Ms,
    ...(timing?.totalsMs ?? Array(config.trials).fill('')),
    ...(dated ? [recordedAt, recordedAt ? Boolean(retained) : ''] : []),
  ]);
  return [header, ...lines].map(row => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

// Replay charts use only recorded samples. No approximation of missing engines.
export function series(row, id) {
  const frames = row?.frames?.[id];
  if (!frames) return null;
  const count = id === 'stack' ? row.config.count : id === 'collision' ? 2 : 1;
  return frameSignal(frames, id, count);
}

export function frameSignal(frames, id, count) {
  const data = [];
  for (let j = 0; j < frames.length; j += count * STRIDE) {
    if (id === 'collision') data.push(frames[j + STRIDE] - frames[j]);
    else {
      let y = 0;
      for (let k = 0; k < count; k++) y += frames[j + k * STRIDE + 1];
      data.push(y / count);
    }
  }
  return data;
}

export function setup(search) {
  const params = new URLSearchParams(search);
  const dimension = params.get('dim') === '2' ? 2 : 3;
  const group = profiles.filter(p => p.dimension === dimension);
  const pick = (id, fallback) => group.find(p => p.id === id)?.id ?? fallback;
  const left = pick(params.get('a'), dimension === 3 ? 'physx' : 'box2d3');
  let right = pick(params.get('b'), dimension === 3 ? 'rapier3d' : 'matter');
  if (left === right) right = group.find(p => p.id !== left).id;
  return {
    dimension, left, right, config: settings(Object.fromEntries(params)),
    experiment: cases.includes(params.get('case')) ? params.get('case') : 'stack',
  };
}

export function checkRecording(result) {
  const p = profiles.find(p => p.id === result.id);
  for (const id of p.stackOnly ? ['stack'] : cases) {
    const spec = scene(id, p.dimension, result.config);
    const data = result.frames[id];
    if (data?.length !== (spec.steps + 1) * spec.dynamic * STRIDE) throw Error('Incomplete recording');
  }
  if (result.timing.totalsMs.length !== result.config.trials) throw Error('Incomplete timing');
  return result;
}
