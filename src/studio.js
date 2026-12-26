import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// A one-metre grid with analytic antialiasing; fades into the cyclorama at grazing angles.
function floorGrid() {
  const plane = new THREE.Mesh(
    new THREE.PlaneGeometry(72, 72),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `
      varying vec3 world;
      void main(){
        world = (modelMatrix * vec4(position,1.)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.);
      }`,
      fragmentShader: `
      varying vec3 world;
      void main(){
        vec2 uv = world.xz;
        vec2 w = max(fwidth(uv), vec2(0.0001));
        vec2 d = abs(fract(uv-0.5) - 0.5) / w;
        float line = 1.-smoothstep(.05,.87,min(d.x,d.y));
        float fade = 1.-smoothstep(5.,21.,length(uv));
        gl_FragColor = vec4(.32, .42, .59, .24 * line * fade);
      }`,
    }),
  );
  plane.rotation.x = -Math.PI / 2;
  plane.position.y = 0.004;
  return plane;
}

// Approximate ambient occlusion at the floor, in a single instanced draw.
function contactShadows() {
  const shadow = new THREE.InstancedMesh(
    new THREE.PlaneGeometry().rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {},
      vertexShader: `
      varying vec2 st; varying float alpha;
      void main(){
        st = uv * 2. - 1.;
        alpha = instanceColor.r;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position,1.);
      }`,
      fragmentShader: `
      varying vec2 st; varying float alpha;
      void main(){
        float s = max(0., 1.-dot(st,st));
        gl_FragColor = vec4(.10,.17,.32, s*s*s * alpha);
      }`,
    }),
    384,
  );
  shadow.setColorAt(0, new THREE.Color());
  shadow.frustumCulled = false;
  shadow.renderOrder = 1;
  const mat = new THREE.Matrix4();
  const color = new THREE.Color();
  shadow.update = (entries) => {
    let index = 0;
    for (const { mesh, radius } of entries) {
      const { x, y, z } = mesh.position;
      if (index >= 384) break;
      if (!mesh.parent || !mesh.visible || y > radius + 2 || y < 0) continue;
      const gap = Math.max(0, y - radius * 0.8);
      const reach = radius * 3.35 + gap;
      mat.makeScale(reach, 1, reach).setPosition(x, 0.008, z);
      shadow.setMatrixAt(index, mat);
      shadow.setColorAt(index++, color.setScalar(0.29 * Math.exp(-2.35 * gap)));
    }
    shadow.visible = index > 0;
    shadow.count = index;
    shadow.instanceMatrix.needsUpdate = true;
    if (shadow.instanceColor) shadow.instanceColor.needsUpdate = true;
  };
  return shadow;
}

export function createStudio(canvas, axis) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xeff4fc);
  scene.fog = new THREE.Fog(0xeff4fc, 16, 38);

  const camera = new THREE.PerspectiveCamera(45, 1, 0.09, 250);
  camera.position.set(0, 9, 15);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.03;
  const generator = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  scene.environment = generator.fromScene(room, 0.04).texture;
  scene.environmentIntensity = 0.44;
  room.dispose();
  generator.dispose();

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.1;
  controls.minDistance = 2;
  controls.maxDistance = 120;
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.zoomToCursor = true;

  const key = new THREE.DirectionalLight(0xfff9ed, 2.4);
  key.position.set(-9, 14, -6);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { near: 0.2, far: 50, left: -12, right: 12, top: 12, bottom: -12 });
  key.shadow.normalBias = 0.018;
  key.shadow.bias = -0.00012;
  const rim = new THREE.DirectionalLight(0xcbe3ff, 0.74);
  rim.position.set(4, 5, 9);
  scene.add(key, rim, new THREE.HemisphereLight(0xf3f6ff, 0xb3c4e0, 0.36));

  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(72, 1, 72),
    new THREE.MeshStandardMaterial({ color: 0xe4ebf6, roughness: 0.94 }),
  );
  floor.receiveShadow = true;
  floor.position.y = -0.5;
  const grid = floorGrid();
  const shadows = contactShadows();
  const group = new THREE.Group();
  scene.add(floor, grid, shadows, group);

  // A narrow viewport needs a wider vertical angle to keep the same horizontal content.
  let dirty = true;
  function invalidate() {
    dirty = true;
  }
  function resize() {
    invalidate();
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.fov = THREE.MathUtils.radToDeg(
      2 * Math.atan(Math.tan(Math.PI / 8) * Math.max(1, 1.06 / camera.aspect)),
    );
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  const ctx = axis.getContext('2d');
  const vectors = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)];
  const view = new THREE.Quaternion();
  const dir = new THREE.Vector3();
  function updateAxes() {
    ctx.setTransform(2, 0, 0, 2, 80, 80);
    ctx.clearRect(-40, -40, 80, 80);
    ctx.font = 'bold 11px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    view.copy(camera.quaternion).invert();
    vectors.forEach((v, i) => {
      dir.copy(v).applyQuaternion(view);
      ctx.strokeStyle = ctx.fillStyle = ['#e04e57', '#16996c', '#2868f2'][i];
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(dir.x * 22, -dir.y * 22);
      ctx.stroke();
      ctx.fillText('XYZ'[i], dir.x * 32, -dir.y * 32);
    });
    ctx.fillStyle = '#6b7d96';
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  controls.addEventListener('change', () => {
    invalidate();
    updateAxes();
  });
  const fog = scene.fog;
  // A deterministic sky shell follows the eye, without parallax or ray hits.
  const stars = new THREE.BufferGeometry();
  const points = [];
  for (let i = 0; i < 4400; i++) {
    const y = 1 - 2 * (i + .5) / 4400;
    const r = Math.sqrt(1 - y*y);
    const a = i * 2.39996323 + .017 * Math.sin(i * 34.23);
    points.push(190 * r * Math.cos(a), 190 * y, 190 * r * Math.sin(a));
  }
  stars.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  const sky = new THREE.Points(stars, new THREE.PointsMaterial({
    color:0xa5bfe5, size:1.45, sizeAttenuation:false, transparent:true, opacity:.65, depthWrite:false,
  }));
  scene.add(sky);
  function setScale(span = 12, space = false, showGrid = true) {
    scene.background.setHex(space ? 0x050e21 : 0xeff4fc);
    scene.fog = space ? null : fog;
    floor.visible = !space;
    grid.visible = !space && showGrid;
    sky.visible = space;
    // Extend the studio backdrop beyond the camera frustum at the larger scales.
    // The physical floor bounds remain 72 m square.
    floor.scale.x = floor.scale.z = Math.max(1, span / 12);
    Object.assign(key.shadow.camera, { left: -span, right: span, top: span, bottom: -span, far: span * 4.2 });
    key.shadow.camera.updateProjectionMatrix();
    key.position.set(-9, 14, -6).multiplyScalar(span / 12);
    key.shadow.normalBias = span * 0.00145;
    invalidate();
  }
  function draw(entries, force = true) {
    controls.update();
    if (!dirty && !force) return;
    dirty = false;
    if (sky.visible) {
      sky.position.copy(camera.position);
      shadows.visible = false;
    } else shadows.update(entries);
    const distance = camera.position.distanceTo(controls.target);
    fog.near = distance + 1;
    fog.far = distance + Math.max(17, key.shadow.camera.right * 1.6);
    renderer.render(scene, camera);
  }
  return { scene, group, camera, controls, draw, grid, renderer, invalidate, setScale };
}
