// Only numerical experiment settings belong in a setup link. A JSON data
// snapshot, recording, or file path is never interpreted as a preset.
import { scenes } from './i18n.js';

export function parseSetup(hash) {
  const [id, query] = hash.slice(1).split('?');
  if (!Object.hasOwn(scenes, id)) return { id: 'stack' };
  if (!query) return { id };
  const params = new URLSearchParams(query);
  return {
    id,
    params,
    solver: params.get('solver') === 'PGS' ? 'PGS' : 'TGS',
    drop: [1, 2, 3].find((n) => n === Number(params.get('drop'))) ?? 1,
    mode: ['manual', 'wave'].includes(params.get('mode')) ? params.get('mode') : 'sweep',
  };
}

export function setting(params, key, { min, max, step, value }) {
  const raw = params.get(key);
  const v = Number(raw);
  if (!raw?.trim() || !Number.isFinite(v) || v < Number(min) || v > Number(max)) return Number(value);
  const quantized = +min + Math.round((v - min) / step) * step;
  return Number(quantized.toFixed(6));
}
