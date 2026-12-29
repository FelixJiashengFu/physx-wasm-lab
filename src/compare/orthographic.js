import { STRIDE } from './protocol.js';

// A labelled XY projection keeps the numerical lab usable when WebGL 2
// is disabled. It uses recorded centres and the projected local X direction.
export function orthographic(canvas, side) {
  const ctx = canvas.getContext('2d');
  let spec, frames, w, h, scale;
  function fit() {
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    const dpr = Math.min(2, devicePixelRatio);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const depth = spec.dimension === 2 ? 1 : spec.dynamic >= 96 ? 4 : 2;
    const span = spec.id === 'stack' ? 2 + 1.08 * spec.dynamic / (6 * depth) : 7.8;
    scale = Math.min(w / span, (h - 42) / (spec.id === 'stack' ? 8.6 : 6.5));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  return {
    fit,
    load(next, data) {
      spec = next;
      frames = data;
      fit();
    },
    draw(step, body) {
      ctx.clearRect(0, 0, w, h);
      if (!frames) return;
      const floor = h - 40;
      ctx.strokeStyle = '#bbcbe0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, floor); ctx.lineTo(w, floor); ctx.stroke();
      for (let i = 0; i < spec.dynamic; i++) {
        const j = (step * spec.dynamic + i) * STRIDE;
        const x = frames[j], y = frames[j + 1];
        const qx = frames[j + 3], qy = frames[j + 4], qz = frames[j + 5], qw = frames[j + 6];
        ctx.save();
        ctx.translate(w / 2 + scale * x, floor - scale * y);
        ctx.rotate(-Math.atan2(2 * (qw * qz + qx * qy), 1 - 2 * (qy * qy + qz * qz)));
        ctx.fillStyle = spec.id === 'collision' && i === 1 ? '#128574' : side ? '#d9610c' : '#2365d4';
        ctx.strokeStyle = '#f3f7fe';
        ctx.beginPath();
        if (spec.id === 'stack') ctx.rect(-scale / 2, -scale / 2, scale, scale);
        else ctx.arc(0, 0, scale / 2, 0, 2 * Math.PI);
        ctx.fill(); ctx.stroke(); ctx.restore();
      }
      ctx.fillStyle = '#435977';
      ctx.font = '11px Mono, monospace';
      ctx.textAlign = 'right';
      ctx.fillText('XY', w - 10, 17);
      if (body) {
        const j = (step * spec.dynamic + body - 1) * STRIDE;
        return [.5 + scale * frames[j] / w, (floor - scale * frames[j + 1]) / h];
      }
    },
  };
}
