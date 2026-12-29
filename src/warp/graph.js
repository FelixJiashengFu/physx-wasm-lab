import { END, PASSAGE, timeAt, SAMPLE } from './encounter.js';

const left = 45, right = 18;

export function frameAt(canvas, event) {
  const { x, width } = canvas.getBoundingClientRect();
  return Math.round(END * Math.max(0, Math.min(1, (event.clientX - x - left) / (width - left - right))));
}

export function plot(canvas, model, current, peer, other) {
  const c = canvas.getContext('2d');
  const w = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(2, devicePixelRatio);
  if (!w || !h) return;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, w, h);
  const x = frame => left + frame / END * (w - left - right);
  const lines = peer
    ? [[model, current, 'companionPct', '#c95308', []], [peer, other, 'companionPct', '#087969', [6, 4]]]
    : [[model, current, 'primaryPct', '#205af1', []], [model, current, 'companionPct', '#c95308', [6, 4]]];
  // Never draw cached future values after a rewind. This also keeps both
  // curves at the same timestamp after changing just one tilt.
  const last = Math.floor(current.frame / SAMPLE);
  const ceiling = lines.some(([run, metric, key]) =>
    metric[key] > 50 || run.samples.some((s, i) => i <= last && s[key] > 50)) ? 100 : 50;
  const y = pct => 8 + (h - 32) * (1 - pct / ceiling);
  const rule = (x1, y1, x2, y2, color) => {
    c.strokeStyle = color;
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
  };
  c.font = '11px Mono, monospace';
  c.fillStyle = '#53677f';
  c.textAlign = 'right';
  for (let pct = 0; pct <= ceiling; pct += ceiling === 50 ? 10 : 25) {
    rule(left, y(pct), w - right, y(pct), '#dfe7f2');
    c.fillText(pct + '%', left - 8, y(pct) + 4);
  }
  c.textAlign = 'center';
  for (let t = -100; t <= 200; t += w < 560 ? 100 : 50) {
    const px = x(PASSAGE + t / timeAt(END) * (END - PASSAGE));
    c.fillText(t, px, h - 4);
  }
  c.setLineDash([3, 4]);
  rule(x(PASSAGE), 0, x(PASSAGE), h - 20, '#627695');
  c.setLineDash([]);
  rule(x(current.frame), 0, x(current.frame), h - 20, '#7a8da6');
  for (const [run, metric, key, color, dash] of lines) {
    c.lineWidth = 2;
    c.strokeStyle = c.fillStyle = color;
    c.setLineDash(dash);
    c.beginPath();
    for (let i = 0; i <= last; i++) {
      const s = run.samples[i];
      c.lineTo(x(s.frame), y(s[key]));
    }
    if (metric.frame % SAMPLE) c.lineTo(x(metric.frame), y(metric[key]));
    c.stroke();
    c.setLineDash([]);
    c.beginPath(); c.arc(x(metric.frame), y(metric[key]), 3.4, 0, Math.PI * 2); c.fill();
    c.lineWidth = 1;
  }
}
