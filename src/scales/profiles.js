// One PhysX unit represents L metres, T seconds and M kilograms. Keep the
// solver near unit scale; convert only at instrument and export boundaries.
export const modes = {
  micro: { name: ['微观', 'Micro'], range: '0.1–10 mm', ids: ['sieve', 'settling', 'deflector'] },
  bench: { name: ['常规', 'Everyday'], range: '1 cm–100 m', ids: ['breakshot', 'beats', 'loop'] },
  engineering: { name: ['工程', 'Engineering'], range: '100 m–10 km', ids: ['rockfall', 'damper', 'launch'] },
  celestial: { name: ['天体', 'Celestial'], range: '10 km–AU', ids: ['binary', 'transfer', 'flyby'] },
};

const profiles = {};
function profile(mode, id, L, T, M, span, substeps, grid) {
  profiles[id] = { mode, L, T, M, span, substeps, grid, speed: L / T, energy: M * (L / T) ** 2 };
}
for (const id of modes.micro.ids) profile('micro', id, 0.001, Math.sqrt(0.001), 1e-6, 20, 4, '1 mm');
for (const id of modes.bench.ids) profile('bench', id, 1, 1, 1, 12, id === 'beats' ? 1 : 4, '1 m');
for (const [i, id] of modes.engineering.ids.entries()) {
  profile('engineering', id, 100, 10, 1e6, [22, 19, 26][i], 1, '100 m');
}
profile('celestial', 'binary', 14959787070, 2e6, 1.98847e30, 24, 1, '0.1 AU');
profile('celestial', 'transfer', 2e6, 2000, 1000, 26, 1, '2,000 km');
profile('celestial', 'flyby', 1e8, 10000, 1000, 24, 1, '100,000 km');

export const profileFor = (id) => profiles[id];
export function duration(seconds) {
  if (seconds >= 86400) return +(seconds / 86400).toFixed(2) + ' d';
  if (seconds >= 3600) return +(seconds / 3600).toFixed(2) + ' h';
  if (seconds > 0 && seconds < 1) return +(seconds * 1000).toFixed(2) + ' ms';
  return +seconds.toFixed(3) + ' s';
}
export function measured(value, unit, profile) {
  let n = value;
  if (profile) {
    const { L, M, speed, mode } = profile;
    if (unit === 'kg') n *= M;
    if (unit === 'm') n *= L;
    if (unit === 'm/s') n *= speed;
    if (mode === 'micro') {
      n *= unit === 'kg' ? 1e6 : 1e3;
      unit = { kg: 'mg', m: 'mm', 'm/s': 'mm/s' }[unit];
    } else if (mode === 'celestial' && unit !== 'kg') {
      n /= 1e3;
      unit = 'k' + unit;
    }
  }
  return +n.toPrecision(4) + ' ' + unit;
}
