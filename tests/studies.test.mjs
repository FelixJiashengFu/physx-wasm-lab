import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { profiles } from '../src/compare/catalog.js';
import { setup } from '../src/compare/results.js';
import { sweepSeconds } from '../src/sweep.js';
import { referenceCases } from '../src/references.js';
import { angles, columns } from '../src/warp/scan.js';
import { counts, refinements, SAMPLE } from '../src/warp/encounter.js';

function table(file) {
  const text = readFileSync(new URL('../examples/' + file + '.csv', import.meta.url), 'utf8');
  assert.doesNotMatch(text, /NaN|Infinity|undefined|null/);
  const [header, ...rows] = text.trim().split(/\r?\n/).map(line => line.split(','));
  assert.equal(new Set(header).size, header.length);
  return rows.map(row => {
    assert.equal(row.length, header.length);
    return Object.fromEntries(row.map((value, i) => [header[i], value]));
  });
}

test('paired snapshots match the separate 15-tilt heatmap for all 161 samples', () => {
  const map = table('warp-tilts'), paired = table('warp-pair');
  assert.equal(map.length, angles.length * columns);
  assert.equal(paired.length, columns);
  for (const [i, sample] of paired.entries()) {
    assert.equal(+sample.frame, i * SAMPLE);
    for (const side of [1, 2]) {
      const index = angles.indexOf(+sample['tilt_' + side + '_deg']);
      const row = map[columns * index + i];
      for (const key of ['frame', 'mass_ratio', 'peri_kpc', 'substeps', 'stars']) assert.equal(row[key], sample[key]);
      for (const disk of ['primary', 'companion']) {
        assert.equal(sample[disk + '_' + side + '_pct'], row[disk + '_outside_15kpc_pct']);
      }
    }
    assert.equal(+sample.companion_1_minus_2_pp, sample.companion_1_pct - sample.companion_2_pct);
  }
});

test('the refinement table is a complete grid and supports the reported tilt extrema', () => {
  const study = table('warp-refinement');
  assert.equal(study.length, counts.length * refinements.length * angles.length);
  for (const stars of counts) {
    for (const substeps of refinements) {
      const rows = study.filter(row => +row.stars === stars && +row.substeps === substeps);
      assert.deepEqual(rows.map(row => +row.tilt_deg), angles);
      const value = tilt => +rows.find(row => +row.tilt_deg === tilt).companion_600_pct;
      assert.equal(value(135), Math.min(...angles.map(value)));
      const gap = value(25) - value(155);
      assert.ok(gap >= 26.36 && gap < 27.55);
      for (const row of rows) {
        const ref = study.find(r => r.stars === row.stars && r.substeps === '4' && r.tilt_deg === row.tilt_deg);
        assert.equal(+row.companion_600_minus_4x_pp, row.companion_600_pct - ref.companion_600_pct);
        assert.ok(+row.max_abs_companion_minus_4x_pp >= Math.abs(+row.companion_600_minus_4x_pp));
      }
    }
  }
});

test('the labelled stack peak, first crossing and rounded mean heights match the frame archive', () => {
  const stack = table('physx-warp-stack');
  assert.equal(stack.length, 181);
  const peak = stack.reduce((a, b) => +a.rms_mm >= +b.rms_mm ? a : b);
  assert.equal(peak.frame, '46');
  assert.equal(peak.max_body_1based, '42');
  assert.equal(Number(peak.max_mm).toFixed(2), '54.41');
  assert.equal(Number(peak.rms_mm).toFixed(2), '23.18');
  assert.equal(stack.findIndex(row => +row.rms_mm > 1), 8);
  for (const side of ['a', 'b']) {
    assert.equal(Number(stack.at(-1)[side + '_mean_y_m']).toFixed(3), '2.999');
    assert.ok(stack.every(row => row[side + '_vs_ideal_rms_mm'] === ''));
  }
});

test('the six dual-rate sweep files carry matched trial differences and retain missing measurements', () => {
  let trials = 0, valid = 0;
  for (const [scene, duration] of Object.entries(sweepSeconds)) {
    const rows = table('step-rates/' + scene);
    assert.equal(rows.length, 36);
    const metric = Object.keys(rows[0]).at(-6);
    const ids = new Set();
    for (const row of rows) {
      trials++;
      const key = row.swept_key;
      ids.add([row.solver, row.hz, row[key]].join('/'));
      assert.equal(row.scene, scene);
      assert.equal(+row.steps, +row.hz * duration);
      const ref = row['ideal_' + metric], residual = row['measured_minus_ideal_' + metric];
      if (!referenceCases.includes(scene)) assert.equal(ref, '');
      if (row[metric]) valid++;
      else assert.equal(scene, 'incline');
      if (row[metric] && ref) assert.equal(String(row[metric] - ref), residual);
      else assert.equal(residual, '');
      const other = rows.find(item => item.hz === '60' && item.solver === row.solver && item[key] === row[key]);
      assert.equal(row['hz120_minus_60_' + metric], row.hz === '120' && row[metric] && other[metric]
        ? String(row[metric] - other[metric]) : '');
    }
    assert.equal(ids.size, 36);
  }
  assert.deepEqual([trials, valid], [216, 200]);
});

test('both guides deep-link to every named engine in the correct dimension and language', () => {
  for (const lang of ['en', 'zh']) {
    const path = lang === 'zh' ? 'README.zh-CN.md' : 'README.md';
    const text = readFileSync(new URL('../' + path, import.meta.url), 'utf8');
    const list = text.split('<details>')[1].split('</details>')[0];
    const found = new Set();
    for (const [, name, href] of list.matchAll(/\[([^\]]+)\]\(([^)]+compare\.html[^)]+)\)/g)) {
      const url = new URL(href);
      const state = setup(url.search);
      const profile = profiles.find(p => p.name === name);
      assert.equal(url.searchParams.get('lang'), lang);
      assert.equal(state.left, profile.id);
      assert.equal(state.dimension, profile.dimension);
      assert.equal(state.experiment, 'stack');
      assert.ok(!found.has(state.left));
      found.add(state.left);
    }
    assert.equal(found.size, profiles.length);
  }
});
