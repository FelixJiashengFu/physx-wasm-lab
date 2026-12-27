import { loadWarp } from './runtime.js';
import { encounter, counts, defaults, END, PASSAGE, settings, timeAt, csv } from './encounter.js';
import { sky } from './sky.js';
import { frameAt, plot } from './graph.js';
import { warpText } from './i18n.js';

const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const offline = Boolean(globalThis.labPreviews);
let lang = params.get('lang') === 'en' ? 'en' : 'zh';
try { if (!params.has('lang') && localStorage.getItem('physx-lang') === 'en') lang = 'en'; } catch { /* optional */ }
let t, model, view, reactor, pending = 0, target = 0, playing = false, previous = 0, carry = 0;
let config = settings(Object.fromEntries(params));
const paused = params.get('paused') === '1' || matchMedia('(prefers-reduced-motion: reduce)').matches;
const sliders = ['tilt', 'peri', 'ratio'];

function link() {
  const query = new URLSearchParams({ lang, ...config });
  if (offline) query.set('view', 'warp');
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
  link();
  invalidate();
}

function controls() {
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
  if (value && target === END) target = 0;
  label($('play'), value ? 'pause' : 'play');
  $('play').querySelector('path').setAttribute('d', value ? 'M5 4H10V20H5ZM14 4H19V20H14Z' : 'M6 4 20 12 6 20Z');
  link();
  invalidate();
}

function seek(frame) {
  target = Math.min(END, Math.max(0, Math.round(frame) || 0));
  if (model.frame !== target) busy(true);
  play(false);
}

function busy(value) {
  $('loading').hidden = !value;
  if (value && $('loading').textContent !== t('seeking')) $('loading').textContent = t('seeking');
  if ($('csv').disabled !== value) $('csv').disabled = $('png').disabled = value;
}

function change(options) {
  busy(true);
  config = settings(options);
  controls();
  model = encounter(reactor, config);
  previous = carry = 0;
  link();
  invalidate();
}

function paint() {
  const metric = model.metric;
  view.draw(model, $('paths').checked);
  plot($('graph'), model, metric);
  $('time').value = target;
  $('clock').textContent = timeAt(target).toFixed(1) + ' Myr';
  $('time').setAttribute('aria-valuetext', $('clock').textContent);
  $('separation').textContent = metric.separationKpc.toFixed(2) + ' kpc';
  $('aValue').textContent = metric.primaryPct.toFixed(2) + '%';
  $('bValue').textContent = metric.companionPct.toFixed(2) + '%';
  $('command').textContent = 'python examples/warp_lab/native.py --device cuda --stars ' + config.stars +
    ' --peri ' + config.peri + ' --ratio ' + config.ratio + ' --tilt ' + config.tilt + ' --steps ' + model.frame;
}

function tick(now) {
  pending = 0;
  if (!model) return;
  if (playing && model.frame === target && previous) {
    carry += Math.max(0, Math.min(100, now - previous)) * .06 * +$('speed').value;
    target = Math.min(END, target + Math.floor(carry));
    carry %= 1;
  }
  previous = now;
  const ready = model.move(target, 24);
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
  a.download = 'warp-flyby-' + frame + '.' + extension;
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
  $('graph').onclick = event => seek(frameAt($('graph'), event));
  $('stars').onchange = () => change({ ...config, stars: +$('stars').value });
  $('paths').onchange = invalidate;
  $('resetView').onclick = () => view.reset();
  $('topView').onclick = () => view.reset(true);
  $('defaults').onclick = () => change(defaults);
  for (const key of sliders) $(key).oninput = () => change({ ...config, [key]: +$(key).value });
  for (const el of document.querySelectorAll('[data-tilt]')) el.onclick = () => change({ ...config, tilt: +el.dataset.tilt });
  $('csv').onclick = () => download(new Blob([csv(model)], { type: 'text/csv;charset=utf-8' }), 'csv', model.frame);
  $('png').onclick = () => {
    const frame = model.frame;
    view.draw(model, $('paths').checked);
    $('space').toBlob(blob => { if (blob) download(blob, 'png', frame); });
  };
  document.addEventListener('keydown', event => {
    if (event.ctrlKey || event.altKey || event.metaKey || event.target.matches('input,select')) return;
    if (event.code === 'Space' && event.target.matches('button,a,summary')) return;
    if (event.code === 'KeyP' || event.code === 'Space') play(!playing);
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
  $('lang').onclick = () => {
    lang = lang === 'zh' ? 'en' : 'zh';
    try { localStorage.setItem('physx-lang', lang); } catch { /* optional */ }
    language();
  };
  $('workbench').onclick = $('home').onclick = () => {
    try { localStorage.setItem('physx-lang', lang); } catch { /* optional */ }
  };
  language();
  controls();
  const binary = globalThis.labWarpWasm ?? await fetch('./vendor/engines/warp.wasm').then(response => {
    if (!response.ok) throw Error('Warp HTTP ' + response.status);
    return response.arrayBuffer();
  });
  // The viewer owns one reactor and re-seeds every tracer on a setup change.
  const factory = await loadWarp(binary);
  reactor = factory();
  view = sky($('space'), $('scale'), invalidate);
  model = encounter(reactor, config);
  bind();
  $('play').disabled = false;
  play(!paused);
}

start().catch(error => {
  $('loading').hidden = false;
  $('loading').textContent = t('error');
  for (const control of document.querySelectorAll('.flyby :is(input, select, button)')) control.disabled = true;
  console.error(error);
});
