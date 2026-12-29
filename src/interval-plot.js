const left = 80, right = 16;

export function number(n, precision = 6) {
  if (!Number.isFinite(n)) return '—';
  if (n !== 0 && (Math.abs(n) < .001 || Math.abs(n) >= 1e7)) {
    return n.toExponential(precision - 1).replace('e+', 'e');
  }
  return String(+n.toPrecision(precision));
}

// A near-constant astronomical energy can have a visible excursion several
// orders below its baseline. Label the vertical axis relative to the first
// finite reading when rounded absolute ticks would coincide.
export function displayScale(values) {
  const finite = values.filter(Number.isFinite);
  const min = Math.min(...finite), max = Math.max(...finite);
  const span = max - min, magnitude = Math.max(Math.abs(min), Math.abs(max));
  const relative = span > 0 && magnitude > span * 1000;
  const precision = relative ? Math.min(13, Math.ceil(Math.log10(magnitude / span)) + 4) : 6;
  return { min, max, precision, origin: relative ? finite[0] : 0 };
}

export function sampleIndex(canvas, clientX, count) {
  const rect = canvas.getBoundingClientRect();
  const r = (clientX - rect.left - left) / Math.max(1, rect.width - left - right);
  return Math.round(Math.min(1, Math.max(0, r)) * (count - 1));
}

export function plotInterval(canvas, seconds, values, a, b, scale) {
  const w = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(devicePixelRatio, 2);
  if (!w || !h || !values.length) return;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const c = canvas.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, w, h);
  const { min, max, origin, precision } = scale;
  const padding = (max - min || Math.abs(min) || 1) * .1;
  const lo = min - padding, hi = max + padding;
  const top = origin ? 43 : 28, bottom = h - 30;
  const x = i => left + (w - left - right) * i / Math.max(1, seconds.length - 1);
  const y = value => top + (bottom - top) * (hi - value) / (hi - lo);
  const line = (x1, y1, x2, y2, colour) => {
    c.strokeStyle = colour;
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
  };
  c.font = '11px Mono, monospace';
  c.textAlign = 'right';
  c.fillStyle = '#c0d2ed';
  c.fillText('t (s)', left - 9, h - 9);
  c.fillStyle = '#284471';
  c.fillRect(x(a), top, Math.max(1, x(b) - x(a)), bottom - top);
  c.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const v = lo + (hi - lo) * i / 4;
    line(left, y(v), w - right, y(v), '#52658277');
    c.fillStyle = '#c0d2ed';
    c.fillText(number(v - origin, 4), left - 9, y(v) + 3, left - 12);
  }
  if (origin) {
    c.textAlign = 'left';
    c.fillText('Δy = y − (' + number(origin, precision) + ')', 12, 16, w - 24);
  }
  const ticks = Math.min(seconds.length - 1, w < 420 ? 2 : 5);
  for (let i = 0; i <= ticks; i++) {
    const k = ticks ? Math.round(i * (seconds.length - 1) / ticks) : 0;
    c.textAlign = i === 0 ? 'left' : i === ticks ? 'right' : 'center';
    c.fillText(number(seconds[k]), x(k), h - 9, Math.min(86, (w - left - right) / (ticks + 1)));
  }
  c.strokeStyle = '#67daff';
  c.lineWidth = 1.8;
  c.beginPath();
  let connected = false;
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    if (!Number.isFinite(v)) { connected = false; continue; }
    if (connected) c.lineTo(x(i), y(v));
    else {
      c.moveTo(x(i), y(v));
      if (!Number.isFinite(values[i + 1])) {
        c.fillStyle = '#67daff';
        c.fillRect(x(i) - 1.5, y(v) - 1.5, 3, 3);
      }
    }
    connected = true;
  }
  c.stroke();
  c.lineWidth = 1.2;
  c.textAlign = 'center';
  for (const [i, title, colour] of [[a, 'A', '#75e7ff'], [b, 'B', '#ffbf70']]) {
    line(x(i), top - 5, x(i), bottom + 2, colour);
    c.fillStyle = colour;
    const shift = x(b) - x(a) < 14 ? (title === 'A' ? -7 : 7) : 0;
    c.fillText(title, x(i) + shift, top - 12);
    if (Number.isFinite(values[i])) {
      c.beginPath();
      c.arc(x(i), y(values[i]), 3.6, 0, 2 * Math.PI);
      c.fill();
    }
  }
}
