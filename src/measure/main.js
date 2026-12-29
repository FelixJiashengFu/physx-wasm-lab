import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { PhysXBridge } from '../physx-bridge.js';
import { buildScene, PALETTE } from './scenes.js';
import { TelemetryOscilloscope, exportSceneSnapshotJson } from './telemetry.js';
import { MotionProbe, axisWidget } from '../probe.js';
import { icon } from '../icons.js';
import { catalog, groups, defaults, validValue } from '../catalog.js';
import { bindSweep } from '../sweep-ui.js';
import { I18N } from './i18n.js';
import { comparisonUrl, warpUrl } from '../compare/link.js';

// ---------------------------------------------------------------------------
// DOM References
// ---------------------------------------------------------------------------
const $ = id => document.getElementById(id);
document.querySelectorAll('[data-icon]').forEach(el => icon(el, el.dataset.icon));
document.addEventListener('input', ev => {
  if (ev.target.type === 'range') paintSlider(ev.target);
});
document.querySelectorAll('input[type=range]').forEach(paintSlider);
const canvas = $('viewport');
const loadingOverlay = $('loadingOverlay');

const statusDot = $('statusDot');
const engineBadge = $('engineBadge');
const mFps = $('mFps');
const mStep = $('mStep');
const mActors = $('mActors');
const mDofs = $('mDofs');

const hintToolEl = $('hintTool');

const langToggleBtn = $('langToggleBtn');
const exportJsonBtn = $('exportJsonBtn');
const openPythonModalBtn = $('openPythonModalBtn');
const dockToggleBtn = $('dockToggleBtn');
const controlDock = $('controlDock');

const toolButtons = Array.from(document.querySelectorAll('.tool-btn'));

const articulationControls = $('articulationControls');
const wreckingControls = $('wreckingControls');
const cradleControls = $('cradleControls');
const orbitalControls = $('orbitalControls');

const artModeButtons = Array.from(document.querySelectorAll('.art-mode-btn'));
const artSliders = [
  { el: $('j1Slider'), valEl: $('j1Val') },
  { el: $('j2Slider'), valEl: $('j2Val') },
  { el: $('j3Slider'), valEl: $('j3Val') },
  { el: $('j4Slider'), valEl: $('j4Val') },
];
const artStiffSlider = $('artStiffSlider');
const artStiffVal = $('artStiffVal');
const artDampSlider = $('artDampSlider');
const artDampVal = $('artDampVal');

const reSwingBtn = $('reSwingBtn');
const wreckMassSlider = $('wreckMassSlider');
const wreckMassVal = $('wreckMassVal');

const cradleButtons = Array.from(document.querySelectorAll('.cradle-drop-btn'));
const orbitalGMSlider = $('orbitalGMSlider');
const orbitalGMVal = $('orbitalGMVal');
const injectOrbitBtn = $('injectOrbitBtn');

const shockwaveBtn = $('shockwaveBtn');
const spawnBatchBtn = $('spawnBatchBtn');
const pauseBtn = $('pauseBtn');
const stepOnceBtn = $('stepOnceBtn');
const resetSceneBtn = $('resetSceneBtn');

const solverButtons = Array.from(document.querySelectorAll('.solver-btn'));
const solverIterSlider = $('solverIterSlider');
const solverIterVal = $('solverIterVal');
const gravSlider = $('gravSlider');
const gravVal = $('gravVal');
const restSlider = $('restSlider');
const restVal = $('restVal');
const fricSlider = $('fricSlider');
const fricVal = $('fricVal');
const timeScaleSlider = $('timeScaleSlider');
const debugLinesChk = $('debugLinesChk');
const sleepColorChk = $('sleepColorChk');

const scopeCanvas = $('scopeCanvas');
const scopeLegend = $('scopeLegend');
const telemetryHead = $('telemetryHead');
const telemetryBody = $('telemetryBody');

const pythonModal = $('pythonModal');
const closePythonModalBtn = $('closePythonModalBtn');
const copyPythonBtn = $('copyPythonBtn');
const pythonCodeBlock = $('pythonCodeBlock');

// ---------------------------------------------------------------------------
// Three.js PBR Studio Scene + RoomEnvironment IBL
// ---------------------------------------------------------------------------
const threeScene = new THREE.Scene();
threeScene.fog = new THREE.FogExp2(0x142335, 0.029);

threeScene.background = new THREE.Color(0x142335);
const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 240);
camera.position.set(10.5, 8.2, 13.0);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;

// Procedural PBR studio reflections (zero external HDRI)
const pmremGenerator = new THREE.PMREMGenerator(renderer);
const roomEnv = new RoomEnvironment();
threeScene.environment = pmremGenerator.fromScene(roomEnv, 0.04).texture;
threeScene.environmentIntensity = 0.55;
roomEnv.dispose();
pmremGenerator.dispose();

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.target.set(0, 2.0, 0);
controls.minDistance = 4;
controls.maxDistance = 48;
controls.maxPolarAngle = Math.PI * 0.488;

const hemiLight = new THREE.HemisphereLight(0xcbe4ff, 0x121922, 0.52);
threeScene.add(hemiLight);

const keyLight = new THREE.DirectionalLight(0xfff6e8, 2.05);
keyLight.position.set(14, 22, 13);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.camera.near = 2;
keyLight.shadow.camera.far = 68;
keyLight.shadow.camera.left = -20;
keyLight.shadow.camera.right = 20;
keyLight.shadow.camera.top = 20;
keyLight.shadow.camera.bottom = -20;
keyLight.shadow.bias = -0.0004;
threeScene.add(keyLight);

const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.72);
rimLight.position.set(-15, 11, -12);
threeScene.add(rimLight);

const groundVisual = new THREE.Mesh(
  new THREE.BoxGeometry(72, 1.0, 72),
  new THREE.MeshStandardMaterial({ color: 0x101c2b, roughness: 0.84, metalness: 0.16 })
);
groundVisual.position.set(0, -0.5, 0);
groundVisual.receiveShadow = true;
threeScene.add(groundVisual);

const gridHelper = new THREE.GridHelper(72, 72, 0x405976, 0x263951);
gridHelper.position.y = 0.004;
threeScene.add(gridHelper);

const simGroup = new THREE.Group();
threeScene.add(simGroup);

// Visual VFX: Grab tether line + Expanding Blast Rings
const grabLinePositions = new Float32Array(6);
const grabLineGeo = new THREE.BufferGeometry();
grabLineGeo.setAttribute('position', new THREE.BufferAttribute(grabLinePositions, 3));
const grabLineMesh = new THREE.Line(
  grabLineGeo,
  new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.95 })
);
grabLineMesh.frustumCulled = false;
grabLineMesh.visible = false;
threeScene.add(grabLineMesh);

const grabTargetOrb = new THREE.Mesh(
  new THREE.SphereGeometry(0.14, 16, 12),
  new THREE.MeshBasicMaterial({ color: 0x42dbc0 })
);
grabTargetOrb.visible = false;
threeScene.add(grabTargetOrb);

const blastRings = []; // { mesh, age, maxAge }
function spawnBlastRing(pos) {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.25, 0.48, 40),
    new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.9, side: THREE.DoubleSide })
  );
  ring.position.copy(pos);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = Math.max(0.06, ring.position.y);
  threeScene.add(ring);
  blastRings.push({ mesh: ring, age: 0, maxAge: 0.55 });
}

function updateBlastRings(dt) {
  for (let i = blastRings.length - 1; i >= 0; i--) {
    const r = blastRings[i];
    r.age += dt;
    const t = r.age / r.maxAge;
    if (t >= 1) {
      threeScene.remove(r.mesh);
      r.mesh.geometry.dispose();
      r.mesh.material.dispose();
      blastRings.splice(i, 1);
    } else {
      const s = 1 + t * 14;
      r.mesh.scale.set(s, s, 1);
      r.mesh.material.opacity = (1 - t) * 0.85;
    }
  }
}

// ---------------------------------------------------------------------------
// Application State
// ---------------------------------------------------------------------------
const initial = new URLSearchParams(location.search);
const firstId = Object.hasOwn(catalog, initial.get('scene')) ? initial.get('scene') : 'bridge';
const state = {
  lang: initial.get('lang') === 'en' ? 'en' : 'zh',
  currentScene: firstId, tool: 'probe', paused: initial.get('paused') === '1',
  sleepColoring: false, timeScale: 1, simTime: 0, steps: 0, lastStepMs: 0,
  artMode: ['manual','wave'].includes(initial.get('mode')) ? initial.get('mode') : 'sweep',
  cradleDrop: [2,3].includes(+initial.get('drop')) ? +initial.get('drop') : 1,
  frameCounter: 0, fpsTimer: performance.now(), fpsValue: 0,
};

let sceneCtx = null;
const bridge = new PhysXBridge(threeScene, simGroup);
const telemetry = new TelemetryOscilloscope(scopeCanvas, scopeLegend, telemetryHead, telemetryBody);
const probe = new MotionProbe(threeScene, camera, controls);
const drawAxes = axisWidget($('axes'), camera);
const home = { position: new THREE.Vector3(), target: new THREE.Vector3() };
const configs = Object.fromEntries(Object.keys(catalog).map(id =>
  [id, defaults(id, id === firstId ? initial : undefined)]));
const grabState = {
  active: false, actor: null, record: null,
  dragPlane: new THREE.Plane(), targetWorld: new THREE.Vector3(),
};
const translated = pair => pair[state.lang === 'zh' ? 0 : 1];
const tr = key => I18N[state.lang][key];
function describe(el, label) {
  el.title = label;
  el.setAttribute('aria-label', label);
}
let toastTimer;
function toast(message) {
  clearTimeout(toastTimer);
  $('toast').textContent = message;
  $('toast').hidden = false;
  toastTimer = setTimeout(() => { $('toast').hidden = true; }, 2100);
}
function paintSlider(input) {
  input.style.setProperty('--fill', (input.value - input.min) * 100 / (input.max - input.min) + '%');
}
function selectButtons(list, key, value) {
  for (const el of list) {
    const active = el.dataset[key] === String(value);
    el.classList.toggle('active', active);
    el.setAttribute('aria-pressed', String(active));
  }
}
const presetButtons = [];
for (const group of groups) {
  const heading = document.createElement('h3');
  $('presetGrid').append(heading);
  for (const id of group.ids) {
    const el = document.createElement('button');
    el.dataset.scene = id;
    el.className = 'preset-btn';
    const thumb = `./src/previews/${id}.webp`;
    el.innerHTML = `<img src="${globalThis.labPreviews?.[thumb] ?? thumb}" alt=""><span></span>`;
    $('presetGrid').append(el);
    presetButtons.push(el);
  }
}
$('count').textContent = presetButtons.length;

function renderParams() {
  const id = state.currentScene;
  const config = configs[id];
  const meta = catalog[id];
  $('sceneTitle').textContent = translated(meta.title);
  $('sceneSub').textContent = translated(meta.sub);
  $('guide').textContent = translated(meta.guide);
  $('sweepOpen').hidden = !meta.build;
  $('params').replaceChildren();
  for (const param of meta.params || []) {
    const row = document.createElement('div');
    row.className = 'slider-item';
    row.innerHTML = '<span class="slider-head"><label class="name"></label><output class="val"></output></span><input type="range">';
    const input = row.querySelector('input');
    const { key, min, max, step } = param;
    row.querySelector('.name').textContent = translated(param.label);
    input.dataset.param = key;
    input.id = 'scene-param-' + key;
    row.querySelector('label').htmlFor = input.id;
    Object.assign(input, { min, max, step, value: config[key] });
    describe(input, translated(param.label) + ' · ' + tr('apply'));
    input.oninput = () => {
      row.querySelector('output').textContent = [input.value, param.unit].filter(Boolean).join(' ');
      paintSlider(input);
    };
    input.onchange = () => {
      config[key] = Number(input.value);
      loadPreset(id);
    };
    input.oninput();
    $('params').append(row);
  }
}

function renderReadings() {
  const data = sceneCtx?.readout?.() || [];
  const box = $('readings');
  if (data.length !== box.children.length) {
    box.innerHTML = data.map(() => '<div><span></span><b></b></div>').join('');
  }
  data.forEach(({ label, value }, i) => {
    const tile = box.children[i];
    if (tile.firstChild.textContent !== translated(label)) tile.firstChild.textContent = translated(label);
    if (tile.lastChild.textContent !== value) tile.lastChild.textContent = value;
  });
}

function updatePlayback() {
  describe(pauseBtn, tr(state.paused ? 'btnResume' : 'btnPause'));
  icon(pauseBtn, state.paused ? 'play' : 'pause');
  statusDot.classList.toggle('paused', state.paused);
  describe(statusDot, tr(state.paused ? 'paused' : 'running'));
  document.body.classList.toggle('paused', state.paused);
}

function applyLanguage() {
  document.title = 'PhysX Lab · ' + translated(catalog[state.currentScene].title);
  document.documentElement.lang = state.lang === 'zh' ? 'zh-CN' : 'en';
  langToggleBtn.querySelector('span').textContent = state.lang === 'zh' ? 'EN' : '中文';
  $('toCompare').href = comparisonUrl(state.lang, state.currentScene, bridge.solverType);
  $('toWarp').href = warpUrl(state.lang);
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = tr(el.dataset.i18n); });
  document.querySelectorAll('[data-tip]').forEach(el => describe(el, tr(el.dataset.tip)));
  document.querySelectorAll('#presetGrid h3').forEach((el, i) => { el.textContent = translated(groups[i].name); });
  for (const btn of presetButtons) {
    const meta = catalog[btn.dataset.scene];
    btn.querySelector('span').textContent = translated(meta.title);
    btn.title = translated(meta.sub);
  }
  $('shortcuts').innerHTML = [['P','play'],['.','btnStep'],['R','btnReset'],['Space','space'],['1 – 4','probe'],['C','home'],['F','focus']]
    .map(([key, label]) => `<div><kbd>${key}</kbd>${label === 'probe' ? ['probe','toolGrab','toolShoot','toolBlast'].map(tr).join(' / ') : tr(label)}</div>`).join('');
  updatePlayback();
  updateToolHint();
  renderParams();
  renderReadings();
}

function updateToolHint() {
  hintToolEl.textContent = tr(document.querySelector(`[data-tool="${state.tool}"]`).dataset.tip);
}
function updateEngineBadge() {
  engineBadge.textContent = 'WASM · ' + bridge.solverType;
  engineBadge.title = 'NVIDIA PhysX ' + bridge.versionString;
}

function setGravityUI(g) {
  gravSlider.value = g;
  gravVal.textContent = Number(g).toFixed(2) + ' m/s²';
  bridge.setGravityY(Number(g));
  selectButtons(document.querySelectorAll('[data-grav]'), 'grav', g);
  paintSlider(gravSlider);
}

function redrawScope() {
  const signal = $('channel').querySelector('[value="signal"]');
  signal.hidden = !sceneCtx.signal;
  signal.textContent = sceneCtx.signal ? translated(sceneCtx.signal.label) : '';
  $('channel').value = telemetry.channel;
  $('channel').querySelector('[value="joints"]').hidden = state.currentScene !== 'articulation';
  $('energyNote').hidden = telemetry.channel !== 'energy';
  $('reference').hidden = !telemetry.referenceLabel;
  $('reference').firstElementChild.textContent = telemetry.referenceLabel;
  telemetry.renderScope(state.lang);
}

function recenter() {
  probe.follow.checked = false;
  // Flush any pending orbit damping before reapplying the saved view.
  controls.enableDamping = false;
  controls.update();
  controls.enableDamping = true;
  camera.position.copy(home.position);
  controls.target.copy(home.target);
  controls.update();
}

// Setup links in the two views describe different apparatus configurations.
// Return to the corresponding workbench experiment with a clean setup.
function workbenchUrl(id) {
  const destination = Boolean(globalThis.labPreviews) || location.protocol === 'file:'
    ? new URL(location.href)
    : new URL('./index.html', location.href);
  destination.search = '';
  destination.hash = ({ wave: 'pendulum', incline: 'friction' })[id] ?? id;
  return destination.href;
}

function loadPreset(sceneId, solver = bridge.solverType) {
  const changed = state.currentScene !== sceneId;
  releaseGrab();
  pointerDownPos = null;
  probe.clear();
  updateBlastRings(1);
  sceneCtx?.dispose?.();
  const isFirstRun = !sceneCtx;
  sceneCtx = null;
  if (solver !== bridge.solverType) bridge.rebuildWithSolver(solver);
  selectButtons(solverButtons, 'solver', solver);
  updateEngineBadge();
  if (changed && (sceneId === 'orbital' || state.currentScene === 'orbital')) {
    setGravityUI(sceneId === 'orbital' ? 0 : -9.81);
  }
  state.currentScene = sceneId;
  $('toWorkbench').href = workbenchUrl(sceneId);
  $('toCompare').href = comparisonUrl(state.lang, sceneId, bridge.solverType);
  shotId = 0;
  tableOffset = 0;
  state.simTime = state.steps = state.lastStepMs = accumulator = 0;
  selectButtons(presetButtons, 'scene', sceneId);
  for (const [id, section] of Object.entries({
    articulation: articulationControls, wrecking: wreckingControls, cradle: cradleControls, orbital: orbitalControls,
  })) section.classList.toggle('hidden', id !== sceneId);
  const spec = catalog[sceneId];
  const config = configs[sceneId];
  if (changed) {
    $('toast').hidden = true;
    renderParams();
    controlDock.scrollTop = 0;
  }
  document.title = 'PhysX Lab · ' + translated(spec.title);
  controls.enableDamping = false;
  controls.update();
  controls.maxDistance = 100;
  if (spec.build) {
    bridge.clearScene();
    sceneCtx = spec.build(bridge, camera, controls, config);
  } else {
    sceneCtx = buildScene(sceneId, bridge, camera, controls, {
      ...config, stiffness: state.artStiffness, damping: state.artDamping,
      wreckMass: state.wreckMass, cradleDrop: state.cradleDrop, orbitalGM: state.orbitalGM,
    });
  }
  if (sceneCtx.art) applyArticulationTargets(0);
  controls.enableDamping = true;
  home.position.copy(camera.position);
  home.target.copy(controls.target);
  telemetry.reset(sceneId === 'articulation' ? 'articulation' : 'rigid', sceneId);
  bridge.syncMeshes(state.sleepColoring);
  sceneCtx.onAfterSync?.(0);
  telemetry.pushSample(bridge, sceneCtx, 0, 0);
  if (isFirstRun || changed) {
    if (sceneId === 'pachinko') telemetry.setChannel('motion');
    else if (sceneCtx.signal) telemetry.setChannel('signal');
  }
  redrawScope();
  refreshMeasurements();
  lastTime = performance.now();
  invalidate();
}

// ---------------------------------------------------------------------------
// Interactive Tools: Shoot / PhysX Raycast Grab / Point Blast
// ---------------------------------------------------------------------------
const raycaster = new THREE.Raycaster();
const MAX_PROJECTILES = 28;
let shotId = 0;

function getRayFromEvent(ev) {
  const rect = canvas.getBoundingClientRect();
  const ndcX = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
  const ndcY = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera({ x: ndcX, y: ndcY }, camera);
  return raycaster.ray;
}

function fireProjectileAtNdc(ndcX, ndcY) {
  raycaster.setFromCamera({ x: ndcX, y: ndcY }, camera);
  const { origin, direction } = raycaster.ray;

  while (bridge.projectiles.length >= MAX_PROJECTILES) {
    const oldest = bridge.projectiles[0];
    if (grabState.actor === oldest.actor) releaseGrab();
    if (probe.record?.actor === oldest.actor) probe.clear();
    bridge.removeDynamicEntry(oldest);
  }

  const spawnPos = [
    origin.x + direction.x * 1.4,
    Math.max(0.45, origin.y + direction.y * 1.4),
    origin.z + direction.z * 1.4,
  ];
  const ball = bridge.createDynamicActor({
    type: 'sphere',
    dims: [0.42],
    pos: spawnPos,
    color: 0xe2e8f0,
    mass: Number($('shotMass').value),
    material: bridge.heavyMaterial,
    metalness: 0.9,
    roughness: 0.14,
    label: `Shot_${++shotId}`,
    isProjectile: true,
  });

  const speed = Number($('shotSpeed').value);
  ball.actor.setLinearVelocity(
    bridge.scratchVec(direction.x * speed, direction.y * speed, direction.z * speed),
    true
  );
  bridge.projectiles.push(ball);
  state.dirty = true;
}

function releaseGrab() {
  if (!grabState.active) return;
  grabState.active = false;
  grabState.actor = null;
  grabState.record = null;
  controls.enabled = true;
  grabLineMesh.visible = false;
  grabTargetOrb.visible = false;
  canvas.classList.remove('grabbing');
}

function applyGrabSpringForce() {
  if (!grabState.active || !grabState.actor) return;
  const P = bridge.PhysX;
  const p = grabState.actor.getGlobalPose().get_p();
  const lv = grabState.actor.getLinearVelocity();

  const dx = grabState.targetWorld.x - p.get_x();
  const dy = grabState.targetWorld.y - p.get_y();
  const dz = grabState.targetWorld.z - p.get_z();

  const mass = grabState.actor.getMass();
  const stiffness = 85.0 * mass;
  const damping = 12.5 * mass;

  const fx = dx * stiffness - lv.get_x() * damping;
  const fy = dy * stiffness - lv.get_y() * damping;
  const fz = dz * stiffness - lv.get_z() * damping;

  // Clamp peak acceleration to keep WASM solver rock solid
  const maxForce = 260 * mass;
  const mag = Math.hypot(fx, fy, fz);
  const scale = mag > maxForce ? maxForce / mag : 1.0;

  grabState.actor.addForce(
    bridge.scratchVec(fx * scale, fy * scale, fz * scale),
    P.PxForceModeEnum.eFORCE,
    true
  );

  // Update visual laser tether
  grabLinePositions[0] = p.get_x();
  grabLinePositions[1] = p.get_y();
  grabLinePositions[2] = p.get_z();
  grabLinePositions[3] = grabState.targetWorld.x;
  grabLinePositions[4] = grabState.targetWorld.y;
  grabLinePositions[5] = grabState.targetWorld.z;
  grabLineGeo.attributes.position.needsUpdate = true;
  grabTargetOrb.position.copy(grabState.targetWorld);
}

function setTool(toolId) {
  releaseGrab();
  pointerDownPos = null;
  state.tool = toolId;
  selectButtons(toolButtons, 'tool', toolId);
  canvas.classList.remove('tool-probe', 'tool-shoot', 'tool-grab', 'tool-blast');
  canvas.classList.add(`tool-${toolId}`);
  updateToolHint();
}

let pointerDownPos = null;
canvas.addEventListener('pointerdown', (ev) => {
  if (!ev.isPrimary) { pointerDownPos = null; releaseGrab(); return; }
  if (ev.button !== 0) return;
  canvas.focus({ preventScroll: true });
  pointerDownPos = { id: ev.pointerId, x: ev.clientX, y: ev.clientY };

  if (state.tool === 'grab') {
    const ray = getRayFromEvent(ev);
    const hit = bridge.raycast(ray.origin, ray.direction, 120);
    if (hit && hit.record && hit.record.actor && !hit.record.isArticulationLink) {
      grabState.active = true;
      grabState.actor = hit.record.actor;
      grabState.record = hit.record;
      probe.select(hit.record);

      const camDir = new THREE.Vector3();
      camera.getWorldDirection(camDir);
      grabState.dragPlane.setFromNormalAndCoplanarPoint(camDir.negate(), hit.position);
      grabState.targetWorld.copy(hit.position);

      controls.enabled = false;
      grabLineMesh.visible = true;
      grabTargetOrb.visible = true;
      canvas.classList.add('grabbing');
    }
  }
});

canvas.addEventListener('pointermove', (ev) => {
  if (!grabState.active) return;
  const ray = getRayFromEvent(ev);
  const pt = new THREE.Vector3();
  if (ray.intersectPlane(grabState.dragPlane, pt)) {
    pt.y = Math.max(0.45, pt.y);
    grabState.targetWorld.copy(pt);
  }
});

window.addEventListener('pointerup', (ev) => {
  if (ev.button !== 0 || pointerDownPos?.id !== ev.pointerId) return;
  if (grabState.active) {
    releaseGrab();
    pointerDownPos = null;
    return;
  }
  const dist = Math.hypot(ev.clientX - pointerDownPos.x, ev.clientY - pointerDownPos.y);
  pointerDownPos = null;
  if (dist >= 5) return;

  if (state.tool === 'probe') {
    const ray = getRayFromEvent(ev);
    const record = bridge.raycast(ray.origin, ray.direction, 120)?.record;
    probe.select(record);
    if (!record) toast(tr('noHit'));
  } else if (state.tool === 'shoot') {
    const rect = canvas.getBoundingClientRect();
    const ndcX = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    fireProjectileAtNdc(ndcX, ndcY);
  } else if (state.tool === 'blast') {
    const ray = getRayFromEvent(ev);
    const hit = bridge.raycast(ray.origin, ray.direction, 120);
    if (hit) {
      bridge.applyPointBlast(hit.position, Number($('blastRadius').value), Number($('blastStrength').value));
      spawnBlastRing(hit.position);
      if (hit.record) probe.select(hit.record);
    }
  }
});

function cancelDrag() {
  pointerDownPos = null;
  releaseGrab();
}
window.addEventListener('pointercancel', cancelDrag);
window.addEventListener('blur', cancelDrag);
document.addEventListener('visibilitychange', () => {
  cancelDrag();
  lastTime = performance.now();
  accumulator = 0;
});

function applyArticulationTargets(timeSec) {
  if (!sceneCtx || sceneCtx.id !== 'articulation') return;

  if (state.artMode === 'sweep') {
    const degs = [
      Math.sin(timeSec * 1.15) * 112,
      -26 + Math.sin(timeSec * 2.3) * 32,
      54 + Math.cos(timeSec * 2.3) * 44,
      20 + Math.sin(timeSec * 3.1) * 40,
    ];
    degs.forEach((d, i) => {
      artSliders[i].el.value = String(Math.round(d));
      paintSlider(artSliders[i].el);
      artSliders[i].valEl.textContent = `${Math.round(d)}°`;
    });
  } else if (state.artMode === 'wave') {
    const degs = [
      Math.sin(timeSec * 0.85) * 145,
      Math.sin(timeSec * 1.7) * 42,
      Math.sin(timeSec * 1.7 - 0.9) * 78,
      Math.sin(timeSec * 1.7 - 1.8) * 65,
    ];
    degs.forEach((d, i) => {
      artSliders[i].el.value = String(Math.round(d));
      paintSlider(artSliders[i].el);
      artSliders[i].valEl.textContent = `${Math.round(d)}°`;
    });
  }

  sceneCtx.joints.forEach((jm, i) => {
    const rad = (parseFloat(artSliders[i].el.value) * Math.PI) / 180;
    jm.targetRad = rad;
    jm.joint.setDriveTarget(jm.axis, rad, true);
  });
}

function stepPhysics(dt) {
  // Update kinematic targets (e.g., spinning paddles)
  for (const k of bridge.kinematicEntries) {
    k.update(state.simTime, k.actor);
  }
  applyArticulationTargets(state.simTime);
  applyGrabSpringForce();
  sceneCtx?.onBeforeStep?.(dt, state.simTime);

  const t0 = performance.now();
  bridge.pxScene.simulate(dt);
  bridge.pxScene.fetchResults(true);
  state.lastStepMs = performance.now() - t0;
  state.simTime = ++state.steps * FIXED_DT;

  bridge.syncMeshes(state.sleepColoring);
  sceneCtx?.onAfterSync?.(state.simTime);
  probe.sample();
  telemetry.pushSample(bridge, sceneCtx, state.lastStepMs, state.simTime);
  bridge.updateDebugLines();
}

function refreshMeasurements() {
  $('clock').textContent = state.simTime.toFixed(2) + ' s';
  renderReadings();
  probe.render();
  telemetry.renderScope(state.lang);
  if ($('states').open) {
    const total = bridge.dynamicEntries.length;
    $('pages').hidden = !!sceneCtx.art || total <= pageSize;
    $('prev').disabled = tableOffset === 0;
    $('next').disabled = tableOffset + pageSize >= total;
    $('range').textContent = `${tableOffset + 1}–${Math.min(tableOffset + pageSize, total)} / ${total}`;
    telemetry.renderTable(bridge, sceneCtx, I18N[state.lang], tableOffset, pageSize);
  }
  let sleeping = 0;
  for (const e of bridge.dynamicEntries) {
    if (e.actor.isSleeping()) sleeping++;
  }
  const total = bridge.dynamicEntries.length;
  const active = total - sleeping;
  const dofs = sceneCtx?.art ? sceneCtx.art.getDofs() : 0;

  mStep.textContent = !state.steps ? '–' : state.lastStepMs === 0 ? '<0.1 ms' : `${state.lastStepMs.toFixed(2)} ms`;
  mActors.textContent = `${active} / ${total}`;
  $('dofChip').hidden = !dofs;
  mDofs.textContent = `${dofs}`;
}

const FIXED_DT = 1 / 60;
let lastTime = performance.now();
let accumulator = 0;
let uiTimer = 0;
// A stationary, paused apparatus should not keep redrawing its shadow map.
let needsRender = true;
function invalidate() { needsRender = true; }
controls.addEventListener('change', invalidate);
for (const event of ['click', 'input', 'pointerdown', 'pointerup', 'keydown']) {
  document.addEventListener(event, invalidate, true);
}
canvas.addEventListener('webglcontextrestored', invalidate);

function animate(now) {
  requestAnimationFrame(animate);
  const frameDt = Math.min(0.1, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;

  if (state.paused && !needsRender && !blastRings.length && !state.dirty && !controls.update()) {
    if (mFps.textContent !== '–') mFps.textContent = '–';
    state.frameCounter = 0;
    state.fpsTimer = now;
    return;
  }
  needsRender = false;
  state.frameCounter++;
  if (now - state.fpsTimer >= 500) {
    state.fpsValue = Math.round((state.frameCounter * 1000) / (now - state.fpsTimer));
    mFps.textContent = String(state.fpsValue);
    state.frameCounter = 0;
    state.fpsTimer = now;
  }

  if (!state.paused) {
    accumulator = Math.min(6 * FIXED_DT, accumulator + frameDt * state.timeScale);
    let substeps = 0;
    while (accumulator >= FIXED_DT && substeps < 6) {
      stepPhysics(FIXED_DT);
      accumulator -= FIXED_DT;
      substeps++;
    }
  }

  updateBlastRings(frameDt);

  uiTimer += frameDt;
  if (uiTimer >= 0.06) {
    uiTimer = 0;
    if (!state.paused || state.dirty) {
      refreshMeasurements();
      state.dirty = false;
    }
  }
  controls.update();
  drawAxes();

  renderer.render(threeScene, camera);
}

// ---------------------------------------------------------------------------
// UI Event Bindings
// ---------------------------------------------------------------------------
let tableOffset = 0;
const pageSize = 8;
$('states').ontoggle = refreshMeasurements;
$('prev').onclick = () => { tableOffset -= pageSize; refreshMeasurements(); };
$('next').onclick = () => { tableOffset += pageSize; refreshMeasurements(); };
telemetryBody.onclick = event => {
  const button = event.target.closest('button');
  if (!button) return;
  const entry = bridge.dynamicEntries[tableOffset + button.closest('tr').sectionRowIndex];
  if (modal.open) modal.close();
  probe.select(bridge.actorByPtr.get(entry.ptr));
  if (matchMedia('(max-width: 760px)').matches) window.scrollTo(0, 0);
};

const tools = { shotMass: 'kg', shotSpeed: 'm/s', blastRadius: 'm', blastStrength: 'm/s' };
for (const [id, unit] of Object.entries(tools)) {
  const input = $(id);
  input.oninput = () => { input.nextElementSibling.textContent = input.value + ' ' + unit; };
}
function toggleSettings(open) {
  $('toolSettings').hidden = !open;
  $('tuneTools').classList.toggle('active', open);
  $('tuneTools').setAttribute('aria-expanded', String(open));
}
$('tuneTools').onclick = () => toggleSettings($('toolSettings').hidden);
document.addEventListener('pointerdown', event => {
  if (!event.target.closest('#toolSettings, #tuneTools')) toggleSettings(false);
});
toolButtons.forEach((btn) => btn.addEventListener('click', () => setTool(btn.dataset.tool)));

artModeButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    state.artMode = btn.dataset.mode;
    selectButtons(artModeButtons, 'mode', state.artMode);
  });
});

artSliders.forEach((s) => {
  s.el.addEventListener('input', () => {
    if (state.artMode !== 'manual') {
      state.artMode = 'manual';
      selectButtons(artModeButtons, 'mode', state.artMode);
    }
    s.valEl.textContent = `${s.el.value}°`;
    if (state.paused) {
      applyArticulationTargets(state.simTime);
      state.dirty = true;
    }
  });
});

artStiffSlider.addEventListener('input', () => {
  state.artStiffness = Number(artStiffSlider.value);
  artStiffVal.textContent = String(state.artStiffness);
  sceneCtx?.setArticulationPD?.(state.artStiffness, state.artDamping);
});

artDampSlider.addEventListener('input', () => {
  state.artDamping = Number(artDampSlider.value);
  artDampVal.textContent = String(state.artDamping);
  sceneCtx?.setArticulationPD?.(state.artStiffness, state.artDamping);
});

reSwingBtn.addEventListener('click', () => sceneCtx?.reSwing?.());
wreckMassSlider.addEventListener('input', () => {
  state.wreckMass = Number(wreckMassSlider.value);
  wreckMassVal.textContent = `${state.wreckMass} kg`;
  sceneCtx?.setWreckMass?.(state.wreckMass);
});

cradleButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    state.cradleDrop = Number(btn.dataset.drop);
    selectButtons(cradleButtons, 'drop', state.cradleDrop);
    loadPreset('cradle');
  });
});

orbitalGMSlider.addEventListener('input', () => {
  state.orbitalGM = Number(orbitalGMSlider.value);
  orbitalGMVal.textContent = String(state.orbitalGM);
  sceneCtx?.setOrbitalGM?.(state.orbitalGM);
});
injectOrbitBtn.addEventListener('click', () => {
  if (bridge.dynamicEntries.length >= 250) return toast(tr('limit'));
  sceneCtx?.injectAsteroids?.();
  state.dirty = true;
});

shockwaveBtn.addEventListener('click', () => {
  const c = state.currentScene === 'orbital' ? new THREE.Vector3(0, 5.2, 0) : new THREE.Vector3(0, 0.5, 0);
  bridge.applyPointBlast(c, 22.0, 32.0);
  spawnBlastRing(c);
});

spawnBatchBtn.addEventListener('click', () => {
  state.dirty = true;
  if (bridge.dynamicEntries.length >= 250) return toast(tr('limit'));
  const types = ['box', 'sphere', 'capsule'];
  for (let i = 0; i < 6; i++) {
    const type = types[i % 3];
    const dims = type === 'box' ? [0.68, 0.68, 0.68] : type === 'sphere' ? [0.36] : [0.22, 0.34];
    bridge.createDynamicActor({
      type,
      dims,
      pos: [(Math.random() - 0.5) * 4.5, 6.8 + i * 0.85, (Math.random() - 0.5) * 4.5],
      rotEuler: [Math.random() * 3, Math.random() * 3, Math.random() * 3],
      color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
      density: 2.0,
      label: `Spawn_${bridge.dynamicEntries.length + 1}`,
    });
  }
});

solverIterSlider.addEventListener('input', () => {
  const iters = Number(solverIterSlider.value);
  solverIterVal.textContent = `${iters} pos / ${Math.max(1, Math.round(iters / 4))} vel`;
  bridge.setSolverIterations(iters, Math.max(1, Math.round(iters / 4)));
});

gravSlider.addEventListener('input', () => setGravityUI(gravSlider.value));
document.querySelectorAll('.mini-pill[data-grav]').forEach((pill) => {
  pill.addEventListener('click', () => setGravityUI(pill.dataset.grav));
});

restSlider.addEventListener('input', () => {
  const r = Number(restSlider.value);
  restVal.textContent = r.toFixed(2);
  bridge.setMaterialParams({ restitution: r });
});

fricSlider.addEventListener('input', () => {
  const f = Number(fricSlider.value);
  fricVal.textContent = f.toFixed(2);
  bridge.setMaterialParams({ friction: f });
});

timeScaleSlider.addEventListener('input', () => {
  state.timeScale = Number(timeScaleSlider.value);
});

debugLinesChk.addEventListener('change', () => {
  bridge.setDebugVisualization(debugLinesChk.checked);
  if (state.paused) bridge.updateDebugLines();
});

sleepColorChk.addEventListener('change', () => {
  state.sleepColoring = sleepColorChk.checked;
  bridge.syncMeshes(state.sleepColoring);
});

pauseBtn.onclick = () => {
  state.paused = !state.paused;
  if (state.paused) refreshMeasurements();
  updatePlayback();
  lastTime = performance.now();
};
stepOnceBtn.onclick = () => {
  state.paused = true;
  updatePlayback();
  stepPhysics(FIXED_DT);
  refreshMeasurements();
};
resetSceneBtn.onclick = () => loadPreset(state.currentScene);
for (const btn of solverButtons) {
  btn.onclick = () => {
    if (btn.dataset.solver !== bridge.solverType) loadPreset(state.currentScene, btn.dataset.solver);
  };
}

function showLibrary(open) {
  document.body.classList.toggle('menu-open', open);
  $('menu').setAttribute('aria-expanded', String(open));
  if (open) $('library').querySelector('.active')?.focus();
}
for (const btn of presetButtons) {
  btn.onclick = () => {
    showLibrary(false);
    loadPreset(btn.dataset.scene);
    if (window.matchMedia('(max-width: 760px)').matches) window.scrollTo(0, 0);
  };
}
$('toWorkbench').onclick = () => {
  try { localStorage.setItem('physx-lang', state.lang); } catch { /* Optional preference. */ }
};
$('menu').onclick = () => showLibrary(true);
$('sceneMenu').onclick = () => {
  if (window.matchMedia('(max-width: 1080px)').matches) showLibrary(true);
  else $('library').querySelector('.active')?.focus();
};
$('closeMenu').onclick = $('shade').onclick = () => showLibrary(false);

$('channel').onchange = ev => {
  telemetry.setChannel(ev.target.value);
  redrawScope();
};
$('pin').onclick = () => {
  const id = state.currentScene;
  const label = [bridge.solverType, state.simTime.toFixed(2)+' s',
    ...(catalog[id].params || []).map(p => configs[id][p.key] + (p.unit || ''))].join(' · ');
  telemetry.pinReference(label);
  redrawScope();
  toast(tr('pinned'));
};
$('unpin').onclick = () => { telemetry.clearReference(); redrawScope(); };
$('csv').onclick = () => telemetry.downloadCsv(state.currentScene, bridge.solverType);
exportJsonBtn.onclick = () => exportSceneSnapshotJson(bridge, sceneCtx, state.currentScene, state.simTime, Object.fromEntries(setupQuery()));

const modal = $('scopeModal');
$('expandScope').onclick = () => {
  if (modal.open) return modal.close();
  modal.append($('scope'));
  modal.showModal();
  icon($('expandScope'), 'contract');
  describe($('expandScope'), tr('modalClose'));
  redrawScope();
};
modal.onclose = () => {
  $('scopeHome').append($('scope'));
  icon($('expandScope'), 'expand');
  describe($('expandScope'), tr('expandScope'));
  redrawScope();
};
new ResizeObserver(() => telemetry.renderScope(state.lang)).observe(scopeCanvas);
$('help').onclick = () => $('helpModal').showModal();
openPythonModalBtn.onclick = () => pythonModal.showModal();
closePythonModalBtn.onclick = () => pythonModal.close();
document.querySelectorAll('dialog').forEach(d => {
  d.onclick = ev => { if (ev.target === d || ev.target.closest('[data-close]')) d.close(); };
});
copyPythonBtn.onclick = async () => {
  try {
    await navigator.clipboard.writeText(pythonCodeBlock.textContent);
    copyPythonBtn.textContent = tr('modalCopied');
    setTimeout(() => { copyPythonBtn.textContent = tr('modalCopy'); }, 1600);
  } catch {
    window.getSelection().selectAllChildren(pythonCodeBlock);
  }
};

const sceneSliders = {
  articulation: [artStiffSlider, artDampSlider, ...artSliders.map(s => s.el)],
  orbital: [orbitalGMSlider], wrecking: [wreckMassSlider],
};
const physicsSliders = [solverIterSlider, gravSlider, restSlider, fricSlider, ...Object.keys(tools).map($)];
function restoreInput(input, raw) {
  const value = validValue(raw, {
    min: input.min, max: input.max, step: input.step, value: input.defaultValue,
  });
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
}
$('defaults').onclick = () => {
  const id = state.currentScene;
  configs[id] = defaults(id);
  for (const input of sceneSliders[id] || []) restoreInput(input);
  if (id === 'articulation') state.artMode = 'sweep';
  if (id === 'cradle') state.cradleDrop = 1;
  selectButtons(artModeButtons, 'mode', state.artMode);
  selectButtons(cradleButtons, 'drop', state.cradleDrop);
  renderParams();
  loadPreset(id);
};
function setupQuery() {
  const scene = state.currentScene;
  const q = new URLSearchParams({ scene, lang: state.lang, solver: bridge.solverType, ...configs[scene] });
  for (const input of [...physicsSliders, ...(sceneSliders[scene] || [])]) {
    q.set(input.id, input.value);
  }
  if (scene === 'articulation') q.set('mode', state.artMode);
  if (scene === 'cradle') q.set('drop', state.cradleDrop);
  q.set('rate', state.timeScale);
  return q;
}
$('share').onclick = () => shareSetup();
function shareSetup(extras = {}) {
  const q = setupQuery();
  for (const [key, value] of Object.entries(extras)) q.set(key, value);
  const url = new URL(location.href);
  url.hash = '';
  url.search = q;
  const local = Boolean(globalThis.labPreviews) || location.protocol === 'file:';
  $('link').value = local ? url.search : url.href;
  $('shareInfo').textContent = tr(local ? 'localShare' : 'shareInfo');
  $('copyLink').textContent = tr(local ? 'copySettings' : 'copy');
  $('invalidLink').hidden = true;
  $('shareModal').showModal();
  $('link').select();
}
$('loadLink').onclick = () => {
  // Use parameters only. Never navigate to a pasted host, path or protocol.
  const query = new URLSearchParams($('link').value.trim().split('?').at(-1).split('#')[0]);
  if (!Object.hasOwn(catalog, query.get('scene'))) {
    $('invalidLink').hidden = false;
    return;
  }
  location.search = query.toString();
};
$('copyLink').onclick = async () => {
  try {
    await navigator.clipboard.writeText($('link').value);
    $('shareModal').close();
    toast(tr('modalCopied'));
  } catch { $('link').select(); }
};

function focusMode(enabled) {
  showLibrary(false);
  document.body.classList.toggle('focus-mode', enabled);
  icon($('focus'), enabled ? 'contract' : 'expand');
}
$('cameraHome').onclick = recenter;
$('focus').onclick = () => focusMode(!document.body.classList.contains('focus-mode'));
dockToggleBtn.onclick = () => document.body.classList.toggle('dock-hidden');
$('screenshot').onclick = () => {
  renderer.render(threeScene, camera);
  canvas.toBlob(blob => {
    if (!blob) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'PhysX-' + state.currentScene + '-' + state.simTime.toFixed(2) + 's.png';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  });
};
langToggleBtn.onclick = () => {
  state.lang = state.lang === 'zh' ? 'en' : 'zh';
  applyLanguage();
  redrawScope();
  refreshMeasurements();
};
window.addEventListener('keydown', ev => {
  if (document.querySelector('dialog[open]') || ev.altKey || ev.ctrlKey || ev.metaKey) return;
  if (ev.code === 'Escape') {
    if (document.body.classList.contains('menu-open')) showLibrary(false);
    else if (!$('toolSettings').hidden) toggleSettings(false);
    else if (probe.record) probe.clear();
    else focusMode(false);
    return;
  }
  if (ev.target.closest('input, select, textarea') || (ev.code === 'Space' && ev.target.closest('button, summary'))) return;
  if (ev.code === 'Space') {
    ev.preventDefault();
    if (!ev.repeat) fireProjectileAtNdc(0,0);
    return;
  }
  const action = {
    KeyP: pauseBtn, Period: stepOnceBtn, KeyR: resetSceneBtn, KeyC: $('cameraHome'), KeyF: $('focus'),
    Digit1: toolButtons[0], Digit2: toolButtons[1], Digit3: toolButtons[2], Digit4: toolButtons[3],
  }[ev.code];
  if (action && (!ev.repeat || action === stepOnceBtn)) action.click();
});

function resizeStage() {
  const { clientWidth: w, clientHeight: h } = $('stage');
  if (!w || !h) return;
  camera.aspect = w / h;
  camera.zoom = Math.min(1, camera.aspect / 1.48);
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
  invalidate();
}
new ResizeObserver(resizeStage).observe($('stage'));
resizeStage();

const restoreSweep = bindSweep(() => ({
  scene: state.currentScene, values: { ...configs[state.currentScene] }, lang: state.lang,
  playing: !state.paused, gravity: bridge.gravityY, iterations: bridge.solverPosIters,
  friction: Number(fricSlider.value), restitution: Number(restSlider.value),
}), () => pauseBtn.click(), () => pauseBtn.click(), shareSetup);

await bridge.init();
for (const input of [...physicsSliders, ...Object.values(sceneSliders).flat()]) {
  const raw = initial.get(input.id) ?? (input === gravSlider && firstId === 'orbital' ? '0' : null);
  // Automatic trajectories drive their sliders, so avoid changing mode on boot.
  if (artSliders.some(s => s.el === input) && state.artMode !== 'manual') continue;
  restoreInput(input, raw);
}
selectButtons(artModeButtons, 'mode', state.artMode);
selectButtons(cradleButtons, 'drop', state.cradleDrop);
const speed = initial.get('rate');
if (Array.from(timeScaleSlider.options).some(o => o.value === speed)) {
  timeScaleSlider.value = speed;
  state.timeScale = Number(speed);
}
setTool('probe');
applyLanguage();
loadPreset(firstId, initial.get('solver') === 'PGS' ? 'PGS' : 'TGS');
loadingOverlay.classList.add('hidden');
restoreSweep(initial);
requestAnimationFrame(animate);
