import { loadWarp } from './runtime.js';
import { flybys, pairedCsv, comparisonTilt } from './paired.js';
import { labelledPair } from './export.js';
import { counts, defaults, END, PASSAGE, settings, timeAt, csv, refinements, DT, MYR } from './encounter.js';
import { sky } from './sky.js';
import { createScan } from './scan-ui.js';
import { frameAt, plot } from './graph.js';
import { warpText } from './i18n.js';

const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const offline = Boolean(globalThis.labPreviews);
let lang = params.get('lang') === 'en' ? 'en' : 'zh';
try { if (!params.has('lang') && localStorage.getItem('physx-lang') === 'en') lang = 'en'; } catch { /* optional */ }
let t, model, peer, view, worlds, scan, pending = 0, target = 0, playing = false, previous = 0, carry = 0;
let config = settings(Object.fromEntries(params));
let versus = comparisonTilt(params.get('vs'));
const paused = params.get('paused') === '1' || matchMedia('(prefers-reduced-motion: reduce)').matches;
const sliders = ['tilt', 'peri', 'ratio'];

function link() {
  const query = new URLSearchParams({ lang, ...config });
  if (offline) query.set('view', 'warp');
  if (versus !== null) query.set('vs', versus);
  if (!playing) { query.set('frame', target); query.set('paused', 1); }
  try { history.replaceState(null, '', '?' + query); } catch { /* file history can be read-only */ }
  $('workbench').href = $('home').href = offline ? location.pathname : './index.html';
  $('measure').href = (offline ? '' : './measure.html') + '?scene=bridge&lang=' + lang;
  $('compare').href = $('runPair').href = (offline ? '?view=compare&' : './compare.html?') +
    'lang=' + lang + '&dim=3&a=physx&b=warp&case=stack';
}

function label(button, key) {
  button.title = t(key);
  button.setAttribute('aria-label', button.title);
}

function language() {
  t = warpText(lang);
  document.documentElement.lang = lang === 'en' ? 'en' : 'zh-CN';
  document.title = t('title') + ' · NVIDIA Warp · PhysX Lab';
  $('lang').textContent = lang === 'en' ? '中文' : 'EN';
  for (const el of document.querySelectorAll('[data-t]')) el.textContent = t(el.dataset.t);
  for (const el of document.querySelectorAll('[data-label]')) el.setAttribute('aria-label', t(el.dataset.label));
  for (const el of document.querySelectorAll('[data-title]')) label(el, el.dataset.title);
  label($('play'), playing ? 'pause' : 'play');
  controls();
  link();
  invalidate();
}

function controls() {
  scan?.(config, t);
  const paired = versus !== null;
  document.querySelector('.flyby').classList.toggle('paired', paired);
  $('single').setAttribute('aria-pressed', !paired);
  $('paired').setAttribute('aria-pressed', paired);
  for (const id of ['vsLabel', 'pairInfo', 'pairLabels', 'peerCommand']) $(id).hidden = !paired;
  $('singleHint').hidden = paired;
  $('signal').textContent = t(paired ? 'pairSignal' : 'signal');
  $('graph').setAttribute('aria-label', t(paired ? 'pairGraph' : 'graph'));
  $('labelA').textContent = paired ? config.tilt + '°' : 'A';
  $('labelB').textContent = paired ? versus + '°' : 'B';
  if (paired) {
    $('vs').value = versus;
    $('vsValue').textContent = versus + '°';
    $('vs').setAttribute('aria-valuetext', versus + '°');
  }
  for (const key of Object.keys(config)) $(key).value = config[key];
  $('tiltValue').textContent = config.tilt + '°';
  $('periValue').textContent = config.peri + ' kpc';
  $('ratioValue').textContent = config.ratio.toFixed(2);
  for (const key of sliders) $(key).setAttribute('aria-valuetext', $(key + 'Value').textContent);
  for (const el of document.querySelectorAll('[data-tilt]')) {
    el.setAttribute('aria-pressed', +el.dataset.tilt === config.tilt);
  }
}

function play(value) {
  playing = value;
  previous = carry = 0;
  if (value && target === END && model.frame === END && (!peer || peer.frame === END)) target = 0;
  label($('play'), value ? 'pause' : 'play');
  $('play').querySelector('path').setAttribute('d', value ? 'M5 4H10V20H5ZM14 4H19V20H14Z' : 'M6 4 20 12 6 20Z');
  link();
  invalidate();
}

function seek(frame) {
  target = Math.min(END, Math.max(0, Math.round(frame) || 0));
  if (model.frame !== target || (peer && peer.frame !== target)) busy(true);
  play(false);
}

function busy(value) {
  $('loading').hidden = !value;
  if (value) {
    const frame = Math.min(model?.frame ?? 0, peer?.frame ?? END, target);
    const label = t('seeking') + ' · ' + frame + ' / ' + target;
    if ($('loading').textContent !== label) $('loading').textContent = label;
  }
  if ($('csv').disabled !== value) $('csv').disabled = $('png').disabled = value;
}

function change(options, reference = versus) {
  versus = reference;
  busy(true);
  config = settings(options);
  controls();
  worlds.set(config, versus);
  ({ model, peer } = worlds);
  previous = carry = 0;
  link();
  invalidate();
}

function command(tilt) {
  const steps = config.substeps > 1 ? ' --substeps ' + config.substeps : '';
  return 'python examples/warp_lab/native.py --device cuda' + steps + ' --stars ' + config.stars +
    ' --peri ' + config.peri + ' --ratio ' + config.ratio + ' --tilt ' + tilt + ' --steps ' + model.frame;
}

function paint() {
  const metric = model.metric, other = peer?.metric;
  view.draw(model, $('paths').checked, peer);
  plot($('graph'), model, metric, peer, other);
  $('time').value = target;
  $('clock').textContent = timeAt(target).toFixed(1) + ' Myr';
  $('time').setAttribute('aria-valuetext', $('clock').textContent);
  $('separation').textContent = metric.separationKpc.toFixed(2) + ' kpc';
  const a = (peer ? metric.companionPct : metric.primaryPct).toFixed(2) + '%';
  const b = (other ?? metric).companionPct.toFixed(2) + '%';
  $('aValue').textContent = a;
  $('bValue').textContent = b;
  $('graph').setAttribute('aria-valuenow', target);
  $('graph').setAttribute('aria-valuetext', [$('clock').textContent, $('labelA').textContent + ' ' + a,
    $('labelB').textContent + ' ' + b].join(', '));
  $('command').textContent = command(config.tilt);
  if (peer) {
    const diff = metric.companionPct - other.companionPct;
    $('diffValue').textContent = (diff > 0 ? '+' : '') + diff.toFixed(2) + t('pp');
    $('runOne').textContent = config.tilt + '°  ·  B ' + a;
    $('runTwo').textContent = versus + '°  ·  B ' + b;
    $('peerCommand').textContent = command(versus);
  }
}

function tick(now) {
  pending = 0;
  if (!model) return;
  if (playing && model.frame === target && (!peer || peer.frame === target) && previous) {
    carry += Math.max(0, Math.min(100, now - previous)) * .06 * +$('speed').value;
    target = Math.min(END, target + Math.floor(carry));
    carry %= 1;
  }
  previous = now;
  const budget = Math.min(32, Math.ceil(720000 / config.stars / config.substeps / (peer ? 2 : 1)));
  const ready = worlds.move(target, budget);
  busy(!ready);
  if (ready) paint();
  if (ready && playing && model.frame === END) play(false);
  if (playing || !ready) invalidate();
}

function invalidate() {
  if (!pending) pending = requestAnimationFrame(tick);
}

function download(blob, extension, frame) {
  const a = document.createElement('a');
  const rate = config.substeps > 1 ? '-' + config.substeps + 'x' : '';
  a.download = (peer ? 'warp-pair-' : 'warp-flyby-') + frame + rate + '.' + extension;
  a.href = URL.createObjectURL(blob);
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

function bind() {
  $('play').onclick = () => play(!playing);
  $('restart').onclick = () => seek(0);
  $('passage').onclick = () => seek(PASSAGE);
  $('tails').onclick = () => seek(PASSAGE + 240);
  $('time').oninput = () => seek(+$('time').value);
  const graph = $('graph');
  graph.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0) return;
    graph.setPointerCapture(event.pointerId);
    seek(frameAt(graph, event));
  };
  graph.onpointermove = event => {
    if (graph.hasPointerCapture(event.pointerId)) seek(frameAt(graph, event));
  };
  graph.onkeydown = event => {
    const frame = { ArrowLeft: target - 1, ArrowRight: target + 1, ArrowUp: target + 1, ArrowDown: target - 1,
      Home: 0, End: END, PageUp: target + 6, PageDown: target - 6 }[event.key];
    if (!Number.isFinite(frame)) return;
    event.preventDefault();
    seek(frame);
  };
  $('single').onclick = () => change(config, null);
  $('paired').onclick = () => {
    if (!peer) change(config, config.tilt > 90 ? 25 : 155);
  };
  $('vs').oninput = () => change(config, +$('vs').value);
  for (const key of ['stars', 'substeps']) {
    $(key).onchange = () => change({ ...config, [key]: +$(key).value });
  }
  $('paths').onchange = invalidate;
  $('resetView').onclick = () => view.reset();
  $('topView').onclick = () => view.reset(true);
  $('defaults').onclick = () => change(defaults, peer ? 155 : null);
  for (const key of sliders) $(key).oninput = () => change({ ...config, [key]: +$(key).value });
  for (const el of document.querySelectorAll('[data-tilt]')) el.onclick = () => change({ ...config, tilt: +el.dataset.tilt });
  $('csv').onclick = () => {
    const data = peer ? pairedCsv(model, peer) : csv(model);
    download(new Blob([data], { type: 'text/csv;charset=utf-8' }), 'csv', model.frame);
  };
  $('png').onclick = () => {
    const frame = model.frame;
    const panels = view.draw(model, $('paths').checked, peer);
    const canvas = peer ? labelledPair($('space'), panels) : $('space');
    canvas.toBlob(blob => { if (blob) download(blob, 'png', frame); });
  };
  document.addEventListener('keydown', event => {
    if (event.ctrlKey || event.altKey || event.metaKey || event.target.matches('input,select')) return;
    if (event.code === 'Space' && event.target.matches('button,a,summary')) return;
    if (event.code === 'KeyP' || event.code === 'Space') play(!playing);
    else if (event.code === 'Comma') seek(target - 1);
    else if (event.code === 'Period') seek(target + 1);
    else if (event.code === 'KeyC') view.reset();
    else return;
    event.preventDefault();
  });
  const observer = new ResizeObserver(invalidate);
  for (const id of ['space', 'graph']) observer.observe($(id));
}

async function start() {
  target = Math.max(0, Math.min(END, Math.round(+params.get('frame')) || 0));
  $('stars').replaceChildren(...counts.map(n => new Option(n.toLocaleString('en-US'), n)));
  $('substeps').replaceChildren(...refinements.map(n => new Option(n + ' × ' + (DT * MYR / n).toFixed(3) + ' Myr', n)));
  $('lang').onclick = () => {
    lang = lang === 'zh' ? 'en' : 'zh';
    try { localStorage.setItem('physx-lang', lang); } catch { /* optional */ }
    language();
  };
  $('workbench').onclick = $('home').onclick = () => {
    try { localStorage.setItem('physx-lang', lang); } catch { /* optional */ }
  };
  language();
  const binary = globalThis.labWarpWasm ?? await fetch('./vendor/engines/warp.wasm').then(response => {
    if (!response.ok) throw Error('Warp HTTP ' + response.status);
    return response.arrayBuffer();
  });
  worlds = flybys(await loadWarp(binary));
  view = sky($('space'), $('scale'), invalidate);
  worlds.set(config, versus);
  ({ model, peer } = worlds);
  scan = createScan(binary, () => play(false), (frame, tilt, reference) => {
    seek(frame);
    change({ ...config, tilt }, reference);
    $('space').focus({ preventScroll: true });
    document.querySelector('.flyby').scrollIntoView({ block: 'start' });
  });
  scan(config, t);
  bind();
  $('single').disabled = $('paired').disabled = $('play').disabled = false;
  play(!paused);
}

start().catch(error => {
  $('loading').hidden = false;
  $('loading').textContent = t('error');
  for (const control of document.querySelectorAll('.flyby :is(input, select, button)')) control.disabled = true;
  console.error(error);
});
