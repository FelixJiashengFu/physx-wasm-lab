import { catalog, validValue } from './catalog.js';
import { runSweep, sweepSeconds } from './sweep.js';
import { sweepCsv, sweepSeries } from './sweep-analysis.js';
import { referenceCases } from './references.js';

const metrics = {
  bridge: ['peak_sag_cm', '峰值下挠', 'Peak sag', 'cm'],
  wave: ['period_s', '长摆实测周期', 'Long bob period', 's'],
  quake: ['narrow_roof_y_m', '窄塔顶层高度', 'Narrow roof height', 'm'],
  projectile: ['range_m', '首次落地射程', 'Range at landing', 'm'],
  incline: ['sled_a_time_s', '滑块 A 用时', 'Sled A time', 's'],
  collision: ['cart_b_vx_m_s', '碰后 B 车速度', 'Cart B after impact', 'm/s'],
};
const colors = { TGS: ['#4de0c8', '#85abff'], PGS: ['#ffb350', '#f793cd'] };
const notes = {
  wave: ['理论周期计入摆球的转动惯量和完整的有限摆角修正，忽略阻尼。', 'The ideal period includes bob inertia and finite amplitude, without damping.'],
  projectile: ['理论射程使用恒定向下的重力，忽略阻力，从球底初始高度算至落地。', 'The ideal range uses the initial clearance, constant downward gravity and no drag.'],
  incline: ['理论时间按滑块从静止滑行 8 m 计算。若摩擦足以阻止起滑，理论值留空。', 'Ideal time assumes an 8 m slide from rest with Coulomb friction. A stationary sled has no finish time.'],
  collision: ['理论值由一维动量守恒和恢复系数算出，B 车初始静止。', 'The prediction uses 1D momentum conservation and restitution. B starts at rest.'],
};
const fmt = n => n == null ? '—' : n && (Math.abs(n) < .001 || Math.abs(n) >= 1e5)
  ? n.toExponential(2) : Number(n.toPrecision(4)).toString();
const $ = id => document.getElementById(id);

// Snap to the same discrete values accepted in the scene controls.
export function sweepPoints(param, from, to, count) {
  const start = validValue(from, param), end = validValue(to, param);
  if (start >= end || count < 2) return [];
  return [...new Set(Array.from({ length: count }, (_, i) =>
    validValue(start + i * (end - start) / (count - 1), param)))];
}

function renderChart({ points, xLabel, yLabel, mode }, lines) {
  const svg = $('sweepPlot');
  svg.replaceChildren();
  const render = (type, attrs, text, parent = svg) => {
    const node = document.createElementNS(svg.namespaceURI, type);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    if (text != null) node.textContent = text;
    parent.append(node);
    return node;
  };
  svg.setAttribute('aria-label', yLabel + ' / ' + xLabel);
  const finite = lines.flatMap(line => line.values).filter(Number.isFinite);
  const amplitude = Math.max(0, ...finite.map(Math.abs)) || 1;
  const lo = mode === 'measured' ? Math.min(0, ...finite) : -amplitude;
  const hi = mode === 'measured' ? Math.max(0, ...finite) : amplitude;
  const span = hi - lo || 1;
  const x = v => 84 + 462 * (v - points[0]) / (points.at(-1) - points[0]);
  const y = v => 234 - 184 * (v - lo) / span;
  const label = (px, py, text, anchor = 'middle') =>
    render('text', { x: px, y: py, 'text-anchor': anchor, fill: '#bdcddd' }, text);
  label(17, 24, yLabel, 'start');
  label(305, 285, xLabel);
  if (finite.length) for (let i = 0; i <= 4; i++) {
    const tick = lo + span * i / 4;
    render('line', { x1: 84, x2: 546, y1: y(tick), y2: y(tick), stroke: '#2f4154' });
    label(76, y(tick) + 4, fmt(tick), 'end');
  }
  for (const value of points) label(x(value), 257, fmt(value));
  for (const line of lines) {
    const { color, dash, label, values, ideal } = line;
    const linestyle = { stroke: color, 'stroke-width': ideal ? 1.5 : 2.5, 'stroke-dasharray': dash ? '5 4' : 'none' };
    let previous;
    for (const [i, value] of values.entries()) {
      if (!Number.isFinite(value)) { previous = null; continue; }
      const cx = x(points[i]), cy = y(value);
      if (previous) render('line', { ...linestyle, ...previous, x2: cx, y2: cy });
      const mark = render('circle', {
        'data-source': ideal ? 'ideal' : 'simulation', cx, cy, r: ideal ? 6.5 : dash ? 3 : 5, fill: ideal ? 'none' : color, stroke: ideal ? color : '#101922',
      });
      render('title', {}, label + '   ' + fmt(points[i]) + ' → ' + fmt(value), mark);
      previous = { x1: cx, y1: cy };
    }
  }
}

function renderResults(run) {
  const zh = run.lang === 'zh';
  const labels = { step: '120 Hz − 60 Hz', residual: zh ? '测量值 − 理论值' : 'Measured − ideal' };
  const lines = sweepSeries(run, run.mode).map(line => ({
    ...line, color: line.ideal ? '#e0ebfa' : colors[line.solver][line.hz === 120 ? 1 : 0],
    dash: line.ideal || (run.rates.length === 2 && run.mode !== 'step' ? line.hz === 120 : line.solver === 'PGS'),
  }));
  const label = labels[run.mode] ?? (zh ? run.metric[1] : run.metric[2]);
  const yLabel = label + ' / ' + run.metric[3];
  const available = referenceCases.includes(run.scene);
  for (const el of document.querySelectorAll('[data-plot]')) {
    const key = el.dataset.plot;
    el.hidden = key === 'step' && run.rates.length < 2 || key === 'residual' && !available;
    el.setAttribute('aria-pressed', run.mode === key);
  }
  $('sweepViews').hidden = !available && run.rates.length < 2;
  $('sweepNote').textContent = run.mode === 'step' ?
    (zh ? '同一求解器、同一参数下，120 Hz 读数减去 60 Hz 读数。步频差只能反映步长敏感度。' :
      'For each solver and parameter value, subtract the 60 Hz reading from the 120 Hz reading. This measures sensitivity to step size.') :
    available ? notes[run.scene][zh ? 0 : 1] + (zh ? ' 理论值不受仿真时限限制，缺测时不计算差值。' :
      ' Ideal values are independent of the time limit. Missing results have no residual.') : '';
  $('sweepLegend').replaceChildren(...lines.map(line => {
    const item = document.createElement('span');
    item.style.color = line.color;
    if (line.dash) item.className = 'dash';
    item.textContent = line.label + (line.ideal || run.mode === 'step' ? '' : ' Hz');
    return item;
  }));
  renderChart({ ...run, yLabel }, lines);
  const table = $('sweepTable');
  table.setAttribute('aria-label', yLabel);
  table.replaceChildren();
  const head = table.createTHead().insertRow();
  for (const { label, color } of [{ label: run.xLabel }, ...lines]) {
    const th = document.createElement('th');
    th.textContent = label;
    th.scope = 'col';
    if (color) th.style.color = color;
    head.append(th);
  }
  const body = table.createTBody();
  for (const [i, value] of run.points.entries()) {
    const tr = body.insertRow();
    tr.insertCell().textContent = fmt(value);
    for (const line of lines) {
      const v = line.values[i];
      tr.insertCell().textContent = v === undefined ? (run.done ? '—' : '…') : fmt(v);
    }
  }
}

function saveResults(run) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([sweepCsv(run)], { type: 'text/csv;charset=utf-8' }));
  a.download = 'physx-' + run.scene + '-' + run.key + '.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}

export function bindSweep(getContext, pause, resume, share) {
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
  const selectors = ['sweepCount', 'sweepSolver', 'sweepRate'];
  $('sweepShare').onclick = () => {
    if (!$('sweepForm').reportValidity()) return;
    if (+from.value >= +to.value) {
      status.textContent = t('终点应大于起点。', 'Choose an end value above the start.');
      return;
    }
    const setup = { sweep: key.value, sweepFrom: from.value, sweepTo: to.value, paused: 1 };
    for (const id of selectors) setup[id] = $(id).value;
    share(setup);
  };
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
  for (const el of document.querySelectorAll('[data-plot]')) {
    el.onclick = () => {
      trial.mode = el.dataset.plot;
      renderResults(trial);
    };
  }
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
    const rate = $('sweepRate').value;
    const rates = rate === 'both' ? [60, 120] : [Number(rate)];
    trial = { ...ctx, key: p.key, points, solvers, rates, rows: [], metric,
      duration: sweepSeconds[ctx.scene], mode: 'measured', done: false,
      xLabel: [t(...p.label),p.unit].filter(Boolean).join(' / ') };
    const total = points.length * solvers.length * rates.length;
    $('sweepResults').hidden = false;
    $('sweepOpen').disabled = $('sweepFields').disabled = $('sweepShare').disabled = true;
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
      $('sweepOpen').disabled = $('sweepFields').disabled = $('sweepRun').disabled = $('sweepShare').disabled = false;
      $('sweepCsv').disabled = !trial.rows.length;
      $('sweepCancel').hidden = true;
      trial.done = true;
      renderResults(trial);
      controller = null;
    }
  };
  $('sweepForm').oninput = () => {
    if (controller) return;
    $('sweepResults').hidden = true;
    $('sweepCsv').disabled = true;
    status.textContent = '';
  };
  // A shared setup may open the dialog. Only a deliberate click runs a batch.
  return query => {
    const parameter = query.get('sweep');
    if (!parameter || $('sweepOpen').hidden) return;
    const scene = getContext().scene;
    if (scene === 'incline' && parameter === 'frictionB') return;
    const p = catalog[scene].params.find(p => p.key === parameter);
    if (!p) return;
    $('sweepOpen').click();
    key.value = p.key;
    resetSpan();
    for (const id of selectors) {
      const raw = query.get(id);
      if (Array.from($(id).options).some(o => o.value === raw)) $(id).value = raw;
    }
    const start = validValue(query.get('sweepFrom'), { ...p, value: p.min });
    const end = validValue(query.get('sweepTo'), { ...p, value: p.max });
    if (start < end) {
      from.value = start;
      to.value = end;
    }
  };
}
