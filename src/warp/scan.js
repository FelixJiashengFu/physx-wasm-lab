import { encounter, SAMPLE, END, timeAt } from './encounter.js';

// Include the two classroom presets in the 15° grid. The map is categorical
// by row, and only displays actual sampled times (no interpolation).
export const angles = [0, 15, 25, 30, 45, 60, 75, 90, 105, 120, 135, 150, 155, 165, 180];
export const columns = END / SAMPLE + 1;
export const sampleAt = fraction => Math.max(0, Math.min(columns - 1, Math.floor(fraction * columns)));

export function scanRow(reactor, config, tilt) {
  const run = encounter(reactor, { ...config, tilt }, { checkpoints: false });
  run.move(END);
  return { tilt, samples: run.samples };
}

export function extremes(rows, column) {
  let high, low;
  for (const row of rows) {
    const value = row.samples[column].companionPct;
    if (!high || value > high.value) high = { tilt: row.tilt, value };
    if (!low || value < low.value) low = { tilt: row.tilt, value };
  }
  return high && { high, low, gap: high.value - low.value };
}

export function scanCsv(config, rows) {
  const lines = ['tilt_deg,frame,time_Myr,separation_kpc,primary_outside_15kpc_pct,companion_outside_15kpc_pct,stars,peri_kpc,mass_ratio,substeps'];
  for (const { tilt, samples } of rows) {
    for (const s of samples) {
      lines.push([tilt, s.frame, timeAt(s.frame), s.separationKpc, s.primaryPct, s.companionPct,
        config.stars, config.peri, config.ratio, config.substeps ?? 1].join(','));
    }
  }
  return lines.join('\r\n') + '\r\n';
}
