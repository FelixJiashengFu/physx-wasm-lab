import { SAMPLE, PASSAGE, END, timeAt } from './encounter.js';
import { sameOrbit } from './paired.js';
import { angles, columns, sampleAt, scanCsv, extremes } from './scan.js';

const $ = id => document.getElementById(id);
const pct = n => n.toFixed(2) + '%';
const time = col => timeAt(col * SAMPLE).toFixed(1) + ' Myr';
const centre = col => (col + .5) / columns * 100 + '%';
const ramp = [[0, '#0c1939'], [.10, '#154a85'], [.25, '#09838c'], [.4, '#61be95'],
  [.6, '#d8dc73'], [1, '#ffdfaa']];

function colourScale() {
  const key = document.querySelector('.colour-scale i');
  key.style.background = 'linear-gradient(to right,' + ramp.map(([k, c]) => c + ' ' + k * 100 + '%').join(',') + ')';
  const palette = document.createElement('canvas');
  palette.width = 1001;
  palette.height = 1;
  const c = palette.getContext('2d');
  const gradient = c.createLinearGradient(0, 0, palette.width, 0);
  for (const [stop, color] of ramp) gradient.addColorStop(stop, color);
  c.fillStyle = gradient;
  c.fillRect(0, 0, palette.width, 1);
  return palette;
}

export function createScan(binary, pause, open) {
  const palette = colourScale();
  const rows = [], buttons = [];
  let t, config, worker, url, status = '', range;
  const slider = $('scanTime');
  const column = () => +slider.value / SAMPLE;
  const complete = () => rows.length === angles.length;

  function selectTime() {
    const col = column();
    $('scanClock').textContent = time(col);
    slider.setAttribute('aria-valuetext', time(col));
    $('scanRows').style.setProperty('--sample', centre(col));
    for (const [i, row] of rows.entries()) {
      const value = pct(row.samples[col].companionPct);
      buttons[i].lastElementChild.textContent = value;
      buttons[i].setAttribute('aria-label', row.tilt + '° · ' + time(col) + ' · B ' + value);
    }
    range = complete() ? extremes(rows, col) : null;
    $('scanCompare').disabled = !range?.gap;
    $('scanStats').textContent = !range ? '' : range.gap === 0 ? t('scanEqual') :
      t('highest') + ' ' + range.high.tilt + '° · ' + pct(range.high.value) + '     ' +
      t('lowest') + ' ' + range.low.tilt + '° · ' + pct(range.low.value) +
      '     Δ ' + range.gap.toFixed(2) + t('pp');
  }

  function refresh() {
    const finished = complete();
    const start = $('scanRun');
    start.disabled = false;
    start.className = worker ? 'stop' : 'solid';
    start.textContent = t(worker ? 'scanStop' : finished ? 'scanAgain' : rows.length ? 'scanResume' : 'scanRun');
    $('scanCsv').disabled = !finished;
    $('scanResults').hidden = rows.length === 0;
    $('scanStatus').textContent = status ? t(status) + (['scanChanged', 'scanError'].includes(status) ? '' :
      '  ' + rows.length + ' / ' + angles.length + '  ·  ' + config.stars.toLocaleString('en-US') +
      '  ·  ' + config.peri + ' kpc  ·  B/A ' + config.ratio.toFixed(2) + '  ·  ' + config.substeps + '×') : '';
    selectTime();
  }

  function append(row) {
    const el = document.createElement('button');
    el.className = 'map-row';
    const angle = document.createElement('span');
    angle.textContent = row.tilt + '°';
    const bar = document.createElement('span');
    bar.className = 'colour-strip';
    const strip = document.createElement('canvas');
    strip.width = columns;
    strip.height = 1;
    strip.setAttribute('aria-hidden', 'true');
    const c = strip.getContext('2d');
    for (const [i, sample] of row.samples.entries()) {
      c.drawImage(palette, Math.round(sample.companionPct * 10), 0, 1, 1, i, 0, 1, 1);
    }
    bar.append(strip);
    el.append(angle, bar, document.createElement('b'));
    const hit = e => {
      const rect = strip.getBoundingClientRect();
      return sampleAt((e.clientX - rect.left) / rect.width);
    };
    strip.onpointermove = e => {
      const i = hit(e);
      strip.title = row.tilt + '° · ' + time(i) + ' · B ' + pct(row.samples[i].companionPct);
    };
    el.onclick = e => {
      if (e.target === strip && e.detail) slider.value = hit(e) * SAMPLE;
      selectTime();
      open(+slider.value, row.tilt, null);
    };
    buttons.push(el);
    rows.push(row);
    $('scanRows').append(el);
    refresh();
  }

  function stop(reason) {
    worker?.terminate();
    worker = null;
    if (url) URL.revokeObjectURL(url);
    url = null;
    status = reason;
  }

  function clear() {
    buttons.length = rows.length = 0;
    $('scanRows').replaceChildren();
  }

  function run() {
    if (worker) {
      stop('scanStopped');
      return refresh();
    }
    pause();
    if (complete()) clear();
    try {
      if (globalThis.labScanSource) {
        url = URL.createObjectURL(new Blob([globalThis.labScanSource], { type: 'text/javascript' }));
      }
      const job = new Worker(url || new URL('./scan-worker.js', import.meta.url),
        { type: url ? 'classic' : 'module', name: 'warp-tilt-scan' });
      worker = job;
      status = 'scanBusy';
      const fail = () => {
        if (worker !== job) return;
        stop('scanError');
        refresh();
      };
      job.onmessageerror = job.onerror = fail;
      job.onmessage = ({ data }) => {
        if (worker !== job) return;
        if (data.error || data.tilt !== angles[rows.length] || data.samples?.length !== columns) return fail();
        append(data);
        if (complete()) {
          stop('scanReady');
          refresh();
        }
      };
      job.postMessage({ config, binary, start: rows.length });
    } catch {
      stop('scanError');
    }
    refresh();
  }

  for (const frame of [0, PASSAGE, 600, END]) {
    const el = document.createElement('span');
    el.style.left = centre(frame / SAMPLE);
    el.textContent = Math.round(timeAt(frame));
    $('ticks').append(el);
  }
  slider.oninput = selectTime;
  $('scanRun').onclick = run;
  $('scanCompare').onclick = () => open(+slider.value, range.high.tilt, range.low.tilt);
  $('scanCsv').onclick = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([scanCsv(config, rows)], { type: 'text/csv;charset=utf-8' }));
    a.download = 'warp-tilts-' + config.stars + '-' + config.peri + 'kpc-' + config.ratio + '-' + config.substeps + 'x.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  };

  return (conditions, translate) => {
    if (config && (worker || rows.length) && !sameOrbit(config, conditions)) {
      stop('scanChanged');
      clear();
    }
    t = translate;
    config = conditions;
    refresh();
  };
}
