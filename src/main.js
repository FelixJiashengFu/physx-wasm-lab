import * as THREE from 'three';
import { PhysXBridge } from './physx-bridge.js';
import { buildScene, PALETTE } from './scenes.js';
import { scales, zeroGravity } from './large/scales.js';
import { TelemetryOscilloscope, exportSceneSnapshotJson } from './telemetry.js';
import { PoseHistory, seededRandom } from './history.js';
import { createStudio } from './studio.js';
import { createTools } from './tools.js';
import { bindDriving } from './driving.js';
import { sharedTrials, trialControls, measurementUrl } from './measurement-link.js';
import { comparisonUrl, warpUrl } from './compare/link.js';
import { parseSetup, setting } from './recipe.js';
import { scaleNotes } from './scales/captions.js';
import { modes, profileFor, duration, measured } from './scales/profiles.js';
import { scenes, I18N } from './i18n.js';
import { sceneMatches } from './scene-search.js';
import { bindInterval } from './interval-ui.js';
import {
  $,
  all,
  on,
  active,
  value,
  icon,
  clock,
  toast,
  range,
  setRange,
  setToolProfile,
  updateRange,
  prepareLayout,
  localize,
  customControls,
  setDrawer,
  setMenu,
} from './ui.js';

const HZ = 60;
const canvas = $('viewport');
const timeline = $('timeline');
const poses = new PoseHistory(12 * HZ + 1);
const telemetry = new TelemetryOscilloscope(
  $('scopeCanvas'),
  $('scopeLegend'),
  $('telemetryHead'),
  $('telemetryBody'),
);
const defaults = new Map(all('#inputs input[type=range]').map((el) => [el.id.slice(0, -6), el.defaultValue]));
const sceneSettings = new Map();
const tiers = new Map();
const tierFor = (id) => tiers.get(id) ?? 2;
let lang = 'zh';
try {
  if (localStorage.getItem('physx-lang') === 'en') lang = 'en';
} catch {
  /* optional */
}
const t = () => I18N[lang];
const live = () => replayFrame === null;

let studio, bridge, tools, ctx, picked, random;
let paused = false,
  replayFrame = null,
  accumulator = 0,
  stepMs = 0,
  started = false;
let tool = 'inspect',
  view = 0,
  drop = 1,
  mode = 'sweep',
  gravity = -9.81;
let lastTime,
  statsTime,
  frames = 0,
  uiTime = 0;

function setTool(id) {
  tool = id;
  tools.setTool(id);
  active('[data-tool]', (btn) => btn.dataset.tool === id);
  updateHint();
}

function updateHint() {
  const touch = matchMedia('(pointer:coarse)').matches && tool === 'inspect';
  $('hintTool').textContent = t()[live() ? (touch ? 'touchHint' : tool + 'Hint') : 'replayHint'];
}

function transport() {
  const state = !live() ? 'replay' : paused ? 'paused' : 'running';
  $('engineState').dataset.state = state;
  $('status').textContent = t()[state];
  $('pauseBtn').innerHTML = icon(paused ? 'play' : 'pause');
  $('pauseBtn').title = t()[paused ? 'play' : 'pause'];
  $('pauseBtn').setAttribute('aria-label', $('pauseBtn').title);
  $('inputs').disabled = $('exportJsonBtn').disabled = !live();
  $('tools').hidden = !live();
  $('bodyTable').hidden = !live() || !$('intervalPanel').hidden;
  $('returnLive').hidden = live();
  $('mobileStart').hidden =
    !live() || (ctx.id !== 'stack' && !ctx.controls?.some((d) => d.onClick));
  $('driving').hidden = !live() || !ctx.drive;
  $('axes').hidden = !!ctx.drive;
  updateHint();
}

function setPaused(next) {
  if (next) ctx.drive?.({ forward: false, back: false, left: false, right: false, brake: false });
  paused = next;
  accumulator = 0;
  lastTime = performance.now();
  transport();
}

function seek(frame) {
  studio.invalidate();
  const wasLive = live();
  if (frame >= poses.last) {
    if (wasLive) return;
    replayFrame = null;
    poses.show(poses.last);
    bridge.syncMeshes($('sleepColorChk').checked);
    ctx.onAfterSync?.(poses.last / HZ);
    bridge.updateDebugLines();
  } else {
    if (wasLive) {
      tools.clear();
      bridge.debugLineSegments.visible = false;
      for (const entry of bridge.dynamicEntries) entry.mesh.material.color.copy(entry.baseColor);
    }
    replayFrame = Math.max(frame, poses.first);
    poses.show(replayFrame);
    ctx.onReplay?.(replayFrame / HZ);
  }
  if (wasLive !== live()) transport();
}

function updateInfo() {
  if (picked) {
    const v = picked.actor.getLinearVelocity();
    const speed = Math.hypot(v.get_x(), v.get_y(), v.get_z());
    const profile = ctx.profile;
    const coords = picked.mesh.position
      .toArray()
      .map(n => profile ? measured(n, 'm', profile).split(' ')[0] : n.toFixed(2))
      .join(', ');
    $('objectData').textContent =
      measured(picked.actor.getMass(), 'kg', profile) + ' · ' + measured(speed, 'm/s', profile) +
      '\n(' + coords + ') ' + measured(1, 'm', profile).split(' ')[1];
  }
  const total = bridge.dynamicEntries.length;
  let awake = 0;
  for (const entry of bridge.dynamicEntries) if (!entry.actor.isSleeping()) awake++;
  $('mActors').textContent = live() ? awake + ' / ' + total : '—';
  $('mStep').textContent = live() ? stepMs.toFixed(2) : '—';
  $('dofs').textContent = ctx.art ? ctx.art.getDofs() + ' DOF' : '';
  $('readout').textContent =
    live() || ctx.profile || scales[ctx.id] || ['galton', 'sluice', 'suspension', 'friction', 'ships'].includes(ctx.id)
      ? (ctx.readout?.(lang) ?? '')
      : '';
  if (ctx.profile) {
    const elapsed = (replayFrame ?? poses.last) / HZ * ctx.profile.T;
    $('physicalTime').textContent = 't = ' + duration(elapsed);
  }
  timeline.min = poses.first;
  timeline.max = poses.last;
  timeline.value = replayFrame ?? poses.last;
  timeline.disabled = poses.first === poses.last;
  updateRange(timeline);
  telemetry.renderScope(lang, live() ? null : replayFrame / HZ);
  if ($('dataModal').open && live()) telemetry.renderTable(bridge, ctx, t());
}

function refreshState() {
  // Parameter edits and new bodies replace the current frame, not a new timestep.
  if (!live()) return;
  studio.invalidate();
  poses.record(bridge, true);
  telemetry.pushSample(bridge, ctx, stepMs, poses.last / HZ);
  updateInfo();
}

function labelAction() {
  for (const id of ['startDomino', 'mobileStart']) {
    const shortcut = ctx.controls?.find((d) => d.onClick)?.label[lang === 'zh' ? 0 : 1];
    $(id).querySelector('span').textContent =
      id === 'mobileStart' && shortcut ? shortcut : t()[started ? 'restart' : 'start'];
  }
}

function linkMeasurements() {
  $('toWarp').href = warpUrl(lang);
  $('toCompare').href = comparisonUrl(lang, ctx.id, bridge.solverType);
  const url = measurementUrl(ctx, lang, bridge.solverType, bridge.gravityY, location.href);
  $('toMeasure').href = $('measureTrial').href = url;
  $('measureTrial').hidden = !sharedTrials.includes(ctx.id) && !['friction', 'pendulum'].includes(ctx.id);
}

let selectedMode;
const search = $('sceneSearch');
function showLibrary(mode) {
  selectedMode = mode;
  search.value = '';
  filterLibrary();
}

function filterLibrary() {
  const query = search.value.trim();
  const mode = query ? null : selectedMode;
  const matches = sceneMatches(query, mode);
  active('[data-lab-mode]', btn => btn.dataset.labMode === mode);
  $('allScenes').setAttribute('aria-pressed', String(!mode && !query));
  $('searchInfo').hidden = !query;
  $('searchInfo').textContent = !query ? '' : matches.length ? matches.length + ' ' + t().matches : t().noMatch;
  for (const btn of all('[data-scene]')) {
    const index = matches.indexOf(btn.dataset.scene);
    btn.hidden = index < 0;
    btn.style.order = query ? index : '';
  }
  for (const label of all('#presetGrid .category')) {
    label.hidden = !!query || (!!mode && (mode !== 'bench' || label.dataset.i18n === 'modesTitle'));
  }
  $('presetGrid').dataset.filter = mode ?? '';
  $('presetGrid').scrollTop = 0;
}

function showProfile() {
  const p = ctx.profile;
  const space = p?.mode === 'celestial';
  $('stage').dataset.domain = p?.mode ?? '';
  $('scaleCaption').hidden = $('unitsHelp').hidden = !p;
  $('gravSlider').closest('label').hidden = document.querySelector('.mini-pills').hidden = space;
  $('gridChk').closest('label').hidden = space;
  $('fieldOnly').hidden = !space;
  setToolProfile(p);
  if (!p) return;
  const zh = lang === 'zh';
  $('scaleName').textContent = modes[p.mode].name[zh ? 0 : 1];
  $('scaleUnit').textContent = (zh ? '1 单位 = ' : '1 unit = ') + p.grid;
  const time = duration(p.T);
  const rate = HZ * p.substeps;
  $('scaleDetails').textContent = zh
    ? '时间轴每秒对应 ' + time + ' 的物理时间，计算 ' + rate + ' 步。位置与速度按实际尺度换算，导出使用米、千克和秒。'
    : 'One timeline second covers ' + time + ' of physical time in ' + rate + ' steps. Exports use metres, kilograms and seconds.';
  $('scaleNote').textContent = scaleNotes[ctx.id][zh ? 0 : 1];
}

function showScene() {
  showProfile();
  if (selectedMode && (ctx.profile?.mode ?? 'bench') !== selectedMode) showLibrary(ctx.profile?.mode);
  linkMeasurements();
  const [name, , caption] = scenes[ctx.id][lang === 'zh' ? 0 : 1];
  $('sceneTitle').textContent = name;
  $('sceneSub').textContent = caption;
  $('tableCaption').textContent = t()[ctx.art ? 'joints' : 'fastest'];
  $('stage').dataset.experiment = ctx.id;
  // Special material experiments reserve the main panel for their own controls.
  const compact = ctx.profile || scales[ctx.id] || ['articulation', 'suspension', 'sluice', 'rover'].includes(ctx.id);
  const anchor = compact ? $('solverIterSlider').closest('label') : document.querySelector('.solver');
  anchor.before($('materials'));
  labelAction();
  active('[data-scene]', (button) => button.dataset.scene === ctx.id);
  document.querySelector('[data-scene].active').scrollIntoView({ block: 'nearest' });
  for (const panel of all('.controls > div:not(#customControls)')) {
    panel.hidden = panel.id !== ctx.id + 'Controls';
  }
  const counts = scales[ctx.id];
  if (counts) {
    $('scaleControls').hidden = false;
    for (const button of all('[data-scale]')) {
      button.textContent = counts[button.dataset.scale - 1].toLocaleString('en-US');
    }
    active('[data-scale]', button => Number(button.dataset.scale) === tierFor(ctx.id));
  }
  customControls(ctx.controls, lang, (control, index) => {
    sceneSettings.set(
      ctx.id,
      ctx.controls.map((d) => d.value),
    );
    if (control.restart) return load(ctx.id);
    // Changing the ramp, feeder or pendulum setup invalidates earlier geometry.
    if (
      control.invalidatesHistory ||
      (index === 0 && ['pendulum', 'galton'].includes(ctx.id)) ||
      ctx.id === 'friction' ||
      (ctx.id === 'pendulum' && control.onClick)
    )
      poses.first = poses.last;
    if (ctx.profile) ctx.onAfterSync?.(poses.last / HZ);
    if (control.onClick) {
      setPaused(false);
      setDrawer();
    }
    refreshState();
  });
  transport();
  updateInfo();
}

function setGravity(g) {
  if (!zeroGravity.has(ctx?.id)) gravity = g;
  setRange('grav', g);
  active('[data-grav]', (btn) => Number(btn.dataset.grav) === g);
  bridge.setGravityY(g);
  if (ctx?.id === 'loop' && live() && poses.last >= 0) ctx.onAfterSync(poses.last / HZ);
  if (ctx) linkMeasurements();
}

function load(id, solver = bridge.solverType, restore = false, params = null) {
  tools.clear();
  const keepGravity = ctx?.id === id && !restore;
  ctx?.dispose?.();
  if (bridge.solverType !== solver) bridge.rebuildWithSolver(solver);
  active('[data-solver]', (btn) => btn.dataset.solver === solver);
  random = seededRandom(12345);
  // Flush inertia left by the previous camera gesture.
  studio.controls.enableDamping = false;
  studio.controls.update();
  studio.controls.enableDamping = true;
  const profile = profileFor(id);
  const sceneGravity = keepGravity ? bridge.gravityY : zeroGravity.has(id) ? 0 : gravity;
  const requestedGravity = profile?.mode === 'celestial' ? 0 : params
    ? setting(params, 'grav', { min: -20, max: 2, step: 0.01, value: sceneGravity })
    : sceneGravity;
  if (params && scales[id]) tiers.set(id, setting(params, 'scale', { min: 1, max: 3, step: 1, value: 2 }));
  // The projectile reference curve needs launch gravity at construction time.
  if (sharedTrials.includes(id)) {
    bridge.setGravityY(requestedGravity);
    if (params)
      sceneSettings.set(
        id,
        trialControls(id).map((d, i) => setting(params, 'c' + i, d)),
      );
  }
  if (profile) {
    bridge.setGravityY(requestedGravity);
    if (params) sceneSettings.delete(id);
  }
  const build = () => buildScene(id, bridge, studio.camera, studio.controls, {
    random,
    scale: tierFor(id),
    trial: sceneSettings.get(id),
    grainLayers: value('grainLayers'),
    layers: value('layers'),
    kick: value('kick'),
    stiffness: value('artStiff'),
    damping: value('artDamp'),
    wreckMass: value('wreckMass'),
    cradleDrop: drop,
    orbitalGM: value('orbitalGM'),
  });
  ctx = build();
  if (params && profile) {
    // Validate against the actual controls before a saved value changes geometry.
    const values = ctx.controls.map((d, i) => d.onClick ? undefined : setting(params, 'c' + i, d));
    sceneSettings.set(id, values);
    if (ctx.controls.some((d, i) => d.restart && values[i] !== d.value)) {
      ctx.dispose?.();
      random = seededRandom(12345);
      ctx = build();
    }
  } else if (params && ctx.controls && !sharedTrials.includes(id)) {
    sceneSettings.set(
      id,
      ctx.controls.map((d, i) => (d.onInput ? setting(params, 'c' + i, d) : undefined)),
    );
  }
  bridge.bodyLimit = Math.max(300, bridge.dynamicEntries.length + 100);
  studio.setScale(profile?.span ?? {
    suspension: 34, fabric: 19, rover: 38, sluice: 22, ships: 36,
    spectrometer: 22, diffraction: 19, compression: 19, gyroscopes: 38, parachutes: 42, domains: 20,
  }[id], profile?.mode === 'celestial', $('gridChk').checked);
  const saved = sceneSettings.get(id);
  if (saved)
    ctx.controls.forEach((d, i) => {
      if (d.onInput && saved[i] !== d.value) {
        d.value = saved[i];
        d.onInput(d.value);
      }
    });
  setGravity(requestedGravity);
  view = 0;
  studio.controls.saveState();
  replayFrame = null;
  accumulator = stepMs = 0;
  started = false;
  poses.clear();
  telemetry.reset(ctx.art ? 'articulation' : 'rigid');
  bridge.syncMeshes($('sleepColorChk').checked);
  ctx.onAfterSync?.(0);
  if (ctx.art) driveArm(0);
  if (bridge.debugEnabled) bridge.updateDebugLines();
  refreshState();
  showScene();
  lastTime = performance.now();
}

function driveArm(time) {
  const deg =
    mode === 'manual'
      ? null
      : mode === 'sweep'
        ? [
            Math.sin(time * 1.15) * 112,
            -26 + Math.sin(time * 2.3) * 32,
            54 + Math.cos(time * 2.3) * 44,
            20 + Math.sin(time * 3.1) * 40,
          ]
        : [
            Math.sin(time * 0.85) * 145,
            Math.sin(time * 1.7) * 42,
            Math.sin(time * 1.7 - 0.9) * 78,
            Math.sin(time * 1.7 - 1.8) * 65,
          ];
  ctx.joints.forEach((joint, i) => {
    const name = 'j' + (i + 1);
    if (deg) setRange(name, Math.round(deg[i]));
    joint.targetRad = THREE.MathUtils.degToRad(value(name));
    joint.joint.setDriveTarget(joint.axis, joint.targetRad, true);
  });
}

function advance() {
  if (!live()) {
    seek(replayFrame + 1);
    if (live()) setPaused(true);
    return;
  }
  const dt = 1 / HZ;
  const time = poses.last / HZ;
  const substeps = ctx.profile?.substeps ?? 1;
  if (ctx.art) driveArm(time);
  // Keep the 60 Hz solver and samples running when the visible scene is idle.
  const moving =
    ctx.art || bridge.kinematicEntries.length || bridge.dynamicEntries.some((e) => !e.actor.isSleeping());
  tools.beforeStep();
  stepMs = 0;
  for (let j = 0; j < substeps; j++) {
    const t0 = time + j * dt / substeps;
    for (const k of bridge.kinematicEntries) k.update(t0, k.actor);
    ctx.onBeforeStep?.(dt / substeps, t0);
    const start = performance.now();
    bridge.pxScene.simulate(dt / substeps);
    bridge.pxScene.fetchResults(true);
    stepMs += performance.now() - start;
  }
  bridge.syncMeshes($('sleepColorChk').checked);
  ctx.onAfterSync?.(time + dt);
  if (moving || bridge.dynamicEntries.some((e) => !e.actor.isSleeping())) studio.invalidate();
  poses.record(bridge);
  telemetry.pushSample(bridge, ctx, stepMs, poses.last / HZ);
}

function draw(now) {
  const dt = THREE.MathUtils.clamp((now - lastTime) / 1000, 0, 0.1);
  lastTime = now;
  if (!paused) {
    accumulator += dt * HZ * Number($('speed').value);
    // Costly stress tests can run slower than wall time. Bound solver work
    // per animation frame so camera and pause events stay responsive.
    const deadline = performance.now() + 18;
    while (accumulator >= 1 && !paused) {
      accumulator -= 1;
      advance();
      if (performance.now() > deadline) {
        accumulator %= 1;
        break;
      }
    }
    if (live() && bridge.debugEnabled) bridge.updateDebugLines();
  }
  $('time').textContent = clock((replayFrame ?? poses.last) / HZ);
  tools.update(dt, $('trailsChk').checked);
  studio.draw(bridge.dynamicEntries, false);
  if (now - uiTime > 65) {
    updateInfo();
    uiTime = now;
  }
  frames++;
  if (now - statsTime > 500) {
    $('mFps').textContent = String(Math.round((frames * 1000) / (now - statsTime)));
    statsTime = now;
    frames = 0;
  }
  requestAnimationFrame(draw);
}

function startDominoes() {
  if (started || ctx.fallen() > 0) load('stack');
  ctx.start();
  started = true;
  labelAction();
  refreshState();
  setPaused(false);
  setDrawer();
}

function spawn() {
  if (!live()) return;
  if (bridge.dynamicEntries.length > bridge.bodyLimit - 6) return toast(t().limit);
  for (let i = 0; i < 6; i++) {
    const type = ['box', 'sphere', 'capsule'][i % 3];
    bridge.createDynamicActor({
      type,
      dims: [[0.68, 0.68, 0.68], [0.36], [0.22, 0.34]][i % 3],
      pos: [(random() - 0.5) * 4.5, 6.8 + i * 0.98, (random() - 0.5) * 4.5],
      rotEuler: [random() * 3, random() * 3, random() * 3],
      color: PALETTE[Math.floor(random() * PALETTE.length)],
      label: 'Spawn_' + (bridge.dynamicEntries.length + 1),
    });
  }
  refreshState();
}

function setMode(next) {
  mode = next;
  active('[data-mode]', (btn) => btn.dataset.mode === next);
}

function setupLink() {
  const params = new URLSearchParams({ solver: bridge.solverType, speed: $('speed').value });
  for (const key of defaults.keys()) {
    const slider = $(key + 'Slider');
    if (slider.closest('[hidden]') || (mode !== 'manual' && /^j[1-4]$/.test(key))) continue;
    params.set(key, slider.value);
  }
  if (ctx.id === 'cradle') params.set('drop', drop);
  if (scales[ctx.id]) params.set('scale', tierFor(ctx.id));
  if (ctx.art) params.set('mode', mode);
  ctx.controls?.forEach((d, i) => {
    if (d.onInput || d.restart) params.set('c' + i, d.value);
  });
  const url = new URL(location.href);
  url.search = '';
  url.hash = ctx.id + '?' + params;
  return url.href;
}

function openSetup() {
  const { id, params, solver, drop: count, mode: drive } = parseSetup(location.hash || '#spectrometer');
  showLibrary(profileFor(id)?.mode);
  if (!params) return load(id);
  for (const [key, initial] of defaults) {
    const el = $(key + 'Slider');
    const { min, max, step } = el;
    setRange(key, setting(params, key, { min, max, step, value: initial }));
  }
  bridge.setMaterialParams({ friction: value('fric'), restitution: value('rest') });
  bridge.setSolverIterations(value('solverIter'), Math.max(1, Math.round(value('solverIter') / 4)));
  drop = count;
  active('[data-drop]', (btn) => +btn.dataset.drop === drop);
  setMode(drive);
  const speed = params.get('speed');
  $('speed').value = [...$('speed').options].some((o) => o.value === speed) ? speed : '1';
  load(id, solver, true, params);
}

function resetDefaults() {
  for (const [name, initial] of defaults) setRange(name, initial);
  for (const el of all('#inputs input[type=checkbox]')) el.checked = el.defaultChecked;
  gravity = value('grav');
  studio.grid.visible = true;
  bridge.setMaterialParams({ friction: value('fric'), restitution: value('rest') });
  bridge.setSolverIterations(10, 3);
  bridge.setDebugVisualization(false);
  drop = 1;
  active('[data-drop]', (btn) => +btn.dataset.drop === drop);
  setMode('sweep');
  $('speed').value = '1';
  sceneSettings.clear();
  tiers.clear();
  load(ctx.id, 'TGS', true);
}

function setupParameters() {
  $('inputs').addEventListener('change', studio.invalidate);
  range('kick', (v) => ctx.setKick(v));
  range('layers');
  $('layersSlider').addEventListener('change', () => load('stack'));
  on('startDomino', startDominoes);
  on('mobileStart', () => {
    if (ctx.id === 'stack') startDominoes();
    else $('customControls').querySelector('button')?.click();
  });
  range('grainLayers');
  $('grainLayersSlider').addEventListener('change', () => load('sluice'));
  on('defaults', resetDefaults);
  for (const btn of all('[data-scale]')) {
    btn.onclick = () => {
      const tier = Number(btn.dataset.scale);
      if (tierFor(ctx.id) === tier) return;
      tiers.set(ctx.id, tier);
      load(ctx.id);
    };
  }
  for (const btn of all('[data-drop]'))
    btn.onclick = () => {
      drop = Number(btn.dataset.drop);
      active('[data-drop]', (b) => b === btn);
      load('cradle');
      setPaused(false);
      setDrawer();
    };
  range('orbitalGM', (v) => {
    ctx.setOrbitalGM(v);
    refreshState();
  });
  on('injectOrbitBtn', () => {
    if (bridge.dynamicEntries.length > 295) return toast(t().limit);
    ctx.injectAsteroids();
    refreshState();
  });
  range('wreckMass', (v) => {
    ctx.setWreckMass(v);
    refreshState();
  });
  on('reSwingBtn', () => {
    ctx.reSwing();
    setPaused(false);
    setDrawer();
  });
  for (const btn of all('[data-mode]')) btn.onclick = () => setMode(btn.dataset.mode);
  for (const key of ['j1', 'j2', 'j3', 'j4'])
    range(key, () => {
      setMode('manual');
      driveArm(poses.last / HZ);
      refreshState();
    });
  for (const name of ['artStiff', 'artDamp'])
    range(name, () => {
      ctx.setArticulationPD(value('artStiff'), value('artDamp'));
    });
  range('grav', (v) => {
    setGravity(v);
    refreshState();
  });
  for (const btn of all('[data-grav]'))
    btn.onclick = () => {
      setGravity(Number(btn.dataset.grav));
      refreshState();
    };
  range('fric', (friction) => bridge.setMaterialParams({ friction }));
  range('rest', (restitution) => bridge.setMaterialParams({ restitution }));
  for (const btn of all('[data-solver]'))
    btn.onclick = () => {
      if (btn.dataset.solver !== bridge.solverType) load(ctx.id, btn.dataset.solver);
    };
  range('solverIter', (n) => bridge.setSolverIterations(n, Math.max(1, Math.round(n / 4))));
  range('power');
  range('blastRadius');
  $('gridChk').onchange = (ev) => {
    studio.grid.visible = ev.target.checked;
  };
  $('sleepColorChk').onchange = (ev) => bridge.syncMeshes(ev.target.checked);
  $('debugLinesChk').onchange = (ev) => {
    bridge.setDebugVisualization(ev.target.checked);
    bridge.updateDebugLines();
  };
}

function screenshot() {
  studio.draw(bridge.dynamicEntries);
  canvas.toBlob((blob) => {
    if (!blob) return;
    const link = document.createElement('a');
    link.download = 'physx_' + ctx.id + '_' + $('time').value.replace(':', '-') + '.png';
    link.href = URL.createObjectURL(blob);
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1500);
  });
}

function changeView(next) {
  view = next;
  const { controls, camera } = studio;
  controls.enableDamping = false;
  controls.update();
  controls.reset();
  const distance = controls.target.distanceTo(camera.position);
  if (!view) ctx.recenter?.();
  if (view) {
    camera.position.copy(controls.target);
    if (view === 1) camera.position.add(new THREE.Vector3(0, distance, 0.01));
    else camera.position.z += distance;
    controls.update();
  }
  controls.enableDamping = true;
}

function focusMode() {
  const focused = document.body.classList.toggle('focus');
  $('focusMode').innerHTML = icon(focused ? 'minimize' : 'maximize');
  $('focusMode').dataset.title = focused ? 'leave' : 'focus';
  $('focusMode').title = t()[$('focusMode').dataset.title];
  $('focusMode').setAttribute('aria-label', $('focusMode').title);
}

function setupActions() {
  on('allScenes', () => showLibrary());
  search.oninput = filterLibrary;
  search.onkeydown = ev => {
    if (ev.isComposing) return;
    if (ev.key === 'Escape' && search.value) {
      ev.preventDefault();
      ev.stopPropagation();
      search.value = '';
      filterLibrary();
    } else if (ev.key === 'Enter' && search.value.trim()) {
      ev.preventDefault();
      const id = sceneMatches(search.value)[0];
      if (id) {
        search.blur();
        document.querySelector('[data-scene="' + id + '"]').click();
      }
    }
  };
  for (const btn of all('[data-lab-mode]')) {
    btn.onclick = () => {
      const next = btn.dataset.labMode;
      showLibrary(next);
      if (ctx.profile?.mode === next) return;
      load(modes[next].ids[0]);
      window.history.replaceState(null, '', '#' + ctx.id);
      document.querySelector('.scroll').scrollTop = 0;
      setPaused(false);
    };
  }
  for (const btn of all('[data-scene]'))
    btn.onclick = () => {
      setDrawer();
      if (ctx.id !== btn.dataset.scene) {
        const profile = profileFor(btn.dataset.scene);
        if (profile) showLibrary(profile.mode);
        load(btn.dataset.scene);
        window.history.replaceState(null, '', '#' + ctx.id);
        document.querySelector('.scroll').scrollTop = 0;
        setPaused(false);
      }
    };
  window.addEventListener('hashchange', openSetup);
  on('copySetup', async () => {
    const url = setupLink();
    try {
      await navigator.clipboard.writeText(url);
      toast(t().setupCopied);
    } catch {
      window.prompt(t().setupManual, url);
    }
  });
  for (const btn of all('[data-tool]')) btn.onclick = () => setTool(btn.dataset.tool);
  on('unpick', () => tools.clear());
  on('spawnBatchBtn', spawn);
  on('shockwaveBtn', () => tools.blastCenter(new THREE.Vector3(0, ctx.id === 'orbital' ? 5.2 : 0.5, 0)));
  on('pauseBtn', () => {
    setPaused(!paused);
    // The live readout is throttled. Freeze the range at the actual last
    // sample so a single back/forward pair always returns to the live pose.
    updateInfo();
  });
  on('stepOnceBtn', () => {
    setPaused(true);
    advance();
    if (live()) bridge.updateDebugLines();
    updateInfo();
  });
  on('resetSceneBtn', () => load(ctx.id));
  timeline.onpointerdown = () => setPaused(true);
  timeline.oninput = () => {
    setPaused(true);
    seek(Number(timeline.value));
    updateInfo();
  };
  on('returnLive', () => {
    seek(poses.last);
    setPaused(false);
  });
  on('homeCamera', () => changeView(0));
  on('viewAngle', () => changeView((view + 1) % 3));
  on('focusMode', focusMode);
  on('langToggleBtn', () => {
    lang = lang === 'zh' ? 'en' : 'zh';
    try {
      localStorage.setItem('physx-lang', lang);
    } catch {
      /* optional */
    }
    localize(lang);
    if (search.value) filterLibrary();
    showScene();
  });
  on('exportJsonBtn', () => exportSceneSnapshotJson(bridge, ctx, ctx.id, poses.last / HZ));
  on('csv', () => telemetry.exportCsv(ctx.id));
  bindInterval(telemetry, () => ({
    t: t(), live: live(), id: ctx.id, through: live() ? Infinity : replayFrame / HZ,
  }));
  for (const id of ['picture', 'snapshot']) on(id, screenshot);
  window.addEventListener('keydown', (ev) => {
    if (document.querySelector('dialog[open]') || ev.altKey || ev.ctrlKey || ev.metaKey || ev.repeat) return;
    if (ev.code === 'Escape') {
      if (!$('exportMenu').hidden) setMenu(false);
      else if (!$('shade').hidden) setDrawer();
      else if (document.body.classList.contains('focus')) focusMode();
      else if (!live()) seek(poses.last);
      else tools.clear();
      return;
    }
    if (ev.target.matches('input,select,textarea') || ev.target === $('scopeCanvas')) return;
    if (ev.key === '/') {
      ev.preventDefault();
      if (document.body.classList.contains('focus')) focusMode();
      if (window.innerWidth <= 1050) setDrawer('library');
      search.focus();
      search.select();
      return;
    }
    if (ev.code === 'Space') {
      if (ev.target.matches('button,summary,a') && document.body.classList.contains('keyboard')) return;
      ev.preventDefault();
      tools.shoot();
    }
    if (ev.code === 'KeyP') $('pauseBtn').click();
    if (ev.code === 'Period') $('stepOnceBtn').click();
    if (ev.code === 'KeyR') $('resetSceneBtn').click();
    if (ev.code === 'KeyF') changeView(0);
    if (live() && /^Digit[1-4]$/.test(ev.code)) all('[data-tool]')[Number(ev.code.at(-1)) - 1].click();
  });
  document.addEventListener('keydown', (ev) => {
    if (ev.code === 'Tab') document.body.classList.add('keyboard');
  });
  document.addEventListener('pointerdown', () => document.body.classList.remove('keyboard'));
  document.addEventListener('visibilitychange', () => {
    lastTime = statsTime = performance.now();
    frames = 0;
  });
}

try {
  prepareLayout();
  localize(lang);
  studio = createStudio(canvas, $('axes'));
  bridge = new PhysXBridge(studio.scene, studio.group);
  await bridge.init();
  $('engineBadge').textContent = bridge.versionString;
  tools = createTools({
    canvas,
    bridge,
    studio,
    history: poses,
    enabled: live,
    speed: () => value('power'),
    radius: () => value('blastRadius'),
    onPick(record) {
      picked = record;
      $('pickedBadge').hidden = !picked;
      if (picked) {
        $('objectName').textContent = picked.label;
        updateInfo();
      }
    },
    onChange: refreshState,
    onLimit: () => toast(t().limit),
  });
  setupParameters();
  setTool('inspect');
  openSetup();
  setupActions();
  bindDriving(() => (live() && !paused ? ctx : null));
  $('loadingOverlay').hidden = true;
  statsTime = lastTime = performance.now();
  requestAnimationFrame(draw);
} catch (err) {
  $('spinner').hidden = true;
  $('loadingTitle').textContent = t().failed;
  $('loadingError').hidden = false;
  $('loadingError').textContent = err.message;
  throw err;
}
