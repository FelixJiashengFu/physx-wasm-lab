// Regenerate the human-readable tables and plot from the archived measurements.
// Replacing the published snapshot is deliberately separate from running a benchmark.
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { profiles as catalog } from '../src/compare/catalog.js';
import { options, quantile } from '../src/compare/protocol.js';
import { csv, stackStatus } from '../src/compare/results.js';

// The original 2026-12-26 archive predates Warp. Its paired runs live in
// a separate snapshot and are checked against the shipped WASM by warp.test.mjs.
const profiles = catalog.filter(p => p.id !== 'warp');
const root = new URL('../docs/benchmarks/', import.meta.url);
const read = async path => (await readFile(new URL(path, root), 'utf8')).replaceAll('\r\n', '\n');
const check = process.argv.includes('--check');
const save = async (path, contents) => {
  if (check) assert.equal(await read(path), contents, 'Regenerate ' + path);
  else await writeFile(new URL(path, root), contents);
};
const n = value => value == null ? '—' : value.toFixed(3);
const flags = { settled: '', shifted: '†', escaped: '‡', moving: '*' };
const matrix = new Map();
const counts = options.count;
let machine;
for (const hz of options.hz) {
  for (const count of counts) {
    const file = 'data/engines-' + count + '-' + hz;
    const run = JSON.parse(await read(file + '.json'));
    assert.equal(run.protocol, 1);
    assert.deepEqual(run.config, { count, hz, trials: 9 });
    machine ??= run.environment;
    assert.deepEqual(run.environment, machine);
    assert.deepEqual(run.rows.map(r => r.id), profiles.map(p => p.id));
    assert.equal(await read(file + '.csv'), csv(run).replaceAll('\r\n', '\n'));
    run.rows.forEach(({ id, name, version, dimension, metrics, timing, status, error }, i) => {
      const p = profiles[i];
      assert.ok(!error, id + ' ' + error);
      assert.deepEqual([name, version, dimension], [p.name, p.version, p.dimension]);
      assert.equal(timing.totalsMs.length, run.config.trials);
      assert.ok(timing.totalsMs.every(v => Number.isFinite(v) && v > 0));
      assert.equal(timing.steps, 3 * hz);
      const means = timing.totalsMs.map(t => t / timing.steps);
      assert.equal(timing.medianMs, quantile(means, 0.5));
      assert.equal(timing.q1Ms, quantile(means, 0.25));
      assert.equal(timing.q3Ms, quantile(means, 0.75));
      assert.equal(status, stackStatus(metrics));
      assert.ok(Object.values(metrics).every(Number.isFinite));
      assert.ok(metrics.escaped >= 0 && metrics.escaped <= count);
      if (!p.stackOnly) {
        assert.ok(Math.abs(metrics.endX - 2.5) < 0.01, id);
        assert.ok(metrics.flightErrorMm < 110, id);
        assert.ok(metrics.lowTime > 0.88 && metrics.lowTime < 1.15, id);
        assert.ok(metrics.relativeE > 0 && metrics.relativeE < 1.2, id);
        assert.ok(metrics.momentumError < 0.1, id);
      }
    });
    matrix.set(count + '-' + hz, run);
  }
}
const sample = (p, count, hz) => matrix.get(count + '-' + hz).rows.find(r => r.id === p.id);
for (const zh of [false, true]) {
  const path = zh ? '../../README.zh-CN.md' : '../../README.md';
  const text = await read(path);
  const selected = ['physx', 'physx-pgs', 'box3d', 'rapier3d', 'jolt', 'ammo', 'mujoco', 'cannon',
    'box2d3', 'box2d', 'matter', 'rapier2d'];
  const table = [
    zh ? '| 维度 | 配置节选 | 48 箱 | 48 箱四分位区间 | 192 箱 | 抛体误差 mm |'
      : '| Group | Selected profile | 48 boxes | 48-box Q1–Q3 | 192 boxes | Flight error (mm) |',
    '|---|---|---:|---:|---:|---:|',
  ];
  for (const id of selected) {
    const p = profiles.find(p => p.id === id);
    const { metrics, timing } = sample(p, 48, 60);
    const large = sample(p, 192, 60);
    const range = n(timing.q1Ms) + '–' + n(timing.q3Ms);
    table.push('| ' + [p.dimension + 'D', p.name, n(timing.medianMs), range, n(large.timing.medianMs),
      n(metrics.flightErrorMm)].join(' | ') + ' |');
  }
  const block = /<!-- benchmark-summary:start -->[\s\S]*?<!-- benchmark-summary:end -->/;
  assert.ok(block.test(text), 'Missing generated section in ' + path);
  const replacement = ['<!-- benchmark-summary:start -->', ...table, '<!-- benchmark-summary:end -->'].join('\n');
  await save(path, text.replace(block, replacement));
}
const link = (p, hz) => 'https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=' +
  p.dimension + '&a=' + p.id + '&hz=' + hz + '&trials=9';
const report = [
  '# Browser measurements · 浏览器实测',
  '',
  '[Protocol](README.md) · [实验方法](README.zh-CN.md) · [CSV / JSON](data/)',
  '',
  machine.cpu + ' · ' + machine.os + ' · ' + machine.browser + ' · ' + matrix.get('48-60').recorded.slice(0, 10),
  '',
  '![48 boxes at 60 Hz, median and middle 50% of nine trials](timings.svg)',
  '',
  'Each timing column shows the median **ms per step** for that many boxes. The other columns use the 48-box run at the indicated rate. Select a name to rerun that profile. The two dimensions have different layouts.',
  '',
  '各箱数列为九轮平均步耗时的中位数，单位为 **毫秒/步**。其余列取自同频率下的 48 箱测试。点击配置名可复测。二维和三维的布局不同。',
  '',
  '† Displaced stack / 堆高偏离 · ‡ Escaped bodies / 箱体越界 · \\* Still moving / 仍在移动 · — Unsupported / 不支持',
  '',
  'Δr = endpoint error at 1 s / 抛体末端位置误差 · e₁ = rebound estimate / 首次反弹估计 · e₂ = collision speed ratio / 碰撞相对速率比 · ȳ = final mean centre height / 末帧平均中心高度',
  '',
];
for (const hz of options.hz) {
  for (const d of [3, 2]) {
    report.push('## ' + d + 'D · ' + hz + ' Hz', '',
      '| Profile / 配置 | Version | 24 | 48 | 96 | 192 | Δr mm | e₁ | e₂ | ȳ m | Out / 越界 |',
      '|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
    for (const p of profiles.filter(p => p.dimension === d)) {
      const cost = counts.map(count => {
        const r = sample(p, count, hz);
        return n(r.timing.medianMs) + flags[r.status].replace('*', '\\*');
      });
      const m = sample(p, 48, hz).metrics;
      report.push('| ' + ['[' + p.name + '](' + link(p, hz) + ')', p.version, ...cost,
        n(m.flightErrorMm), n(m.effectiveE), n(m.relativeE), n(m.meanY), m.escaped].join(' | ') + ' |');
    }
    report.push('');
  }
  report.push(counts.map(count => {
    const path = 'data/engines-' + count + '-' + hz;
    return count + ' × ' + hz + ' Hz [CSV](' + path + '.csv) / [JSON](' + path + '.json)';
  }).join(' · '), '');
}
await save('results.md', report.join('\n'));
const svg = [
  '<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="766" viewBox="0 0 1280 766" role="img" aria-labelledby="title desc">',
  '<title id="title">48 boxes · 60 Hz · 9 trials</title>',
  '<desc id="desc">Median time per step and interquartile range on a logarithmic scale. See results.md for the values.</desc>',
  '<rect width="1280" height="766" rx="16" fill="#f6f9fe"/>',
  '<g font-family="Inter, Segoe UI, sans-serif" fill="#142139">',
  '<text x="32" y="47" font-size="26" font-weight="700">48 boxes · 60 Hz · 9 trials</text>',
  '<text x="1248" y="46" text-anchor="end" font-size="16">Milliseconds per step · logarithmic axis</text>',
  '<line x1="640" y1="74" x2="640" y2="686" stroke="#d5deed"/>',
];
for (const d of [3, 2]) {
  const start = d === 3 ? 32 : 672;
  const color = d === 3 ? '#205af1' : '#087b79';
  const x = ms => start + 178 + Math.log10(ms / 0.01) * 116;
  svg.push('<text x="' + start + '" y="95" font-size="21" fill="' + color + '" font-weight="700">' + d + 'D</text>');
  for (const v of [0.01, 0.03, 0.1, 0.3, 1, 3]) {
    svg.push('<path d="M' + x(v) + ' 107V673" stroke="#d7e2f0"/>',
      '<text x="' + x(v) + '" y="94" font-size="14" text-anchor="middle" fill="#52647e">' + v + '</text>');
  }
  profiles.filter(p => p.dimension === d).forEach((p, i) => {
    const { timing: m, status } = sample(p, 48, 60);
    const ink = status === 'settled' ? color : '#b64609';
    const y = 128 + i * 35;
    svg.push('<text x="' + start + '" y="' + (y + 5) + '" font-size="16">' + p.name + '</text>',
      '<path d="M' + x(m.q1Ms) + ' ' + y + 'H' + x(m.q3Ms) + '" stroke="' + ink + '" stroke-width="6" stroke-linecap="round" opacity=".42"/>',
      '<circle cx="' + x(m.medianMs) + '" cy="' + y + '" r="5" fill="' + ink + '"/>',
      '<text x="' + (start + 570) + '" y="' + (y + 5) + '" text-anchor="end" font-size="16" fill="' + ink + '" font-family="monospace">' + n(m.medianMs) + flags[status] + '</text>');
  });
}
svg.push('<text x="32" y="713" font-size="16">Dot = median · line = middle 50% of trial means · † displaced · ‡ escaped · * still moving</text>',
  '<text x="32" y="741" font-size="15" fill="#52647e">' + machine.cpu + ' · ' + machine.browser + ' · ' + matrix.get('48-60').recorded.slice(0, 10) + '</text>',
  '</g></svg>', '');
await save('timings.svg', svg.join('\n'));
console.log('Verified ' + matrix.size * profiles.length + ' rows and ' + matrix.size * profiles.length * 9 + ' timed trials.');
