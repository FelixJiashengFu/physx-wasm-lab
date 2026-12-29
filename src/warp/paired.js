import { encounter, settings, SAMPLE } from './encounter.js';

export function comparisonTilt(value) {
  if (value == null || String(value).trim() === '') return null;
  const n = Number(value);
  return n >= 0 && n <= 180 ? Math.round(n) : null;
}

export const sameOrbit = (a, b) => a.peri === b.peri && a.ratio === b.ratio &&
  a.stars === b.stars && a.substeps === b.substeps;

// A pair shares the prescribed orbit and controls, never a mutable WASM
// heap. Reuse an unchanged side, including its exact seek checkpoints.
export function flybys(factory) {
  const left = factory();
  let right, model, peer;
  function set(input, versus) {
    const config = settings(input), tilt = comparisonTilt(versus);
    if (!model || !sameOrbit(config, model.config) || model.config.tilt !== config.tilt) {
      model = encounter(left, config);
    }
    if (tilt === null) {
      peer = null;
    } else if (!peer || !sameOrbit(config, peer.config) || peer.config.tilt !== tilt) {
      right ??= factory();
      peer = encounter(right, { ...config, tilt });
    }
  }

  function move(target, budget) {
    const done = model.move(target, budget);
    // Both worlds get a turn even when one has a longer path to recompute.
    const synced = !peer || peer.move(target, budget);
    return done && synced;
  }
  return { set, move, get model() { return model; }, get peer() { return peer; } };
}

// Include an off-grid selected frame once, and no cached future samples.
export function pairedCsv(model, peer) {
  if (model.frame !== peer.frame || !sameOrbit(model.config, peer.config)) throw Error('Unmatched flybys');
  const { stars, peri, ratio, tilt } = model.config;
  const rows = ['frame,time_Myr,separation_kpc,stars,peri_kpc,mass_ratio,tilt_1_deg,tilt_2_deg,' +
    'primary_1_pct,primary_2_pct,companion_1_pct,companion_2_pct,companion_1_minus_2_pp,substeps'];
  function row(a, b) {
    rows.push([a.frame, a.timeMyr, a.separationKpc, stars, peri, ratio, tilt, peer.config.tilt,
      a.primaryPct, b.primaryPct, a.companionPct, b.companionPct, a.companionPct - b.companionPct, model.config.substeps].join(','));
  }
  for (let i = 0; i <= Math.floor(model.frame / SAMPLE); i++) row(model.samples[i], peer.samples[i]);
  if (model.frame % SAMPLE) row(model.metric, peer.metric);
  return rows.join('\r\n') + '\r\n';
}
