import { profiles } from './catalog.js';
import { options, scene } from './protocol.js';
import { csv, setup, stackStatus, summary } from './results.js';
import { translate } from './i18n.js';
import { runProfile } from './runner.js';
import { makeView } from './replay.js';
import { inspector } from './inspector.js';
import { warpUrl } from './link.js';

const $ = id => document.getElementById(id);
const query = new URLSearchParams(location.search);
const standalone = Boolean(globalThis.labEngineWorker);
let lang = query.get('lang') === 'en' ? 'en' : 'zh';
if (!query.has('lang')) {
  try { if (localStorage.getItem('physx-lang') === 'en') lang = 'en'; } catch { /* optional */ }
}
let t = translate(lang);
const state = setup(location.search);
const results = new Map();
const views = ['left', 'right'].map((key, i) => {
  const panel = $(key);
  const select = $(i ? 'b' : 'a');
  return { key, panel, select, view: makeView(panel.querySelector('canvas'), i) };
});
const byId = id => profiles.find(p => p.id === id);
const group = () => profiles.filter(p => p.dimension === state.dimension);
const pair = () => [state.left, state.right];
const format = (n, places = 3) => Number.isFinite(n) ? n.toFixed(places) : '—';
let active, spec, step = 0, animation = 0, sorted = false, stopped = false;
const analysis = inspector(query, jump, () => { seek(step); link(); });
let initialStep = /^\d{1,6}$/.test(query.get('frame')) ? +query.get('frame') : null;
function jump(frame) {
  pause();
  seek(frame);
  link();
}

function link() {
  const params = new URLSearchParams({
    lang, dim: state.dimension, a: state.left, b: state.right, case: state.experiment, ...state.config,
  });
  if (standalone) params.set('view', 'compare');
  analysis.link(params);
  if (initialStep !== null) params.set('frame', Math.min(initialStep, spec.steps));
  else if (!active && !animation && analysis.ready()) params.set('frame', step);
  try { history.replaceState(null, '', '?' + params); } catch { /* file: history may be read-only */ }
  $('home').href = $('workbench').href = standalone ? location.pathname : './index.html';
  $('measure').href = (standalone ? '' : './measure.html') + '?scene=bridge&lang=' + lang;
  $('toWarp').href = $('warpExample').href = warpUrl(lang, standalone);
}

function localize() {
  t = translate(lang);
  document.documentElement.lang = lang === 'en' ? 'en' : 'zh-CN';
  document.title = t('title') + ' · PhysX Lab';
  $('lang').textContent = lang === 'en' ? '中文' : 'EN';
  for (const el of document.querySelectorAll('[data-t]')) el.textContent = t(el.dataset.t);
  for (const el of document.querySelectorAll('[data-label]')) el.setAttribute('aria-label', t(el.dataset.label));
  $('notes').replaceChildren(...[1, 2, 3, 4, 5].map(i => {
    const p = document.createElement('p');
    p.textContent = t('note' + i);
    return p;
  }));
  $('all').textContent = t('all') + ' · ' + profiles.length;
  $('group').textContent = t('group') + ' · ' + group().length;
  updateSelectors();
  board();
  showRecording();
}

function updateSelectors() {
  for (const el of document.querySelectorAll('[data-dim]')) {
    el.setAttribute('aria-pressed', +el.dataset.dim === state.dimension);
  }
  for (const { key, select } of views) {
    select.replaceChildren(...group().map(p => new Option(p.name, p.id)));
    select.value = state[key];
  }
  for (const [key, choices] of Object.entries(options)) {
    $(key).replaceChildren(...choices.map(n => new Option(n + (key === 'hz' ? ' Hz' : ''), n)));
    $(key).value = state.config[key];
  }
}

function pause() {
  cancelAnimationFrame(animation);
  animation = 0;
  $('play').setAttribute('aria-label', t('play'));
  $('play').querySelector('path').setAttribute('d', 'M6 4 20 12 6 20Z');
}

function seek(index) {
  step = Math.max(0, Math.min(spec.steps, index));
  $('clock').textContent = (step * spec.dt).toFixed(2) + ' / ' + (spec.steps * spec.dt).toFixed(2) + ' s';
  $('time').value = step;
  $('time').setAttribute('aria-valuetext', (step * spec.dt).toFixed(3) + ' s');
  analysis.draw(step, views);
}

function play() {
  if (animation) return jump(step);
  if (step === spec.steps) seek(0);
  let previous = performance.now(), frame = step;
  $('play').setAttribute('aria-label', t('pause'));
  $('play').querySelector('path').setAttribute('d', 'M5 4H10V20H5ZM14 4H19V20H14Z');
  function tick(now) {
    frame += Math.min(150, now - previous) * +$('speed').value / (1000 * spec.dt);
    previous = now;
    if (Math.floor(frame) !== step) seek(Math.floor(frame));
    if (step >= spec.steps) jump(step);
    else animation = requestAnimationFrame(tick);
  }
  animation = requestAnimationFrame(tick);
  link();
}

function showRecording(rewind = false) {
  pause();
  const id = state.experiment;
  spec = scene(id, state.dimension, state.config);
  analysis.load(spec, pair(), results, t);
  for (const el of document.querySelectorAll('[data-case]')) el.setAttribute('aria-pressed', el.dataset.case === id);
  $('warpNote').hidden = !pair().includes('warp');
  $('time').max = spec.steps;
  for (const button of ['play', 'time', 'restart', 'speed']) $(button).disabled = !analysis.ready();
  for (const { key, view, panel } of views) {
    const p = byId(state[key]), row = results.get(p.id);
    const data = row?.frames?.[id];
    panel.querySelector('.version').textContent = p.type + ' · ' + p.version + (row?.retained ? ' · ' + t('retained') : '');
    const msg = panel.querySelector('.message');
    msg.hidden = !!data;
    msg.textContent = row?.error ? t('failed') + ' · ' + row.error
      : p.stackOnly && id !== 'stack' ? t('unavailable') : active?.id === p.id ? t('loading') + '…' : t('waiting');
    const result = panel.querySelector('.result');
    result.hidden = !data;
    const warning = panel.querySelector('.warning');
    const condition = data && id === 'stack' ? stackStatus(row.metrics) : null;
    warning.hidden = !condition || condition === 'settled';
    if (!warning.hidden) {
      warning.textContent = t('final') + ' · ' + (row.metrics.escaped ? row.metrics.escaped + ' ' : '') + t(condition);
    }
    if (data) {
      const m = row.metrics;
      const number = { stack: format(row.timing.medianMs) + ' ms', flight: format(m.flightErrorMm, m.flightErrorMm < 0.01 ? 5 : 2) + ' mm',
        bounce: format(m.effectiveE), collision: format(m.relativeE) }[id];
      result.querySelector('.metric').textContent = t(id + 'Metric');
      result.querySelector('b').textContent = number;
    }
    view.load(spec, data);
  }
  seek(rewind ? 0 : step);
  link();
}

function addCell(tr, value, className = '') {
  const td = tr.insertCell();
  td.textContent = value;
  td.className = className;
  return td;
}

function board() {
  const subset = group();
  const done = subset.filter(p => results.has(p.id));
  const rows = $('rows');
  const selection = new Set(pair());
  rows.replaceChildren();
  if (sorted) subset.sort((a, b) =>
    (results.get(a.id)?.timing?.medianMs ?? Infinity) - (results.get(b.id)?.timing?.medianMs ?? Infinity));
  $('sort').parentNode.setAttribute('aria-sort', sorted ? 'ascending' : 'none');
  $('sort').textContent = t('cost') + (sorted ? ' ↑' : ' ↕');
  const max = Math.max(...done.map(p => results.get(p.id)?.timing?.medianMs || 0), 0.001);
  for (const p of subset) {
    const row = results.get(p.id), timing = row?.timing, m = row?.metrics;
    const tr = rows.insertRow();
    tr.dataset.id = p.id;
    if (selection.has(p.id)) tr.className = state.left === p.id ? 'selected-a' : 'selected-b';
    const cell = addCell(tr, '', 'name');
    for (const [i, key] of ['left', 'right'].entries()) {
      const btn = document.createElement('button');
      btn.textContent = i ? 'B' : 'A';
      btn.setAttribute('aria-label', t(key) + ' · ' + p.name);
      btn.setAttribute('aria-pressed', state[key] === p.id);
      btn.disabled = !!active;
      btn.onclick = () => selectEngine(key, p.id);
      cell.append(btn);
    }
    const label = document.createElement('a');
    label.href = p.source ? 'https://github.com/' + p.source : 'https://www.npmjs.com/package/' + p.pkg;
    label.target = '_blank';
    label.rel = 'noopener';
    label.textContent = p.name;
    const version = document.createElement('small');
    version.textContent = p.type + ' · ' + p.version;
    if (row?.recordedAt) version.title = row.recordedAt;
    if (row?.retained) {
      version.className = 'retained';
      version.textContent += ' · ' + t('retained');
    }
    label.append(version);
    cell.append(label);
    const cost = addCell(tr, format(timing?.medianMs), 'cost');
    if (timing) cost.style.setProperty('--width', (100 * timing.medianMs / max) + '%');
    addCell(tr, timing ? format(timing.q1Ms) + '–' + format(timing.q3Ms) : '—');
    addCell(tr, format(m?.flightErrorMm, m?.flightErrorMm < 0.01 ? 5 : 3));
    for (const value of [m?.effectiveE, m?.relativeE, m?.meanY]) addCell(tr, format(value));
    const status = m ? stackStatus(m) : row?.error ? 'failed' : active?.id === p.id ? 'loading' : 'waiting';
    const tag = addCell(tr, (m?.escaped ? m.escaped + ' ' : '') + t(status), status);
    if (row?.error) tag.title = row.error;
  }
  $('completed').textContent = done.filter(p => results.get(p.id).metrics).length + ' / ' + subset.length;
  for (const id of ['csv', 'json']) $(id).disabled = results.size === 0 || !!active;
  for (const id of ['pair', 'group', 'all']) $(id).hidden = !!active;
  for (const el of document.querySelectorAll('#dimensions button, .engine select, .controls select')) el.disabled = !!active;
  $('stop').hidden = $('progress').parentElement.hidden = !active;
  if (!active) $('status').textContent = t(stopped ? 'stopped' : results.size ? 'ready' : 'choose');
}

async function run(ids, autoPlay = true) {
  if (active) return;
  // Jolt reserves a fixed 128 MiB heap at startup. In a batch give it
  // first use of memory instead of starting it behind several WASM heaps.
  if (ids.length > 2 && ids.includes('jolt')) ids = ['jolt', ...ids.filter(id => id !== 'jolt')];
  stopped = false;
  const controller = new AbortController();
  active = { controller };
  pause();
  $('progress').max = ids.length;
  $('progress').value = 0;
  // Hold the previous row until a fresh recording is available. Cancelling
  // a batch should keep the profiles it never reached.
  const previous = new Map();
  for (const id of ids) {
    if (results.has(id)) previous.set(id, results.get(id));
    results.delete(id);
  }
  for (const [index, id] of ids.entries()) {
    // Give the browser a rendering turn to retire the previous worker and
    // release its WASM memory. No waiting is included in the timed samples.
    if (index && document.visibilityState === 'visible') {
      await new Promise(resolve => requestAnimationFrame(resolve));
    }
    if (controller.signal.aborted) break;
    active.id = id;
    board();
    if (pair().includes(id)) showRecording(true);
    const prefix = (index + 1) + ' / ' + ids.length + ' · ' + byId(id).name + ' · ';
    $('status').textContent = prefix + t('loading') + '…';
    try {
      const row = await runProfile(id, state.config, {
        signal: controller.signal,
        onProgress({ stage, round }) {
          const info = stage !== 'timing' ? t(stage) : round ? t('timing') + ' ' + round + '/' + state.config.trials : t('warm');
          $('status').textContent = prefix + info;
        },
      });
      results.set(id, { ...row, recordedAt: new Date().toISOString() });
    } catch (error) {
      if (controller.signal.aborted) break;
      results.set(id, { id, error: error.message.split('\n')[0].slice(0, 180), recordedAt: new Date().toISOString() });
    }
    previous.delete(id);
    $('progress').value = index + 1;
  }
  stopped = controller.signal.aborted;
  if (stopped) {
    for (const [id, row] of previous) if (!results.has(id)) results.set(id, { ...row, retained: true });
  }
  active = null;
  board();
  showRecording(true);
  if (initialStep !== null) {
    const frame = initialStep;
    initialStep = null;
    jump(frame);
  } else if (autoPlay && !stopped && analysis.ready() && !matchMedia('(prefers-reduced-motion: reduce)').matches) play();
}

function selectEngine(key, id) {
  if (active || state[key] === id) return;
  const other = key === 'left' ? 'right' : 'left';
  if (state[other] === id) state[other] = state[key];
  state[key] = id;
  if (byId(id).stackOnly) state.experiment = 'stack';
  updateSelectors();
  ensurePair();
}

function ensurePair() {
  const missing = pair().filter(id => !results.get(id)?.metrics);
  if (missing.length) return run(missing);
  board();
  showRecording(true);
}

function download(type) {
  const data = {
    exported: new Date().toISOString(), config: state.config,
    rows: [...results.values()].map(summary),
  };
  const text = type === 'csv' ? csv(data) : JSON.stringify(data, null, 2);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: type === 'csv' ? 'text/csv;charset=utf-8' : 'application/json' }));
  a.download = 'physx-lab-' + state.config.count + '-' + state.config.hz + 'hz.' + type;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

function saveLanguage() {
  try { localStorage.setItem('physx-lang', lang); } catch { /* optional */ }
}
$('workbench').onclick = $('home').onclick = saveLanguage;
$('lang').onclick = () => {
  lang = lang === 'zh' ? 'en' : 'zh';
  saveLanguage();
  localize();
};
$('how').onclick = () => { $('method').open = true; };
for (const el of document.querySelectorAll('[data-dim]')) el.onclick = () => {
  if (+el.dataset.dim === state.dimension) return;
  const next = setup('?dim=' + el.dataset.dim);
  Object.assign(state, { dimension: next.dimension, left: next.left, right: next.right });
  updateSelectors();
  ensurePair();
};
for (const el of document.querySelectorAll('[data-case]')) el.onclick = () => {
  state.experiment = el.dataset.case;
  showRecording(true);
};
for (const key of Object.keys(options)) $(key).onchange = () => {
  state.config[key] = +$(key).value;
  results.clear();
  run(pair());
};
for (const { key, select } of views) select.onchange = () => selectEngine(key, select.value);
$('play').onclick = play;
$('restart').onclick = () => jump(0);
$('time').oninput = () => jump(+$('time').value);
$('sort').onclick = () => { sorted = !sorted; board(); };
$('pair').onclick = () => run(pair());
$('group').onclick = () => run(group().map(p => p.id));
$('all').onclick = () => run([...group(), ...profiles.filter(p => p.dimension !== state.dimension)].map(p => p.id));
$('stop').onclick = () => active?.controller.abort();
for (const type of ['csv', 'json']) $(type).onclick = () => download(type);
new ResizeObserver(() => {
  if (!spec) return;
  views.forEach(({ view }) => view.fit());
  seek(step);
}).observe(document.querySelector('.bench'));
localize();
ensurePair();
