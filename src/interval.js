// Rows are immutable snapshots taken at the fixed outer step. Holding
// references keeps a selection stable as the live ring wraps around.
export function intervalChannels(rows, t) {
  if (!rows.length) return [];
  const channels = [];
  function add(key, label, read) {
    channels.push({ key, label, read });
  }
  if (rows[0].joints) {
    rows[0].joints.forEach((_, i) => {
      const id = 'J' + (i + 1);
      add(id + '_q', id + ' · ' + t.thQAct + ' (rad)', row => row.joints[i].positionRad);
      add(id + '_cmd', id + ' · ' + t.thQCmd + ' (rad)', row => row.joints[i].targetRad);
      add(id + '_v', id + ' · ' + t.thQVel + ' (rad/s)', row => row.joints[i].velocityRadPerSec);
    });
  } else {
    for (const key of ['total', 'ke', 'pe', 'linear', 'rotational']) {
      add(key, t['energy_' + key] + ' (J)', row => row.energy[key]);
    }
  }
  const metrics = new Set();
  for (const row of rows) {
    for (const [key, value] of Object.entries(row.metrics ?? {})) {
      if (Number.isFinite(value)) metrics.add(key);
    }
  }
  for (const key of metrics) add('metric:' + key, key, row => row.metrics?.[key]);
  add('step', t.scopeStep + ' (ms)', row => row.stepMs);
  add('count', t.bodyCount, row => row.count);
  return channels;
}

// All samples have equal weight. Missing data must not become zero, and
// delta is undefined if either of the two selected endpoints is absent.
export function intervalStats(values, start, end) {
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end >= values.length || end < start) {
    throw RangeError('Invalid sample interval');
  }
  let min, max, count = 0, sum = 0, compensation = 0;
  for (let i = start; i <= end; i++) {
    const v = values[i];
    if (!Number.isFinite(v)) continue;
    if (min === undefined || v < values[min]) min = i;
    if (max === undefined || v > values[max]) max = i;
    // Compensated summation keeps a small residual between large,
    // oppositely signed orbital or oscillatory readings.
    const next = sum + v;
    compensation += Math.abs(sum) >= Math.abs(v) ? (sum - next) + v : (v - next) + sum;
    sum = next;
    count++;
  }
  const a = values[start], b = values[end];
  return {
    min, max, count, mean: count ? (sum + compensation) / count : undefined,
    delta: Number.isFinite(a) && Number.isFinite(b) ? b - a : undefined,
  };
}

export function captureWindow(history, throughTime) {
  const rows = history.recent(Infinity, throughTime);
  const profile = history.profile;
  const seconds = rows.map(row => row.time * (profile?.T ?? 1));
  return { rows, profile, seconds };
}
