const HZ = 60;
const HISTORY = 30 * HZ + 1; // Include both endpoints of a 30 s interval.
const COLORS = ['#42dbc0', '#ffb350', '#75a5ff'];
const CHANNELS = {
  energy: [
    { key: 'ke', zh: '平动能', en: 'KE', unit: 'J' },
    { key: 'pe', zh: '重力势能', en: 'PE', unit: 'J' },
    { key: 'sum', zh: 'Σ', en: 'Σ', unit: 'J' },
  ],
  timing: [
    { key: 'stepMs', zh: '本步', en: 'Step', unit: 'ms' },
    { key: 'meanMs', zh: '近 60 步均值', en: '60-step mean', unit: 'ms' },
  ],
  motion: [
    { key: 'meanSpeed', zh: '均速', en: 'Mean', unit: 'm/s' },
    { key: 'peakSpeed', zh: '峰速', en: 'Peak', unit: 'm/s' },
    { key: 'activity', zh: '活跃', en: 'Awake', unit: '%', right: true },
  ],
  joints: [
    { key: 'j2Target', zh: 'J2 目标', en: 'J2 cmd', unit: 'rad' },
    { key: 'j2', zh: 'J2', en: 'J2', unit: 'rad' },
    { key: 'j3', zh: 'J3', en: 'J3', unit: 'rad' },
  ],
};

function saveFile(text, type, filename) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function measure(bridge, sceneCtx, stepMs, time) {
  let ke = 0, pe = 0, speedSum = 0, peakSpeed = 0, awake = 0;
  // Ordinary dynamic bodies only. The PE datum is y=0. There is no rotational
  // energy, orbital field potential or articulation-link energy in this sum.
  for (const { actor } of bridge.dynamicEntries) {
    const v = actor.getLinearVelocity();
    const speed2 = v.get_x() ** 2 + v.get_y() ** 2 + v.get_z() ** 2;
    const speed = Math.sqrt(speed2);
    const m = actor.getMass();
    ke += 0.5 * m * speed2;
    pe -= m * bridge.gravityY * actor.getGlobalPose().get_p().get_y();
    speedSum += speed;
    peakSpeed = Math.max(peakSpeed, speed);
    if (!actor.isSleeping()) awake++;
  }
  const bodies = bridge.dynamicEntries.length;
  const joints = sceneCtx?.joints?.map(({ joint, axis, targetRad }) =>
    [targetRad, joint.getJointPosition(axis), joint.getJointVelocity(axis)]
  );
  return {
    time, stepMs: time === 0 ? null : stepMs,
    gravity: bridge.gravityY, posIters: bridge.solverPosIters, velIters: bridge.solverVelIters,
    bodies, awake, ke, pe, sum: ke + pe,
    meanSpeed: bodies ? speedSum / bodies : null,
    peakSpeed: bodies ? peakSpeed : null,
    activity: bodies ? 100 * awake / bodies : null,
    joints, j2Target: joints?.[1]?.[0], j2: joints?.[1]?.[1], j3: joints?.[2]?.[1],
  };
}

// Round tick spacing to a readable value without clipping negative measurements.
function yAxis(runs, series, height) {
  let min = 0, max = 0;
  for (const run of runs) {
    for (const sample of run) {
      for (const { key, right } of series) {
        const v = sample[key];
        if (right || !Number.isFinite(v)) continue;
        min = Math.min(min, v);
        max = Math.max(max, v);
      }
    }
  }
  if (max === min) max = min + 1;
  const rough = (max - min) / Math.max(2, Math.min(6, Math.floor(height / 26)));
  const scale = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].find(n => n * scale >= rough) * scale;
  const low = Math.floor(min / step), high = Math.ceil(max / step);
  return { min: low * step, max: high * step, step, count: high - low };
}

function compact(v) {
  if (!Number.isFinite(v)) return '–';
  if (v === 0) return '0';
  const magnitude = Math.abs(v);
  if (magnitude < 0.001 || magnitude >= 1e6) return v.toExponential(1);
  if (magnitude >= 1e4) return Number((v / 1e3).toPrecision(3)) + 'k';
  return String(Number(v.toPrecision(magnitude >= 1e3 ? 4 : 3)));
}

function valueText(sample, item) {
  const v = sample?.[item.key];
  return Number.isFinite(v) ? compact(v) + item.unit : '–';
}

function nearest(run, time) {
  if (!run.length || time < run[0].time - 0.5 / HZ || time > run.at(-1).time + 0.5 / HZ) return null;
  let lo = 0, hi = run.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (run[mid].time < time) lo = mid + 1;
    else hi = mid;
  }
  return lo && time - run[lo - 1].time < run[lo].time - time ? run[lo - 1] : run[lo];
}

export class TelemetryOscilloscope {
  constructor(canvas, legendEl, headEl, bodyEl) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.legendEl = legendEl;
    this.headEl = headEl;
    this.bodyEl = bodyEl;
    this.lang = 'zh';
    this.reset('rigid');
    canvas.tabIndex = 0;
    const inspect = (event) => {
      const rect = canvas.getBoundingClientRect();
      this.cursor = { x: (event.clientX - rect.left) / rect.width };
      this.renderScope(this.lang);
    };
    const leave = () => {
      this.cursor = null;
      this.renderScope(this.lang);
    };
    canvas.addEventListener('pointermove', inspect);
    canvas.addEventListener('pointerdown', inspect);
    canvas.addEventListener('pointerleave', leave);
    canvas.addEventListener('pointercancel', leave);
    canvas.addEventListener('blur', leave);
    canvas.addEventListener('keydown', event => {
      if (event.key === 'Escape') return leave();
      if (!this.size || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const rows = this.samples;
      const delta = (event.key === 'ArrowLeft' ? -1 : 1) * (event.shiftKey ? HZ : 1);
      const from = this.cursor?.selectedTime ?? rows.at(-1).time;
      let time = Math.max(rows[0].time, Math.min(rows.at(-1).time, from + delta / HZ));
      if (event.key === 'Home') time = rows[0].time;
      if (event.key === 'End') time = rows.at(-1).time;
      this.cursor = { time };
      this.renderScope(this.lang);
    });
  }

  reset(mode, sceneId = mode) {
    if (this.sceneId !== sceneId || this.mode !== mode) {
      this.clearReference();
      this.legendKey = null;
      this.channel = mode === 'articulation' ? 'joints' : 'energy';
    }
    this.mode = mode;
    this.sceneId = sceneId;
    this.signal = null;
    this.cursor = null;
    this.ring = new Array(HISTORY);
    this.next = 0;
    this.size = 0;
  }

  get samples() {
    if (this.size < HISTORY) return this.ring.slice(0, this.size);
    return this.ring.slice(this.next).concat(this.ring.slice(0, this.next));
  }

  pushSample(bridge, sceneCtx, stepMs, time) {
    const previous = this.ring[(this.next + HISTORY - 1) % HISTORY];
    time ??= previous ? previous.time + 1 / HZ : 0;
    if (!Number.isFinite(time) || (previous && time <= previous.time)) return;
    const row = measure(bridge, sceneCtx, stepMs, time);
    const signal = sceneCtx?.signal;
    if (!this.size) {
      // Keep metadata only. A value() closure may own actors released on reset.
      if (signal) {
        const { key, label: [zh, en], unit } = signal;
        this.signal = { csvKey: key, series: [{ key: 'signal', zh, en, unit }] };
      } else if (this.channel === 'signal') {
        this.channel = this.mode === 'articulation' ? 'joints' : 'energy';
      }
    }
    if (this.signal) {
      const value = signal?.value();
      row.signal = Number.isFinite(value) ? value : null;
    }
    // Exclude the initial pose, which does not have a solver measurement.
    if (row.stepMs !== null) {
      let ms = row.stepMs, n = 1;
      for (let i = 1; i < HZ && i <= this.size; i++) {
        const last = this.ring[(this.next + HISTORY - i) % HISTORY];
        if (last.stepMs === null) break;
        ms += last.stepMs;
        n++;
      }
      row.meanMs = ms / n;
    }
    this.ring[this.next] = row;
    this.next = (this.next + 1) % HISTORY;
    this.size = Math.min(HISTORY, this.size + 1);
  }

  setChannel(key) {
    if (key === 'signal' ? !this.signal : !Object.hasOwn(CHANNELS, key)) return false;
    if (key === 'joints' && this.mode !== 'articulation') return false;
    this.channel = key;
    this.cursor = null;
    return true;
  }

  pinReference(label) {
    if (!this.size) return false;
    // Rows contain no live WASM handles and are never mutated by the next step.
    this.reference = { label: label || 'Ref', rows: this.samples };
    return true;
  }

  clearReference() { this.reference = null; }
  get referenceLabel() { return this.reference?.label ?? ''; }

  toCsv(sceneId, solver) {
    const headings = [
      'scene', 'solver', 'time_s', 'gravity_y_m_s2', 'default_position_iters', 'default_velocity_iters',
      'dynamic_bodies', 'awake_bodies', 'awake_pct', 'mean_speed_m_s', 'peak_speed_m_s',
      'translational_ke_J', 'uniform_gravity_pe_J', 'ke_plus_pe_J', 'step_ms', 'mean_60_steps_ms',
    ];
    const samples = this.samples;
    samples[0]?.joints?.forEach((_, index) => {
      const id = 'j' + (index + 1);
      headings.push(id + '_target_rad', id + '_position_rad', id + '_velocity_rad_s');
    });
    if (this.signal) headings.push(this.signal.csvKey);
    const csv = [headings.join(',')];
    for (const r of samples) {
      // Scene and solver are enum identifiers. Empty fields are unsampled values.
      const fields = [
        sceneId, solver, r.time, r.gravity, r.posIters, r.velIters,
        r.bodies, r.awake, r.activity, r.meanSpeed, r.peakSpeed,
        r.ke, r.pe, r.sum, r.stepMs, r.meanMs, ...(r.joints?.flat() ?? []),
      ];
      if (this.signal) fields.push(r.signal);
      csv.push(fields.map(v => typeof v === 'number' ? Number(v.toPrecision(10)) : v).join(','));
    }
    return csv.join('\r\n') + '\r\n';
  }

  downloadCsv(sceneId, solver) {
    saveFile(this.toCsv(sceneId, solver), 'text/csv;charset=utf-8', 'physx_' + sceneId + '_' + solver + '.csv');
  }

  renderScope(lang = this.lang) {
    this.lang = lang;
    const { canvas, ctx } = this;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h || !this.size) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const large = w >= 480 && h >= 180;
    ctx.font = (large ? '12px' : '10px') + ' "Cascadia Mono", Consolas, monospace';
    ctx.textBaseline = 'middle';

    const rows = this.samples;
    const ref = this.reference?.rows;
    const series = this.channel === 'signal' ? this.signal.series : CHANNELS[this.channel];
    const top = large ? 15 : 12, bottom = h - (large ? 26 : 22);
    const axis = yAxis(ref ? [rows, ref] : [rows], series, bottom - top);
    const labels = Array.from({ length: axis.count + 1 }, (_, i) => {
      const value = axis.min + i * axis.step;
      const text = compact(Math.abs(value) < axis.step * 1e-6 ? 0 : value);
      return i === axis.count && series[0].unit ? text + ' ' + series[0].unit : text;
    });
    const left = Math.ceil(Math.max(...labels.map(s => ctx.measureText(s).width))) + 10;
    const right = w - (series.some(item => item.right) ? 34 : 12);
    // Time is absolute simulation time, not render frames or wall-clock time.
    const start = Math.min(rows[0].time, ref?.[0].time ?? Infinity);
    const end = Math.max(start + 3, rows.at(-1).time, ref?.at(-1).time ?? 0);
    const xAt = time => left + (time - start) / (end - start) * (right - left);
    const yAt = (v, item) => bottom - (bottom - top) *
      (item.right ? v / 100 : (v - axis.min) / (axis.max - axis.min));
    ctx.strokeStyle = 'rgba(170,200,224,.14)';
    ctx.fillStyle = '#a5b5c6';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.textAlign = 'right';
    labels.forEach((label, i) => {
      const y = bottom - (bottom - top) * i / axis.count;
      ctx.fillText(label, left - 6, y);
      ctx.moveTo(left, y);
      ctx.lineTo(right, y);
    });
    if (series.some(item => item.right)) {
      ctx.textAlign = 'left';
      ctx.fillStyle = COLORS[2];
      for (const percent of [0, 50, 100]) {
        ctx.fillText(percent + '%', right + 5, bottom - percent * (bottom - top) / 100);
      }
    }
    ctx.fillStyle = '#a5b5c6';
    ctx.textAlign = 'center';
    const ticks = Math.max(2, Math.min(8, Math.floor((right - left) / 66)));
    for (let i = 0; i <= ticks; i++) {
      const time = start + (end - start) * i / ticks;
      const x = xAt(time);
      const label = Number(time.toFixed(1)) + 's';
      ctx.fillText(label, Math.min(w - ctx.measureText(label).width / 2 - 2, x), h - (large ? 10 : 8));
      ctx.moveTo(x, top);
      ctx.lineTo(x, bottom);
    }
    ctx.stroke();

    const trace = (run, ghost) => {
      ctx.save();
      ctx.lineJoin = 'round';
      ctx.lineWidth = ghost ? 1.3 : 1.8;
      if (ghost) {
        ctx.setLineDash([5, 4]);
        ctx.globalAlpha = 0.54;
      }
      for (let i = series.length - 1; i >= 0; i--) {
        const item = series[i];
        ctx.strokeStyle = ctx.fillStyle = COLORS[i];
        ctx.beginPath();
        let started = false;
        for (const row of run) {
          const value = row[item.key];
          if (!Number.isFinite(value)) {
            started = false;
            continue;
          }
          const x = xAt(row.time), y = yAt(value, item);
          if (started) ctx.lineTo(x, y);
          else ctx.moveTo(x, y);
          started = true;
        }
        ctx.stroke();
        if (started && (!ghost || run.length === 1)) {
          ctx.beginPath();
          ctx.arc(xAt(run.at(-1).time), yAt(run.at(-1)[item.key], item), 2.4, 0, 2 * Math.PI);
          ctx.fill();
        }
      }
      ctx.restore();
    };
    if (ref) trace(ref, true);
    trace(rows, false);
    if (this.channel === 'timing' && rows.at(-1).stepMs === null && (!ref || ref.at(-1).stepMs === null)) {
      ctx.fillStyle = '#cfdae6';
      ctx.fillText(lang === 'zh' ? '运行一步后显示耗时' : 'Step to measure time', (left + right) / 2, (top + bottom) / 2);
    }
    let selected = rows.at(-1);
    if (this.cursor) {
      const fraction = Math.max(0, Math.min(1, ((this.cursor.x ?? 0) * w - left) / (right - left)));
      const time = this.cursor.time ?? start + fraction * (end - start);
      const current = nearest(rows, time);
      const previous = ref && nearest(ref, time);
      if (current || previous) {
        selected = current;
        this.cursor.selectedTime = (current ?? previous).time;
        this.drawCursor(current, previous, xAt, yAt, top, bottom, w, series);
      }
    }
    this.updateLegend(series, selected);
  }

  drawCursor(current, previous, xAt, yAt, top, bottom, width, series) {
    const { ctx, lang } = this;
    const sample = current ?? previous;
    const x = xAt(sample.time);
    ctx.save();
    ctx.beginPath();
    ctx.strokeStyle = '#d2e1eb';
    ctx.lineWidth = 1;
    ctx.moveTo(x, top);
    ctx.lineTo(x, bottom);
    ctx.stroke();
    series.forEach((item, i) => {
      if (!Number.isFinite(sample[item.key])) return;
      ctx.beginPath();
      ctx.fillStyle = COLORS[i];
      ctx.arc(x, yAt(sample[item.key], item), 3.2, 0, 2 * Math.PI);
      ctx.fill();
    });

    const zh = lang === 'zh';
    const data = [
      [sample.time.toFixed(2) + 's', zh ? '本次' : 'Run', zh ? '对照' : 'Ref'],
      ...series.map(item => [item[lang], valueText(current, item), valueText(previous, item)]),
    ];
    const widths = (this.reference ? [0, 1, 2] : [0, 1]).map(column =>
      Math.ceil(Math.max(...data.map(line => ctx.measureText(line[column]).width))) + 12
    );
    const boxWidth = widths.reduce((a, b) => a + b, 0) + 4;
    const boxX = x > width / 2 ? Math.max(2, x - boxWidth - 9) : Math.min(x + 9, width - boxWidth - 2);
    ctx.fillStyle = 'rgba(7,16,24,.96)';
    ctx.fillRect(boxX, 4, boxWidth, data.length * 16 + 8);
    ctx.strokeStyle = '#3c5263';
    ctx.strokeRect(boxX, 4, boxWidth, data.length * 16 + 8);
    data.forEach((line, i) => {
      let offset = boxX + 2;
      ctx.fillStyle = i ? COLORS[i - 1] : '#dcecf4';
      widths.forEach((columnWidth, j) => {
        ctx.textAlign = j ? 'right' : 'left';
        ctx.fillText(line[j], offset + (j ? columnWidth - 6 : 6), 16 + i * 16);
        offset += columnWidth;
      });
    });
    ctx.restore();
  }

  updateLegend(series, sample) {
    const { lang, legendEl } = this;
    const zh = lang === 'zh';
    if (this.legendKey !== this.channel + lang + !!this.reference) {
      this.legendKey = this.channel + lang + !!this.reference;
      legendEl.replaceChildren();
      this.valueNodes = series.map((item, i) => {
        const span = document.createElement('span');
        const swatch = document.createElement('i');
        swatch.className = 'legend-swatch';
        swatch.style.background = COLORS[i];
        const value = document.createTextNode('');
        span.append(swatch, value);
        legendEl.append(span);
        return value;
      });
      if (this.reference) {
        const span = document.createElement('span');
        span.textContent = zh ? '┄ 对照' : '┄ Ref';
        legendEl.append(span);
      }
      legendEl.title = this.channel === 'energy'
        ? (zh ? '仅统计普通动态刚体的平动能与匀强重力势能。未计入转动、关节连杆或中心引力场。'
          : 'Dynamic bodies only. Translational KE and uniform-gravity PE exclude rotation, articulation links and central attraction.')
        : '';
    }
    this.valueNodes.forEach((node, i) => {
      const text = series[i][lang] + ' ' + valueText(sample, series[i]);
      if (node.data !== text) node.data = text;
    });
    const time = sample ? sample.time.toFixed(2) + 's ' : '';
    this.canvas.setAttribute('aria-label', time + this.valueNodes.map(node => node.data).join(', '));
  }

  renderTable(bridge, sceneCtx, t, offset = 0, count = 8) {
    const art = this.mode === 'articulation' && sceneCtx?.joints;
    const headers = art ? [t.thJoint, t.thQCmd, t.thQAct, t.thQVel] : [t.thBody, t.thPos, t.thSpeed, t.thState];
    const entries = art || bridge.dynamicEntries.slice(offset, offset + count);
    const zh = this.lang === 'zh';
    const headKey = headers.join('|');
    if (this.headKey !== headKey) {
      this.headKey = headKey;
      const row = document.createElement('tr');
      for (const text of headers) {
        const th = document.createElement('th');
        th.textContent = text;
        row.append(th);
      }
      this.headEl.replaceChildren(row);
    }
    if (this.bodyEl.rows.length !== entries.length || this.tableMode !== this.mode) {
      this.tableMode = this.mode;
      this.bodyEl.replaceChildren();
      for (const _ of entries) {
        const row = this.bodyEl.insertRow();
        for (let i = 0; i < 4; i++) row.insertCell();
        if (!art) {
          row.cells[0].append(document.createElement('button'));
          row.cells[3].append(document.createElement('span'));
        }
      }
    }
    entries.forEach((entry, i) => {
      const cells = this.bodyEl.rows[i].cells;
      let values;
      if (art) {
        const { name, targetRad, joint, axis } = entry;
        values = [name, targetRad.toFixed(2), joint.getJointPosition(axis).toFixed(2), joint.getJointVelocity(axis).toFixed(2)];
      } else {
        const p = entry.actor.getGlobalPose().get_p();
        const position = [p.get_x(), p.get_y(), p.get_z()].map(v => v.toFixed(1)).join(',');
        const v = entry.actor.getLinearVelocity();
        values = [entry.label, position, Math.hypot(v.get_x(), v.get_y(), v.get_z()).toFixed(2)];
        const tag = cells[3].firstChild;
        const sleeping = entry.actor.isSleeping();
        const state = sleeping ? (zh ? '休眠' : 'Sleep') : (zh ? '活跃' : 'Active');
        if (tag.textContent !== state) {
          tag.className = 'state-tag ' + (sleeping ? 'sleep' : 'active');
          tag.textContent = state;
        }
      }
      values.forEach((value, j) => {
        const node = !art && j === 0 ? cells[j].firstChild : cells[j];
        if (node.textContent !== value) node.textContent = value;
      });
    });
  }
}

export function exportSceneSnapshotJson(bridge, sceneCtx, sceneId, simTime, settings = {}) {
  const payload = {
    engine: `NVIDIA PhysX ${bridge.versionString} (WASM)`,
    solver: bridge.solverType,
    solverIterations: { pos: bridge.solverPosIters, vel: bridge.solverVelIters },
    scene: sceneId,
    settings,
    simTimeSec: Number(simTime.toFixed(4)),
    gravity: [0, bridge.gravityY, 0],
    rigidBodies: bridge.dynamicEntries.map((e) => {
      const pose = e.actor.getGlobalPose();
      const p = pose.get_p();
      const q = pose.get_q();
      const lv = e.actor.getLinearVelocity();
      const av = e.actor.getAngularVelocity();
      return {
        label: e.label,
        mass: Number(e.actor.getMass().toFixed(4)),
        sleeping: e.actor.isSleeping(),
        position: [Number(p.get_x().toFixed(4)), Number(p.get_y().toFixed(4)), Number(p.get_z().toFixed(4))],
        quaternion: [Number(q.get_x().toFixed(4)), Number(q.get_y().toFixed(4)), Number(q.get_z().toFixed(4)), Number(q.get_w().toFixed(4))],
        linearVelocity: [Number(lv.get_x().toFixed(4)), Number(lv.get_y().toFixed(4)), Number(lv.get_z().toFixed(4))],
        angularVelocity: [Number(av.get_x().toFixed(4)), Number(av.get_y().toFixed(4)), Number(av.get_z().toFixed(4))],
      };
    }),
    articulationJoints: sceneCtx?.joints
      ? sceneCtx.joints.map((jm) => ({
          name: jm.name,
          targetRad: Number(jm.targetRad.toFixed(4)),
          positionRad: Number(jm.joint.getJointPosition(jm.axis).toFixed(4)),
          velocityRadPerSec: Number(jm.joint.getJointVelocity(jm.axis).toFixed(4)),
        }))
      : [],
  };

  saveFile(JSON.stringify(payload, null, 2), 'application/json', 'physx_' + sceneId + '_t' + simTime.toFixed(1) + 's.json');
}
