// Preserve the exact rendered camera. Label the two panels so an exported
// comparison remains readable without the surrounding controls.
export function labelledPair(canvas, panels) {
  const output = document.createElement('canvas');
  output.width = canvas.width;
  output.height = canvas.height;
  const c = output.getContext('2d');
  c.drawImage(canvas, 0, 0);
  c.scale(canvas.width / canvas.clientWidth, canvas.height / canvas.clientHeight);
  for (const [i, { x, y, w, h, model }] of panels.entries()) {
    const { tilt } = model.config;
    const { companionPct, timeMyr } = model.metric;
    c.fillStyle = '#020611ca';
    c.fillRect(x, y, w, 34);
    c.fillStyle = i ? '#81eedb' : '#ffd3aa';
    c.font = 'bold 13px Mono, monospace';
    c.fillText(tilt + '°   B > 15 kpc  ' + companionPct.toFixed(2) + '%', x + 12, y + 21, w - 115);
    c.fillStyle = '#d6e4ff';
    c.textAlign = 'right';
    c.font = '12px Mono, monospace';
    c.fillText(timeMyr.toFixed(1) + ' Myr', x + w - 12, y + 21);
    c.textAlign = 'left';
    c.strokeStyle = '#839fbb55';
    c.strokeRect(x, y, w, h);
  }
  return output;
}
