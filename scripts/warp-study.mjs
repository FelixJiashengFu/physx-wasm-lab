// Reproduce the tilt map and check sensitivity to tracer count and step size.
// Run with --out <new-directory> to write new data, or --check to verify it.
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { counts, defaults, DT, END, MYR, refinements, SAMPLE } from '../src/warp/encounter.js';
import { angles, scanCsv, scanRow } from '../src/warp/scan.js';
import { loadWarp } from '../src/warp/runtime.js';

const [action, directory] = process.argv.slice(2);
if (action !== '--check' && !(action === '--out' && directory)) {
  throw Error('Pass --out <new-directory> or --check');
}
if (action === '--out') mkdirSync(resolve(directory));
const factory = await loadWarp(readFileSync(new URL('../vendor/engines/warp.wasm', import.meta.url)));
const reactor = factory();
const sample = 600 / SAMPLE;
const map = [], results = [
  'stars,peri_kpc,mass_ratio,tilt_deg,substeps,step_Myr,primary_600_pct,companion_600_pct,' +
  'primary_960_pct,companion_960_pct,companion_600_minus_4x_pp,max_abs_companion_minus_4x_pp,peak_frame',
];
for (const stars of counts) {
  const primary = new Map();
  for (const tilt of angles) {
    const runs = refinements.map(substeps => {
      const run = scanRow(reactor, { ...defaults, stars, substeps }, tilt);
      assert.equal(run.samples.length, END / SAMPLE + 1);
      assert.ok(run.samples.every(s => [s.primaryPct, s.companionPct].every(v => v >= 0 && v <= 100)));
      const a = run.samples.map(s => s.primaryPct);
      if (primary.has(substeps)) assert.deepEqual(a, primary.get(substeps));
      else primary.set(substeps, a);
      if (substeps === 1 && stars === defaults.stars) map.push(run);
      return run.samples;
    });
    const fine = runs.at(-1);
    for (const [i, samples] of runs.entries()) {
      const first = samples[sample], last = samples.at(-1);
      const diffs = samples.map((s, j) => Math.abs(s.companionPct - fine[j].companionPct));
      const max = Math.max(...diffs);
      const substeps = refinements[i];
      results.push([stars, defaults.peri, defaults.ratio, tilt, substeps, DT * MYR / substeps, first.primaryPct,
        first.companionPct, last.primaryPct, last.companionPct, first.companionPct - fine[sample].companionPct,
        max, max > 0 ? diffs.indexOf(max) * SAMPLE : ''].join(','));
    }
    console.log(stars, tilt + '°', (results.length - 1) + ' runs');
  }
}
function output(name, content) {
  const normalized = text => text.replaceAll('\r\n', '\n');
  if (action === '--check') {
    const expected = readFileSync(new URL('../examples/' + name, import.meta.url), 'utf8');
    const parse = text => normalized(text).trim().split('\n').map(line => line.split(','));
    const [head, ...rows] = parse(content), [archivedHead, ...archived] = parse(expected);
    assert.deepEqual(head, archivedHead);
    assert.equal(rows.length, archived.length, name);
    const continuous = new Set(['time_Myr', 'step_Myr', 'separation_kpc']);
    rows.forEach((row, i) => {
      assert.equal(row.length, head.length);
      assert.equal(archived[i].length, head.length);
      row.forEach((item, j) => {
        const label = name + ' row ' + (i + 2) + ' ' + head[j];
        // Host math libraries may round the analytic orbit differently.
        // All counted fractions, frame numbers and grid parameters stay exact.
        if (continuous.has(head[j])) {
          assert.ok(item && archived[i][j] && Math.abs(+item - +archived[i][j]) < 1e-11, label);
        } else assert.equal(item, archived[i][j], label);
      });
    });
  } else {
    writeFileSync(resolve(directory, name), normalized(content), { flag: 'wx' });
  }
}
output('warp-tilts.csv', scanCsv(defaults, map));
output('warp-refinement.csv', results.join('\n') + '\n');
console.log(action === '--check' ? 'Verified both tables.' : 'Wrote both tables.');
