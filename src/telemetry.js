import { duration } from './scales/profiles.js';
import { SampleHistory, sceneSnapshot, samplesCsv } from './telemetry-data.js';

const COLORS = ['#49d3ff', '#ffab50', '#c2a5ff'];
const WIDTH_SEC = 6;
const compact = (value) => {
  const n = Math.abs(value);
  if (n >= 1e9 || (n > 0 && n < .01)) return value.toExponential(1).replace('e+', 'e');
  if (n >= 1e6) return `${+(value / 1e6).toPrecision(3)}M`;
  if (n >= 1000) return `${+(value / 1000).toPrecision(3)}k`;
  return String(+value.toFixed(n < 10 ? 2 : n < 100 ? 1 : 0));
};

function download(data, type, filename) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportSceneSnapshotJson(bridge, sceneCtx, sceneId, simTime) {
  const snapshot = sceneSnapshot(bridge, sceneCtx, sceneId, simTime);
  download(
    JSON.stringify(snapshot, null, 2),
    'application/json',
    `physx_${sceneId}_t${snapshot.simTimeSec.toFixed(sceneCtx?.profile ? 3 : 1)}s.json`,
  );
}

// Four equal tick intervals including zero. Signed limits handle orbital PE,
// upward gravity, and joint angles. The step-time channel has its own axis.
function axis(min, max) {
  const span = max - min || 0.04;
  const base = 10 ** Math.floor(Math.log10(span / 4));
  for (const factor of [1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10, 20]) {
    const step = base * factor;
    const floor = Math.floor(min / step);
    if ((floor + 4) * step >= max) return { min: floor * step, step };
  }
}

function drawPlot(ctx, w, h, rows, art, cursor, profile) {
  const left = profile ? 47 : 38,
    right = w - (art ? 14 : 33);
  const top = 10,
    bottom = h - 22;
  const last = rows.at(-1);
  const start = Math.max(0, last.time - WIDTH_SEC);
  const x = (time) => left + ((right - left) * (time - start)) / WIDTH_SEC;
  const y = (value, scale) => bottom - ((bottom - top) * (value - scale.min)) / (4 * scale.step);
  let min = art ? -90 : 0,
    max = art ? 90 : 0,
    maxMs = 0.4;
  for (const {
    values: [a, b, c],
  } of rows) {
    min = Math.min(min, a, b, art ? c : 0);
    max = Math.max(max, a, b, art ? c : 0);
    if (!art) maxMs = Math.max(maxMs, c);
  }
  const primary = axis(min, max);
  const secondary = art ? primary : axis(0, maxMs);
  const scales = [primary, primary, secondary];

  ctx.font = '10px ui-monospace, monospace';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(157,190,222,0.15)';
  ctx.beginPath();
  for (let i = 0; i <= 4; i++) {
    const py = bottom - ((bottom - top) * i) / 4;
    ctx.moveTo(left, py);
    ctx.lineTo(right, py);
    ctx.fillStyle = '#a0b5ce';
    ctx.textAlign = 'right';
    ctx.fillText(compact(primary.min + i * primary.step), left - 6, py, left - 7);
    if (!art) {
      ctx.fillStyle = COLORS[2];
      ctx.textAlign = 'left';
      ctx.fillText(compact(i * secondary.step), right + 6, py, w - right - 7);
    }
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#a0b5ce';
  const interval = (right - left) / WIDTH_SEC >= 46 ? 1 : 2;
  for (let t = Math.ceil(start / interval) * interval; t <= start + WIDTH_SEC; t += interval) {
    ctx.moveTo(x(t), top);
    ctx.lineTo(x(t), bottom);
    ctx.fillText(profile ? duration(t * profile.T) : t + 's', x(t), bottom + 14, Math.min(42, 2 * (w - x(t) - 1)));
  }
  ctx.stroke();

  // Paint the dashed channel first so zero step times can't hide zero KE.
  for (const i of art ? [0, 2, 1] : [2, 1, 0]) {
    const dashed = i === (art ? 0 : 2);
    ctx.strokeStyle = COLORS[i];
    ctx.lineWidth = dashed ? 1.2 : 1.7;
    ctx.lineJoin = 'round';
    ctx.setLineDash(dashed ? [4, 3] : []);
    ctx.beginPath();
    for (const row of rows) ctx.lineTo(x(row.time), y(row.values[i], scales[i]));
    ctx.stroke();
  }
  ctx.setLineDash([]);

  let selected = last;
  if (cursor !== null) {
    if (cursor.time !== undefined) selected = rows.find((row) => row.time === cursor.time) ?? last;
    else {
      const px = cursor.ratio * w;
      selected = rows.reduce((best, row) =>
        Math.abs(px - x(row.time)) < Math.abs(px - x(best.time)) ? row : best,
      );
    }
    const px = x(selected.time);
    ctx.strokeStyle = '#e0ecff';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px, top);
    ctx.lineTo(px, bottom);
    ctx.stroke();
    ctx.fillStyle = '#e0ecff';
    const tx = Math.max(36, Math.min(w - 36, px));
    ctx.clearRect(0, bottom + 4, w, h - bottom - 4);
    ctx.fillText(profile ? duration(selected.time * profile.T) : selected.time.toFixed(3) + ' s', tx, bottom + 14, 70);
  }
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = COLORS[i];
    ctx.beginPath();
    ctx.arc(x(selected.time), y(selected.values[i], scales[i]), cursor ? 3.5 : 2.4, 0, 2 * Math.PI);
    ctx.fill();
  }
  return selected;
}

export class TelemetryOscilloscope extends SampleHistory {
  constructor(canvas, legendEl, headEl, bodyEl) {
    super();
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.headEl = headEl;
    this.bodyEl = bodyEl;
    this.legend = COLORS.map((color) => {
      const span = document.createElement('span');
      const swatch = document.createElement('i');
      swatch.className = 'legend-swatch';
      swatch.style.background = color;
      const label = document.createTextNode('');
      span.append(swatch, label);
      legendEl.append(span);
      return label;
    });

    // Inspect a frozen copy of the visible trace while sampling continues.
    canvas.tabIndex = 0;
    const inspect = (ev) => {
      const rect = canvas.getBoundingClientRect();
      this.cursor = { ratio: (ev.clientX - rect.left) / rect.width };
      this.renderScope(this.lang, this.replayTimeSec);
    };
    const resume = () => {
      this.cursor = this.frozen = null;
      this.renderScope(this.lang, this.replayTimeSec);
    };
    canvas.addEventListener('pointerdown', inspect);
    canvas.addEventListener('pointermove', inspect);
    canvas.addEventListener('pointerleave', resume);
    canvas.addEventListener('pointercancel', resume);
    canvas.addEventListener('blur', resume);
    canvas.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape') return resume();
      if (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight') return;
      ev.preventDefault();
      const rows = this.frozen ?? this.recent(WIDTH_SEC, this.replayTimeSec ?? Infinity);
      if (!rows.length) return;
      const current = rows.findIndex((row) => row.time === this.selectedTime);
      const next = Math.max(0, Math.min(rows.length - 1, current + (ev.key === 'ArrowLeft' ? -1 : 1)));
      this.cursor = { time: rows[next].time };
      this.renderScope(this.lang, this.replayTimeSec);
    });
  }

  reset(mode) {
    super.reset(mode);
    this.cursor = this.frozen = null;
  }

  exportCsv(sceneId) {
    if (this.length) download(this.toCsv(), 'text/csv;charset=utf-8', `physx_${sceneId}_telemetry.csv`);
  }

  exportInterval(sceneId, rows, profile) {
    if (rows.length) download(samplesCsv(rows, profile), 'text/csv;charset=utf-8', `physx_${sceneId}_interval.csv`);
  }

  renderScope(lang, replayTimeSec = null) {
    if (this.replayTimeSec !== replayTimeSec) {
      this.cursor = this.frozen = null;
      this.replayTimeSec = replayTimeSec;
    }
    this.lang = lang;
    const zh = lang === 'zh',
      art = this.mode === 'articulation';
    const { clientWidth: w, clientHeight: h } = this.canvas;
    if (!this.length || !w || !h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (this.canvas.width !== Math.round(w * dpr) || this.canvas.height !== Math.round(h * dpr)) {
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
    }
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ctx.clearRect(0, 0, w, h);
    const rows = this.frozen ?? this.recent(WIDTH_SEC, this.replayTimeSec ?? Infinity);
    if (this.cursor) this.frozen = rows;
    const selected = drawPlot(this.ctx, w, h, rows, art, this.cursor, this.profile);
    this.selectedTime = selected.time;
    const names = art
      ? [zh ? 'J2目标' : 'J2 cmd', 'J2', 'J3']
      : zh
        ? ['动能', '势能', '步耗']
        : ['KE', 'PE', 'Step'];
    const labels = selected.values.map((v, i) => {
      const value = this.cursor && !this.profile ? +v.toFixed(3) : compact(v);
      return `${names[i]} ${value}${art ? '°' : i === 2 ? 'ms' : 'J'}`;
    });
    labels.forEach((label, i) => {
      if (this.legend[i].data !== label) this.legend[i].data = label;
    });
    const hint = zh ? '左右键查值，Esc 返回实时' : 'Arrow keys to inspect, Esc for live data';
    this.canvas.setAttribute('aria-label', `${duration(selected.time * (this.profile?.T ?? 1))}, ${labels.join(', ')}. ${hint}`);
  }

  renderTable(bridge, sceneCtx, t) {
    // Avoid repeated DOM work while the panel is collapsed.
    if (!this.bodyEl.getClientRects().length) return;
    const art = this.mode === 'articulation';
    const p = sceneCtx.profile;
    const unit = p?.mode === 'micro' ? 'mm' : p?.mode === 'celestial' ? 'km' : 'm';
    const scale = unit === 'mm' ? 1e3 : unit === 'km' ? 1e-3 : 1;
    const headers = art
      ? [t.thJoint, t.thQCmd + ' °', t.thQAct + ' °', t.thQVel + ' °/s']
      : [t.thBody, t.thPos + ' ' + unit, t.thSpeed + ' ' + unit + '/s', t.thState];
    const head = headers.join('|');
    if (head !== this.lastHead) {
      this.headEl.replaceChildren();
      this.bodyEl.replaceChildren();
      const tr = this.headEl.insertRow();
      headers.forEach((name) => {
        const th = document.createElement('th');
        th.textContent = name;
        tr.append(th);
      });
      this.lastHead = head;
    }
    const rows = art
      ? sceneCtx.joints
      : bridge.dynamicEntries
          .map(({ actor, label }) => {
            const v = actor.getLinearVelocity();
            return { actor, label, speed: Math.hypot(v.get_x(), v.get_y(), v.get_z()) };
          })
          .sort((a, b) => b.speed - a.speed)
          .slice(0, 4);
    while (this.bodyEl.rows.length > rows.length) this.bodyEl.deleteRow(-1);
    rows.forEach((item, index) => {
      const row = this.bodyEl.rows[index] ?? this.bodyEl.insertRow();
      let values,
        tag = '';
      if (art) {
        const { joint, axis, name, targetRad } = item;
        const degrees = (rad) => ((rad * 180) / Math.PI).toFixed(1);
        values = [
          name,
          degrees(targetRad),
          degrees(joint.getJointPosition(axis)),
          degrees(joint.getJointVelocity(axis)),
        ];
      } else {
        const { actor, label, speed } = item;
        const point = actor.getGlobalPose().get_p();
        const pos = [point.get_x(), point.get_y(), point.get_z()]
          .map(v => p ? compact(v * p.L * scale) : v.toFixed(1)).join(', ');
        const sleep = actor.isSleeping();
        const status = this.lang === 'zh' ? (sleep ? '休眠' : '活动') : sleep ? 'Sleep' : 'Active';
        tag = 'state-tag ' + (sleep ? 'sleep' : 'active');
        values = [label, pos, p ? compact(speed * p.speed * scale) : speed.toFixed(2), status];
      }
      values.forEach((value, i) => {
        const cell = row.cells[i] ?? row.insertCell();
        const span = cell.firstChild ?? cell.appendChild(document.createElement('span'));
        if (span.textContent !== value) span.textContent = value;
        if (i === 3 && span.className !== tag) span.className = tag;
      });
    });
  }
}
