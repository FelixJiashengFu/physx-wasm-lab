import { catalog, validValue } from './catalog.js';
import { runSweep, sweepSeconds } from './sweep.js';

const metrics = {
  bridge: ['peak_sag_cm', '峰值下挠', 'Peak sag', 'cm'],
  wave: ['period_s', '长摆实测周期', 'Long bob period', 's'],
  quake: ['narrow_roof_y_m', '窄塔顶层高度', 'Narrow roof height', 'm'],
  projectile: ['range_m', '首次落地射程', 'Range at landing', 'm'],
  incline: ['sled_a_time_s', '滑块 A 用时', 'Sled A time', 's'],
  collision: ['cart_b_vx_m_s', '碰后 B 车速度', 'Cart B after impact', 'm/s'],
};
const colors = { TGS: '#4de0c8', PGS: '#ffb350' };
const fmt = number => number == null ? '—' : Number(number.toPrecision(4)).toString();
const $ = id => document.getElementById(id);

// Snap to the same discrete values accepted in the scene controls.
export function sweepPoints(param, from, to, count) {
  const start = validValue(from, param), end = validValue(to, param);
  if (start >= end || count < 2) return [];
  return [...new Set(Array.from({ length: count }, (_, i) =>
    validValue(start + i * (end - start) / (count - 1), param)))];
}

function renderChart({ points, solvers, rows, xLabel, yLabel }) {
  const svg = $('sweepPlot');
  svg.replaceChildren();
  const render = (type, attrs, text, parent = svg) => {
    const node = document.createElementNS(svg.namespaceURI, type);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    if (text != null) node.textContent = text;
    parent.append(node);
    return node;
  };
  const finite = rows.map(r => r.y).filter(Number.isFinite);
  const lo = Math.min(0, ...finite), hi = Math.max(0, ...finite);
  const span = hi - lo || 1;
  const x = v => 68 + 478 * (v - points[0]) / (points.at(-1) - points[0]);
  const y = v => 234 - 184 * (v - lo) / span;
  const label = (px, py, text, anchor = 'middle') =>
    render('text', { x: px, y: py, 'text-anchor': anchor, fill: '#bdcddd' }, text);
  label(17, 24, yLabel, 'start');
  label(305, 285, xLabel);
  for (let i = 0; i <= 4; i++) {
    const tick = lo + span * i / 4;
    render('line', { x1: 68, x2: 546, y1: y(tick), y2: y(tick), stroke: '#2f4154' });
    label(60, y(tick) + 4, fmt(tick), 'end');
  }
  for (const value of points) label(x(value), 257, fmt(value));
  for (const [index, solver] of solvers.entries()) {
    const color = colors[solver];
    const linestyle = { stroke: color, 'stroke-width': 2.6, 'stroke-dasharray': solver === 'TGS' ? 'none' : '6 4' };
    const start = 389 + index * 90;
    render('line', { ...linestyle, x1: start, x2: start + 22, y1: 20, y2: 20 });
    label(start + 29, 24, solver, 'start');
    let previous;
    for (const value of points) {
      const row = rows.find(r => r.solver === solver && r.x === value);
      if (row?.y == null) { previous = null; continue; }
      const cx = x(value), cy = y(row.y);
      if (previous) render('line', { ...linestyle, ...previous, x2: cx, y2: cy });
      const mark = render('circle', { cx, cy, r: solver === 'PGS' ? 3 : 5, fill: color, stroke: '#101922' });
      render('title', {}, solver + '   ' + fmt(value) + ' → ' + fmt(row.y), mark);
      previous = { x1: cx, y1: cy };
    }
  }
}

function renderResults(run) {
  renderChart(run);
  const table = $('sweepTable');
  table.replaceChildren();
  const head = table.createTHead().insertRow();
  for (const title of [run.xLabel, ...run.solvers]) {
    const th = document.createElement('th');
    th.textContent = title;
    if (colors[title]) th.style.color = colors[title];
    head.append(th);
  }
  const body = table.createTBody();
  for (const value of run.points) {
    const tr = body.insertRow();
    tr.insertCell().textContent = fmt(value);
    for (const solver of run.solvers) {
      const row = run.rows.find(r => r.x === value && r.solver === solver);
      tr.insertCell().textContent = row ? fmt(row.y) : '…';
    }
  }
}

function saveResults(run) {
  const keys = Object.keys(run.values);
  const lines = [['scene', 'solver', 'gravity_y_m_s2', 'default_position_iterations',
    'duration_s', 'default_static_friction', 'default_restitution', 'swept_key', ...keys, run.metric[0]].join(',')];
  for (const { solver, x, y } of run.rows) {
    lines.push([run.scene, solver, run.gravity, run.iterations, sweepSeconds[run.scene], run.friction, run.restitution, run.key,
      ...keys.map(key => key === run.key ? x : run.values[key]), y].join(','));
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([lines.join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' }));
  a.download = 'physx-' + run.scene + '-' + run.key + '.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}

export function bindSweep(getContext, pause, resume) {
  const dialog = $('sweepDialog');
  const key = $('sweepKey'), from = $('sweepFrom'), to = $('sweepTo');
  const status = $('sweepStatus');
  let ctx, trial, controller, wasPlaying = false;
  const t = (zh, en) => ctx.lang === 'zh' ? zh : en;
  const chosen = () => catalog[ctx.scene].params.find(p => p.key === key.value);

  function resetSpan() {
    const p = chosen();
    for (const input of [from, to]) {
      Object.assign(input, { min: p.min, max: p.max, step: p.step,
        value: input === from ? p.min : p.max });
    }
    $('sweepActual').textContent = t('当前值 ', 'Current ') + ctx.values[p.key] + ' ' + (p.unit || '');
  }
  key.onchange = resetSpan;
  $('sweepOpen').onclick = () => {
    ctx = getContext();
    const scene = catalog[ctx.scene], metric = metrics[ctx.scene];
    wasPlaying = ctx.playing;
    if (wasPlaying) pause();
    $('sweepTitle').textContent = t(...scene.title) + t(' · 自动扫参', ' · Parameter sweep');
    $('sweepDescription').textContent = t(
      `每组从初始状态独立运行 ${sweepSeconds[ctx.scene]} 秒，记录${metric[1]}（${metric[3]}）。保留当前实验的其他参数，重力为 ${ctx.gravity} m/s²。破折号表示未在时限内测得。`,
      `Each trial starts fresh and runs for ${sweepSeconds[ctx.scene]} s. Measure ${metric[2].toLowerCase()} (${metric[3]}) at g = ${ctx.gravity} m/s², keeping the other settings fixed. A dash means no reading within the time limit.`
    );
    key.replaceChildren();
    for (const p of scene.params) {
      // The finish time of A is independent of B's friction.
      if (ctx.scene === 'incline' && p.key === 'frictionB') continue;
      key.add(new Option([t(...p.label),p.unit].filter(Boolean).join(' / '), p.key));
    }
    if (ctx.scene === 'wave') key.value = 'length';
    if (ctx.scene === 'collision') key.value = 'restitution';
    resetSpan();
    status.textContent = '';
    $('sweepResults').hidden = true;
    $('sweepCsv').disabled = true;
    dialog.showModal();
  };
  dialog.addEventListener('close', () => {
    controller?.abort();
    if (wasPlaying) resume();
    wasPlaying = false;
  });
  $('sweepCancel').onclick = () => controller?.abort();
  $('sweepCsv').onclick = () => saveResults(trial);
  $('sweepForm').onsubmit = async event => {
    event.preventDefault();
    if (controller) return;
    const p = chosen();
    const points = sweepPoints(p, from.value, to.value, Number($('sweepCount').value));
    if (!points.length) {
      status.textContent = t('终点应大于起点。', 'Choose an end value above the start.');
      return;
    }
    const solver = $('sweepSolver').value;
    const solvers = solver === 'both' ? ['TGS','PGS'] : [solver];
    const metric = metrics[ctx.scene];
    trial = { ...ctx, key: p.key, points, solvers, rows: [], metric,
      xLabel: [t(...p.label),p.unit].filter(Boolean).join(' / '),
      yLabel: t(metric[1],metric[2]) + ' / ' + metric[3] };
    const total = points.length * solvers.length;
    $('sweepResults').hidden = false;
    $('sweepOpen').disabled = $('sweepFields').disabled = true;
    $('sweepRun').disabled = $('sweepCsv').disabled = true;
    $('sweepCancel').hidden = false;
    status.textContent = t('正在初始化…', 'Initializing…');
    renderResults(trial);
    controller = new AbortController();
    try {
      await runSweep({ ...trial, signal: controller.signal, onResult(row) {
        trial.rows.push(row);
        status.textContent = trial.rows.length + ' / ' + total;
        renderResults(trial);
      } });
      status.textContent = t('已完成 ', 'Completed ') + total + t(' 组', ' trials');
    } catch (err) {
      status.textContent = err.name === 'AbortError' ? t('已停止', 'Stopped') : err.message;
    } finally {
      $('sweepOpen').disabled = $('sweepFields').disabled = $('sweepRun').disabled = false;
      $('sweepCsv').disabled = !trial.rows.length;
      $('sweepCancel').hidden = true;
      controller = null;
    }
  };
  $('sweepForm').oninput = () => {
    if (controller) return;
    $('sweepResults').hidden = true;
    $('sweepCsv').disabled = true;
    status.textContent = '';
  };
}
