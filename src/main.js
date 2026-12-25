import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { PhysXBridge } from './physx-bridge.js';
import { buildScene, PALETTE } from './scenes.js';
import { TelemetryOscilloscope, exportSceneSnapshotJson } from './telemetry.js';
import { I18N } from './i18n.js';

// ---------------------------------------------------------------------------
// DOM References
// ---------------------------------------------------------------------------
const canvas = document.getElementById('viewport');
const loadingOverlay = document.getElementById('loadingOverlay');
const loadingSpinner = document.getElementById('loadingSpinner');
const loadingTitle = document.getElementById('loadingTitle');
const loadingSub = document.getElementById('loadingSub');
const loadingErrorBox = document.getElementById('loadingErrorBox');

const statusDot = document.getElementById('statusDot');
const engineBadge = document.getElementById('engineBadge');
const mFps = document.getElementById('mFps');
const mStep = document.getElementById('mStep');
const mActors = document.getElementById('mActors');
const mDofs = document.getElementById('mDofs');

const hintControlsEl = document.getElementById('hintControls');
const hintToolEl = document.getElementById('hintTool');
const pickedBadge = document.getElementById('pickedBadge');

const langToggleBtn = document.getElementById('langToggleBtn');
const exportJsonBtn = document.getElementById('exportJsonBtn');
const openPythonModalBtn = document.getElementById('openPythonModalBtn');
const dockToggleBtn = document.getElementById('dockToggleBtn');
const controlDock = document.getElementById('controlDock');

const presetButtons = Array.from(document.querySelectorAll('.preset-btn'));
const toolButtons = Array.from(document.querySelectorAll('.tool-btn'));

const articulationControls = document.getElementById('articulationControls');
const wreckingControls = document.getElementById('wreckingControls');
const cradleControls = document.getElementById('cradleControls');
const orbitalControls = document.getElementById('orbitalControls');

const artModeButtons = Array.from(document.querySelectorAll('.art-mode-btn'));
const artSliders = [
  { el: document.getElementById('j1Slider'), valEl: document.getElementById('j1Val') },
  { el: document.getElementById('j2Slider'), valEl: document.getElementById('j2Val') },
  { el: document.getElementById('j3Slider'), valEl: document.getElementById('j3Val') },
  { el: document.getElementById('j4Slider'), valEl: document.getElementById('j4Val') },
];
const artStiffSlider = document.getElementById('artStiffSlider');
const artStiffVal = document.getElementById('artStiffVal');
const artDampSlider = document.getElementById('artDampSlider');
const artDampVal = document.getElementById('artDampVal');

const reSwingBtn = document.getElementById('reSwingBtn');
const wreckMassSlider = document.getElementById('wreckMassSlider');
const wreckMassVal = document.getElementById('wreckMassVal');

const cradleButtons = Array.from(document.querySelectorAll('.cradle-drop-btn'));
const orbitalGMSlider = document.getElementById('orbitalGMSlider');
const orbitalGMVal = document.getElementById('orbitalGMVal');
const injectOrbitBtn = document.getElementById('injectOrbitBtn');

const shockwaveBtn = document.getElementById('shockwaveBtn');
const spawnBatchBtn = document.getElementById('spawnBatchBtn');
const pauseBtn = document.getElementById('pauseBtn');
const stepOnceBtn = document.getElementById('stepOnceBtn');
const resetSceneBtn = document.getElementById('resetSceneBtn');

const solverButtons = Array.from(document.querySelectorAll('.solver-btn'));
const solverIterSlider = document.getElementById('solverIterSlider');
const solverIterVal = document.getElementById('solverIterVal');
const gravSlider = document.getElementById('gravSlider');
const gravVal = document.getElementById('gravVal');
const restSlider = document.getElementById('restSlider');
const restVal = document.getElementById('restVal');
const fricSlider = document.getElementById('fricSlider');
const fricVal = document.getElementById('fricVal');
const timeScaleSlider = document.getElementById('timeScaleSlider');
const timeScaleVal = document.getElementById('timeScaleVal');
const debugLinesChk = document.getElementById('debugLinesChk');
const sleepColorChk = document.getElementById('sleepColorChk');

const telemetrySubtitle = document.getElementById('telemetrySubtitle');
const scopeCanvas = document.getElementById('scopeCanvas');
const scopeLegend = document.getElementById('scopeLegend');
const telemetryHead = document.getElementById('telemetryHead');
const telemetryBody = document.getElementById('telemetryBody');

const pythonModal = document.getElementById('pythonModal');
const closePythonModalBtn = document.getElementById('closePythonModalBtn');
const copyPythonBtn = document.getElementById('copyPythonBtn');
const pythonCodeBlock = document.getElementById('pythonCodeBlock');

// ---------------------------------------------------------------------------
// Three.js PBR Studio Scene + RoomEnvironment IBL
// ---------------------------------------------------------------------------
const threeScene = new THREE.Scene();
threeScene.fog = new THREE.FogExp2(0x080c12, 0.011);

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 240);
camera.position.set(10.5, 8.2, 13.0);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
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
  new THREE.MeshStandardMaterial({ color: 0x0e151f, roughness: 0.84, metalness: 0.16 })
);
groundVisual.position.set(0, -0.5, 0);
groundVisual.receiveShadow = true;
threeScene.add(groundVisual);

const gridHelper = new THREE.GridHelper(72, 72, 0x2e435a, 0x16202c);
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
  new THREE.MeshBasicMaterial({ color: 0x97e316 })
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
const state = {
  lang: 'zh',
  currentScene: 'stack',
  tool: 'shoot', // 'shoot' | 'grab' | 'blast'
  paused: false,
  sleepColoring: false,
  timeScale: 1.0,
  artMode: 'sweep', // 'sweep' | 'wave' | 'manual'
  artStiffness: 620,
  artDamping: 62,
  wreckMass: 55,
  cradleDrop: 1,
  orbitalGM: 52,
  simTime: 0,
  lastStepMs: 0,
  frameCounter: 0,
  fpsTimer: performance.now(),
  fpsValue: 60,
  pickedInfo: null, // { record, label }
};

let sceneCtx = null;
const bridge = new PhysXBridge(threeScene, simGroup);
const telemetry = new TelemetryOscilloscope(scopeCanvas, scopeLegend, telemetryHead, telemetryBody);

// Active Raycast Grab State
const grabState = {
  active: false,
  actor: null,
  record: null,
  dragPlane: new THREE.Plane(),
  targetWorld: new THREE.Vector3(),
};

// ---------------------------------------------------------------------------
// i18n Rendering
// ---------------------------------------------------------------------------
function applyLanguage() {
  const t = I18N[state.lang];
  document.title = t.pageTitle;
  document.documentElement.lang = state.lang === 'zh' ? 'zh-CN' : 'en';
  langToggleBtn.textContent = state.lang === 'zh' ? 'EN' : '中文';

  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.dataset.i18n;
    if (t[key] !== undefined) el.textContent = t[key];
  });

  presetButtons.forEach((btn) => {
    const id = btn.dataset.scene;
    const meta = t.scenes[id];
    if (!meta) return;
    btn.querySelector('.preset-name').textContent = meta.title;
    btn.querySelector('.preset-sub').textContent = meta.sub;
  });

  pauseBtn.textContent = state.paused ? t.btnResume : t.btnPause;
  telemetrySubtitle.textContent = state.currentScene === 'articulation' ? t.telemetryArt : t.telemetryRigid;
  updateToolHint();
}

function updateToolHint() {
  const t = I18N[state.lang];
  hintControlsEl.textContent = t.hintControls;
  if (state.tool === 'shoot') hintToolEl.textContent = t.hintToolShoot;
  else if (state.tool === 'grab') hintToolEl.textContent = t.hintToolGrab;
  else hintToolEl.textContent = t.hintToolBlast;
}

function updateEngineBadge() {
  engineBadge.textContent = `NVIDIA PhysX ${bridge.versionString} · WASM · ${bridge.solverType} Solver`;
}

// ---------------------------------------------------------------------------
// Boot PhysX 5.12.0
// ---------------------------------------------------------------------------
try {
  await bridge.init();
  updateEngineBadge();
} catch (err) {
  const t = I18N[state.lang];
  loadingSpinner.classList.add('hidden');
  loadingTitle.textContent = t.loadingFailed;
  loadingSub.textContent = t.loadingFailedSub;
  loadingErrorBox.classList.remove('hidden');
  loadingErrorBox.textContent = `Error: ${err?.message || err}\n\nTip: Run "python3 -m http.server 8000" in the repo directory and open http://localhost:8000/.`;
  throw err;
}

// ---------------------------------------------------------------------------
// Scene Loading & Gravity Sync
// ---------------------------------------------------------------------------
function setGravityUI(g) {
  gravSlider.value = String(g);
  gravVal.textContent = `${Number(g).toFixed(2)} m/s²`;
  bridge.setGravityY(Number(g));
}

function loadPreset(sceneId) {
  releaseGrab();
  state.currentScene = sceneId;
  state.simTime = 0;
  state.pickedInfo = null;
  pickedBadge.classList.add('hidden');

  presetButtons.forEach((btn) => btn.classList.toggle('active', btn.dataset.scene === sceneId));
  articulationControls.classList.toggle('hidden', sceneId !== 'articulation');
  wreckingControls.classList.toggle('hidden', sceneId !== 'wrecking');
  cradleControls.classList.toggle('hidden', sceneId !== 'cradle');
  orbitalControls.classList.toggle('hidden', sceneId !== 'orbital');

  // Switch gravity automatically for Orbital vs standard scenes
  if (sceneId === 'orbital') {
    setGravityUI(0);
  } else if (bridge.gravityY === 0) {
    setGravityUI(-9.81);
  }

  sceneCtx = buildScene(sceneId, bridge, camera, controls, {
    stiffness: state.artStiffness,
    damping: state.artDamping,
    wreckMass: state.wreckMass,
    cradleDrop: state.cradleDrop,
    orbitalGM: state.orbitalGM,
  });

  if (sceneId === 'articulation') {
    const initDegs = [0, -26, 54, 20];
    artSliders.forEach((s, idx) => {
      s.el.value = String(initDegs[idx]);
      s.valEl.textContent = `${initDegs[idx]}°`;
    });
  }

  telemetry.reset(sceneId === 'articulation' ? 'articulation' : 'rigid');
  const t = I18N[state.lang];
  telemetrySubtitle.textContent = sceneId === 'articulation' ? t.telemetryArt : t.telemetryRigid;

  bridge.syncMeshes(state.sleepColoring);
  sceneCtx.onAfterSync?.();
  telemetry.pushSample(bridge, sceneCtx, 0);
  telemetry.renderScope(state.lang);
  telemetry.renderTable(bridge, sceneCtx, t);
  updateMetricChips();
}

// ---------------------------------------------------------------------------
// Interactive Tools: Shoot / PhysX Raycast Grab / Point Blast
// ---------------------------------------------------------------------------
const raycaster = new THREE.Raycaster();
const MAX_PROJECTILES = 28;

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
    const oldest = bridge.projectiles.shift();
    const idx = bridge.dynamicEntries.indexOf(oldest);
    if (idx !== -1) bridge.dynamicEntries.splice(idx, 1);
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
    mass: 18.0,
    material: bridge.heavyMaterial,
    metalness: 0.9,
    roughness: 0.14,
    label: `Shot_${bridge.projectiles.length + 1}`,
    isProjectile: true,
  });

  const speed = 29.0;
  ball.actor.setLinearVelocity(
    bridge.scratchVec(direction.x * speed, direction.y * speed + 1.0, direction.z * speed),
    true
  );
  bridge.projectiles.push(ball);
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
  state.tool = toolId;
  toolButtons.forEach((b) => b.classList.toggle('active', b.dataset.tool === toolId));
  canvas.classList.remove('tool-shoot', 'tool-grab', 'tool-blast');
  canvas.classList.add(`tool-${toolId}`);
  updateToolHint();
}

let pointerDownPos = null;
canvas.addEventListener('pointerdown', (ev) => {
  if (ev.button !== 0) return;
  pointerDownPos = { x: ev.clientX, y: ev.clientY };

  if (state.tool === 'grab') {
    const ray = getRayFromEvent(ev);
    const hit = bridge.raycast(ray.origin, ray.direction, 120);
    if (hit && hit.record && hit.record.actor && !hit.record.isArticulationLink) {
      grabState.active = true;
      grabState.actor = hit.record.actor;
      grabState.record = hit.record;
      state.pickedInfo = hit.record;

      const camDir = new THREE.Vector3();
      camera.getWorldDirection(camDir);
      grabState.dragPlane.setFromNormalAndCoplanarPoint(camDir.negate(), hit.position);
      grabState.targetWorld.copy(hit.position);

      controls.enabled = false;
      grabLineMesh.visible = true;
      grabTargetOrb.visible = true;
      canvas.classList.add('grabbing');
      updatePickedBadge();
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
  if (ev.button !== 0) return;
  if (grabState.active) {
    releaseGrab();
    pointerDownPos = null;
    return;
  }
  if (!pointerDownPos) return;
  const dist = Math.hypot(ev.clientX - pointerDownPos.x, ev.clientY - pointerDownPos.y);
  pointerDownPos = null;
  if (dist >= 5) return;

  if (state.tool === 'shoot') {
    const rect = canvas.getBoundingClientRect();
    const ndcX = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    fireProjectileAtNdc(ndcX, ndcY);
  } else if (state.tool === 'blast') {
    const ray = getRayFromEvent(ev);
    const hit = bridge.raycast(ray.origin, ray.direction, 120);
    if (hit) {
      bridge.applyPointBlast(hit.position, 9.5, 36.0);
      spawnBlastRing(hit.position);
      if (hit.record) {
        state.pickedInfo = hit.record;
        updatePickedBadge();
      }
    }
  }
});

function updatePickedBadge() {
  if (!state.pickedInfo || !state.pickedInfo.actor) {
    pickedBadge.classList.add('hidden');
    return;
  }
  // Ensure actor still belongs to active scene
  if (!bridge.actorByPtr.has(state.pickedInfo.actor.ptr)) {
    state.pickedInfo = null;
    pickedBadge.classList.add('hidden');
    return;
  }
  const actor = state.pickedInfo.actor;
  const p = actor.getGlobalPose().get_p();
  const lv = actor.getLinearVelocity();
  const spd = Math.hypot(lv.get_x(), lv.get_y(), lv.get_z());
  const t = I18N[state.lang];
  pickedBadge.classList.remove('hidden');
  pickedBadge.textContent = `${t.telemetryPicked}: ${state.pickedInfo.label} | m=${actor.getMass().toFixed(1)}kg | pos=(${p.get_x().toFixed(1)}, ${p.get_y().toFixed(1)}, ${p.get_z().toFixed(1)}) | |v|=${spd.toFixed(2)}m/s`;
}

// ---------------------------------------------------------------------------
// Simulation Loop
// ---------------------------------------------------------------------------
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
  state.simTime += dt;

  bridge.syncMeshes(state.sleepColoring);
  sceneCtx?.onAfterSync?.();
  bridge.updateDebugLines();
}

function updateMetricChips() {
  let sleeping = 0;
  for (const e of bridge.dynamicEntries) {
    if (e.actor.isSleeping()) sleeping++;
  }
  const total = bridge.dynamicEntries.length;
  const active = total - sleeping;
  const dofs = sceneCtx?.art ? sceneCtx.art.getDofs() : 0;

  mStep.textContent = `${state.lastStepMs.toFixed(2)} ms`;
  mActors.textContent = `${active} / ${total}`;
  mDofs.textContent = `${dofs}`;
}

const FIXED_DT = 1.0 / 60.0;
let lastTime = performance.now();
let accumulator = 0;
let uiTimer = 0;

function animate(now) {
  requestAnimationFrame(animate);
  const frameDt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;

  state.frameCounter++;
  if (now - state.fpsTimer >= 500) {
    state.fpsValue = Math.round((state.frameCounter * 1000) / (now - state.fpsTimer));
    mFps.textContent = String(state.fpsValue);
    state.frameCounter = 0;
    state.fpsTimer = now;
  }

  if (!state.paused) {
    accumulator += frameDt * state.timeScale;
    let substeps = 0;
    while (accumulator >= FIXED_DT && substeps < 3) {
      stepPhysics(FIXED_DT);
      accumulator -= FIXED_DT;
      substeps++;
    }
  }

  updateBlastRings(frameDt);

  uiTimer += frameDt;
  if (uiTimer >= 0.06) {
    uiTimer = 0;
    updateMetricChips();
    if (!state.paused) telemetry.pushSample(bridge, sceneCtx, state.lastStepMs);
    telemetry.renderScope(state.lang);
    telemetry.renderTable(bridge, sceneCtx, I18N[state.lang]);
    if (state.pickedInfo) updatePickedBadge();
  }

  controls.update();
  renderer.render(threeScene, camera);
}

// ---------------------------------------------------------------------------
// UI Event Bindings
// ---------------------------------------------------------------------------
presetButtons.forEach((btn) => btn.addEventListener('click', () => loadPreset(btn.dataset.scene)));
toolButtons.forEach((btn) => btn.addEventListener('click', () => setTool(btn.dataset.tool)));

artModeButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    state.artMode = btn.dataset.mode;
    artModeButtons.forEach((b) => b.classList.toggle('active', b.dataset.mode === state.artMode));
  });
});

artSliders.forEach((s) => {
  s.el.addEventListener('input', () => {
    if (state.artMode !== 'manual') {
      state.artMode = 'manual';
      artModeButtons.forEach((b) => b.classList.toggle('active', b.dataset.mode === 'manual'));
    }
    s.valEl.textContent = `${s.el.value}°`;
    if (state.paused) applyArticulationTargets(state.simTime);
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
    cradleButtons.forEach((b) => b.classList.toggle('active', Number(b.dataset.drop) === state.cradleDrop));
    loadPreset('cradle');
  });
});

orbitalGMSlider.addEventListener('input', () => {
  state.orbitalGM = Number(orbitalGMSlider.value);
  orbitalGMVal.textContent = String(state.orbitalGM);
  sceneCtx?.setOrbitalGM?.(state.orbitalGM);
});
injectOrbitBtn.addEventListener('click', () => sceneCtx?.injectAsteroids?.());

shockwaveBtn.addEventListener('click', () => {
  const c = state.currentScene === 'orbital' ? new THREE.Vector3(0, 5.2, 0) : new THREE.Vector3(0, 0.5, 0);
  bridge.applyPointBlast(c, 22.0, 32.0);
  spawnBlastRing(c);
});

spawnBatchBtn.addEventListener('click', () => {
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

pauseBtn.addEventListener('click', () => {
  state.paused = !state.paused;
  const t = I18N[state.lang];
  pauseBtn.textContent = state.paused ? t.btnResume : t.btnPause;
  statusDot.classList.toggle('paused', state.paused);
});

stepOnceBtn.addEventListener('click', () => {
  if (!state.paused) {
    state.paused = true;
    pauseBtn.textContent = I18N[state.lang].btnResume;
    statusDot.classList.add('paused');
  }
  stepPhysics(FIXED_DT);
  telemetry.pushSample(bridge, sceneCtx, state.lastStepMs);
  telemetry.renderScope(state.lang);
  telemetry.renderTable(bridge, sceneCtx, I18N[state.lang]);
  updateMetricChips();
});

resetSceneBtn.addEventListener('click', () => loadPreset(state.currentScene));

solverButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    const next = btn.dataset.solver;
    if (next === bridge.solverType) return;
    solverButtons.forEach((b) => b.classList.toggle('active', b.dataset.solver === next));
    bridge.rebuildWithSolver(next);
    updateEngineBadge();
    loadPreset(state.currentScene);
  });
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
  timeScaleVal.textContent = `${state.timeScale.toFixed(2)}x`;
});

debugLinesChk.addEventListener('change', () => {
  bridge.setDebugVisualization(debugLinesChk.checked);
  if (state.paused) bridge.updateDebugLines();
});

sleepColorChk.addEventListener('change', () => {
  state.sleepColoring = sleepColorChk.checked;
  bridge.syncMeshes(state.sleepColoring);
});

langToggleBtn.addEventListener('click', () => {
  state.lang = state.lang === 'zh' ? 'en' : 'zh';
  applyLanguage();
  telemetry.renderScope(state.lang);
  telemetry.renderTable(bridge, sceneCtx, I18N[state.lang]);
  if (state.pickedInfo) updatePickedBadge();
});

exportJsonBtn.addEventListener('click', () => {
  exportSceneSnapshotJson(bridge, sceneCtx, state.currentScene, state.simTime);
});

dockToggleBtn.addEventListener('click', () => controlDock.classList.toggle('collapsed'));

openPythonModalBtn.addEventListener('click', () => pythonModal.classList.add('open'));
closePythonModalBtn.addEventListener('click', () => pythonModal.classList.remove('open'));
pythonModal.addEventListener('click', (ev) => {
  if (ev.target === pythonModal) pythonModal.classList.remove('open');
});
copyPythonBtn.addEventListener('click', async () => {
  const t = I18N[state.lang];
  try {
    await navigator.clipboard.writeText(pythonCodeBlock.textContent);
    copyPythonBtn.textContent = t.modalCopied;
    setTimeout(() => { copyPythonBtn.textContent = t.modalCopy; }, 1600);
  } catch {
    copyPythonBtn.textContent = 'Select & Copy';
  }
});

window.addEventListener('keydown', (ev) => {
  if (ev.code === 'Space' && !pythonModal.classList.contains('open')) {
    ev.preventDefault();
    fireProjectileAtNdc(0, 0);
  } else if (ev.code === 'Escape' && pythonModal.classList.contains('open')) {
    pythonModal.classList.remove('open');
  }
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Start App
setTool('shoot');
applyLanguage();
loadPreset('stack');
loadingOverlay.classList.add('hidden');
requestAnimationFrame(animate);
