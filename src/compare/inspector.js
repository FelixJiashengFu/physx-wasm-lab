import { compareFrames, crossing, traceCsv } from './diagnostics.js';
import { graphFrame, plot } from './replay.js';
import { series } from './results.js';

const $ = id => document.getElementById(id);
const mm = n => (n && n < .001 ? n.toExponential(2) : +n.toPrecision(4)) + ' mm';

export function inspector(query, jump, changed) {
  const graph = $('graph');
  const modes = [...document.querySelectorAll('[data-chart]')];
  const rings = document.querySelectorAll('.stage .body-ring');
  let mode = modes.find(el => el.dataset.chart === query.get('chart'))?.dataset.chart ?? 'signal';
  const limit = $('threshold');
  if ([...limit.options].some(o => o.value === query.get('limit'))) limit.value = query.get('limit');
  let spec, data, signals, t, pair, first;
  const ready = () => signals.some(Boolean);
  const at = i => (spec.dt * i).toFixed(3) + ' s';
  const currentMode = () => data && (mode !== 'ideal' || data.errorA.length) ? mode : 'signal';

  function labels() {
    const selected = currentMode();
    for (const el of modes) {
      el.setAttribute('aria-pressed', el.dataset.chart === selected);
      el.disabled = el.dataset.chart !== 'signal' && !data;
      el.hidden = el.dataset.chart === 'ideal' && spec.id === 'stack';
    }
    const key = selected === 'signal' ? spec.id : selected;
    $('signal').textContent = t(key + 'Series') + (selected === 'signal' ? ' (m)' : ' (mm)');
    $('caption').textContent = t(key + 'Caption');
    $('keyA').textContent = selected === 'gap' ? 'RMS' : 'A';
    $('keyB').textContent = selected === 'gap' ? t('worst') : 'B';
    $('inspector').hidden = !data;
    if (!data) return;
    first = crossing(data, +limit.value);
    $('firstGap').disabled = first < 0;
    $('firstAt').textContent = first < 0 ? t('none') : at(first);
    $('peakAt').textContent = mm(data.rms[data.peak]) + ' · ' + at(data.peak);
    $('peakGap').disabled = data.rms[data.peak] === 0;
  }

  function select(value, frame) {
    mode = value;
    labels();
    if (frame !== undefined) jump(frame);
    else changed();
  }
  for (const button of modes) button.onclick = () => select(button.dataset.chart);
  limit.onchange = () => { labels(); changed(); };
  $('firstGap').onclick = () => select('gap', first);
  $('peakGap').onclick = () => select('gap', data.peak);
  $('traceCsv').onclick = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([traceCsv(spec, pair, data)], { type: 'text/csv;charset=utf-8' }));
    a.download = ['trace', spec.id, ...pair, (1 / spec.dt) + 'hz'].join('-') + '.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  };

  function pointer(event) {
    if (ready()) jump(graphFrame(graph.getBoundingClientRect(), event.clientX, spec.steps));
  }
  graph.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0 || !ready()) return;
    graph.setPointerCapture(event.pointerId);
    pointer(event);
  };
  graph.onpointermove = event => { if (graph.hasPointerCapture(event.pointerId)) pointer(event); };
  graph.onkeydown = event => {
    if (!ready()) return;
    const i = +$('time').value;
    const target = { ArrowLeft: i - 1, ArrowRight: i + 1, ArrowUp: i + 1, ArrowDown: i - 1,
      Home: 0, End: spec.steps, PageUp: i + 10, PageDown: i - 10 }[event.key];
    if (!Number.isFinite(target)) return;
    event.preventDefault();
    jump(target);
  };
  return {
    ready,
    link(params) {
      if (mode !== 'signal') params.set('chart', mode);
      if (limit.value !== '1') params.set('limit', limit.value);
    },
    load(experiment, engines, results, translate) {
      spec = experiment;
      t = translate;
      pair = engines;
      const rows = pair.map(id => results.get(id));
      data = compareFrames(spec, ...rows.map(row => row?.frames?.[spec.id]));
      signals = data?.signals ?? rows.map(row => series(row, spec.id));
      graph.tabIndex = ready() ? 0 : -1;
      graph.setAttribute('aria-disabled', !ready());
      graph.setAttribute('aria-valuemax', spec.steps);
      labels();
    },
    draw(step, views) {
      const selected = currentMode();
      const highlight = selected === 'gap' ? data.body[step] : 0;
      const lines = selected === 'signal' ? signals : selected === 'gap'
        ? [data.rms, data.worst] : [data.errorA, data.errorB];
      views.forEach(({ view }, i) => {
        const xy = view.draw(step, highlight);
        const ring = rings[i];
        ring.hidden = !xy || xy.some(n => n < 0 || n > 1);
        if (!ring.hidden) {
          ring.style.left = 100 * xy[0] + '%';
          ring.style.top = 100 * xy[1] + '%';
        }
        const value = lines[i]?.[step];
        const body = i && highlight ? ' · #' + highlight : '';
        $(i ? 'valB' : 'valA').textContent = !Number.isFinite(value) ? '—'
          : selected === 'signal' ? value.toFixed(3) + ' m' : mm(value) + body;
      });
      if (data) $('rms').textContent = mm(data.rms[step]);
      graph.setAttribute('aria-valuenow', step);
      const values = ['A', 'B'].map(key => $('key' + key).textContent + ' ' + $('val' + key).textContent);
      graph.setAttribute('aria-valuetext', [at(step), ...values].join(', '));
      plot(graph, spec, lines, step, selected);
    },
  };
}
