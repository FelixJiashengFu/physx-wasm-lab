// Both views use the same four numerical models. Initial-condition edits
// restart the workbench trial; the measurement view also supports sweeps.
import { catalog, validValue } from './catalog.js';

export const sharedTrials = ['bridge', 'quake', 'projectile', 'collision'];

export function trialControls(id, values) {
  return catalog[id].params.map((p, i) => ({
    ...p,
    value: validValue(values?.[i], p),
    restart: true,
    unit: p.unit && p.unit !== '°' ? ' ' + p.unit : p.unit,
  }));
}

export function buildTrial(id, bridge, camera, controls, values) {
  const sliders = trialControls(id, values);
  const conditions = Object.fromEntries(sliders.map(({ key, value }) => [key, value]));
  const trial = catalog[id].build(bridge, camera, controls, conditions);
  // The workbench keeps a narrower horizontal field than the measurements view.
  camera.position.sub(controls.target).multiplyScalar(1.27).add(controls.target);
  controls.update();
  const readings = trial.readout;
  return {
    ...trial,
    controls: sliders,
    metrics() {
      const value = trial.signal.value();
      return { [trial.signal.key]: Number.isFinite(value) ? value : null };
    },
    readout(lang) {
      return readings()
        .map(({ label, value }) => label[lang === 'zh' ? 0 : 1] + ' ' + value)
        .join(' · ');
    },
  };
}

export function measurementUrl(ctx, lang, solver, gravity, page) {
  const target = new URL(page);
  const id = { pendulum: 'wave', friction: 'incline' }[ctx.id] ?? ctx.id;
  const scene = Object.hasOwn(catalog, id) ? id : 'bridge';
  const params = new URLSearchParams({ scene, lang, solver });
  if (sharedTrials.includes(ctx.id)) {
    for (const slider of ctx.controls) params.set(slider.key, slider.value);
    params.set('gravSlider', gravity);
  }
  const url = globalThis.labPreviews || target.protocol === 'file:' ? target : new URL('./measure.html', target);
  url.hash = '';
  url.search = params.toString();
  return url.href;
}
