import { captureWindow, intervalChannels, intervalStats } from './interval.js';
import { displayScale, number, plotInterval, sampleIndex } from './interval-plot.js';
import { $, on, updateRange } from './ui.js';

export function bindInterval(history, context) {
  const canvas = $('rangeChart');
  const channel = $('channel');
  const start = $('sampleA'), end = $('sampleB');
  let snapshot, channels, values, scale;

  function show(enabled) {
    const { t, live } = context();
    $('liveMode').setAttribute('aria-pressed', !enabled);
    $('rangeMode').setAttribute('aria-pressed', enabled);
    $('intervalPanel').hidden = !enabled;
    $('scopeLarge').hidden = $('liveHint').hidden = enabled;
    $('bodyTable').hidden = enabled || !live;
    $('csvModal').title = $('csvModal').querySelector('span').textContent = enabled ? t.intervalCsv : t.csv;
    if (enabled) capture();
    else snapshot = null;
  }

  function capture() {
    const { through, t, id } = context();
    snapshot = { ...captureWindow(history, through), id };
    const prior = channel.value;
    channels = intervalChannels(snapshot.rows, t);
    channel.replaceChildren(...channels.map(c => new Option(c.label, c.key)));
    if (channels.some(c => c.key === prior)) channel.value = prior;
    start.max = end.max = snapshot.rows.length - 1;
    start.value = 0;
    end.value = end.max;
    start.disabled = end.disabled = snapshot.rows.length < 2;
    read();
  }

  function read() {
    const current = channels[channel.selectedIndex];
    values = snapshot.rows.map(current.read);
    scale = displayScale(values);
    $('intervalPanel').classList.toggle('precise', !!scale.origin);
    $('energyHint').hidden = !['ke', 'total', 'pe', 'linear', 'rotational'].includes(current.key);
    render();
  }

  function render() {
    if (!snapshot) return;
    const { seconds } = snapshot;
    const a = +start.value, b = +end.value;
    const stats = intervalStats(values, a, b);
    const value = n => number(n, scale.precision);
    const time = i => i === undefined ? '' : number(seconds[i], 8) + ' s';
    for (const [label, i, slider] of [['A', a, start], ['B', b, end]]) {
      $('time' + label).textContent = time(i);
      $('value' + label).textContent = label + ' ' + value(values[i]);
      slider.setAttribute('aria-valuetext', time(i) + ', ' + value(values[i]));
      updateRange(slider);
    }
    $('valid').textContent = stats.count + ' / ' + (b - a + 1);
    $('intervalDelta').textContent = number(stats.delta);
    $('intervalMean').textContent = value(stats.mean);
    $('intervalDuration').textContent = 'Δt ' + number(seconds[b] - seconds[a]) + ' s';
    $('intervalMin').textContent = value(values[stats.min]);
    $('intervalMax').textContent = value(values[stats.max]);
    $('minTime').textContent = time(stats.min);
    $('maxTime').textContent = time(stats.max);
    plotInterval(canvas, seconds, values, a, b, scale);
  }

  channel.onchange = read;
  start.oninput = () => { if (+start.value > +end.value) end.value = start.value; render(); };
  end.oninput = () => { if (+end.value < +start.value) start.value = end.value; render(); };
  let anchor;
  canvas.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    anchor = sampleIndex(canvas, event.clientX, values.length);
    start.value = end.value = anchor;
    render();
  };
  canvas.onpointermove = event => {
    if (!canvas.hasPointerCapture(event.pointerId)) return;
    const i = sampleIndex(canvas, event.clientX, values.length);
    start.value = Math.min(anchor, i);
    end.value = Math.max(anchor, i);
    render();
  };
  new ResizeObserver(render).observe(canvas);
  on('allSamples', () => { start.value = 0; end.value = end.max; render(); });
  on('rangeMode', () => { if (!snapshot) show(true); });
  on('liveMode', () => show(false));
  on('refreshSamples', capture);
  $('dataModal').addEventListener('close', () => show(false));
  on('csvModal', () => {
    if (!snapshot) history.exportCsv(context().id);
    else history.exportInterval(snapshot.id, snapshot.rows.slice(+start.value, +end.value + 1), snapshot.profile);
  });
}
