import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { STRIDE } from './protocol.js';
import { idealCentres } from './diagnostics.js';
import { orthographic } from './orthographic.js';

// No engine runs on the animation clock. Both panes read the very same
// outer step, even after changing speed, skipping a frame or seeking back.
export function makeView(canvas, side) {
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true });
  if (!context) return orthographic(canvas, side);
  const renderer = new T.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 180);
  const key = new T.DirectionalLight(0xfff8ec, 2.3);
  key.position.set(7, 16, 7);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, far: 65 });
  key.shadow.normalBias = 0.012;
  key.shadow.bias = -0.00025;
  scene.add(key, new T.HemisphereLight(0xf7fcff, 0xa3badd, 1.8));
  const ground = new T.Mesh(new T.PlaneGeometry(64, 64),
    new T.ShadowMaterial({ color: 0x26446e, opacity: 0.23 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  const grid = new T.GridHelper(64, 64, 0x9badc4, 0xb8c9e0);
  grid.material.transparent = true;
  grid.material.opacity = 0.56;
  const baseline = new T.Mesh(new T.BoxGeometry(64, 0.045, 0.05), new T.MeshBasicMaterial({ color: 0x7590b9 }));
  const box = new RoundedBoxGeometry(1, 1, 1, 2, 0.047);
  const ball = new T.SphereGeometry(0.5, 36, 24);
  const material = new T.MeshStandardMaterial({ roughness: 0.42, metalness: 0.09 });
  const cubes = new T.InstancedMesh(box, material, 192);
  const spheres = new T.InstancedMesh(ball, material, 2);
  for (const group of [cubes, spheres]) {
    group.frustumCulled = false;
    group.castShadow = group.receiveShadow = true;
    group.instanceMatrix.setUsage(T.DynamicDrawUsage);
  }
  const palette = side === 0 ? [0x174fbf, 0x2374da, 0x25a7ed] : [0xc75812, 0xf0801f, 0xffb132];
  const colors = palette.map(c => new T.Color(c));
  spheres.setColorAt(0, colors[1]);
  spheres.setColorAt(1, new T.Color(0x0e9a88));
  for (let i = 0; i < 192; i++) cubes.setColorAt(i, colors[i % 3]);
  const trail = new T.Line(new T.BufferGeometry(), new T.LineBasicMaterial({ color: palette[0], transparent: true, opacity: 0.7 }));
  trail.frustumCulled = false;
  scene.add(ground, grid, baseline, cubes, spheres, trail);
  const pose = new T.Object3D(), marker = new T.Vector3();
  let spec, frames, active;
  function fit() {
    const width = canvas.clientWidth, height = canvas.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    const aspect = width / height;
    const stack = spec.id === 'stack', dim3 = spec.dimension === 3;
    const oblique = stack && dim3;
    const compact = width < 350;
    const target = (stack ? 3.6 : spec.id === 'collision' ? 1.25 : 2.65) - (compact ? 0.45 : 0);
    const depth = dim3 ? (spec.dynamic >= 96 ? 4 : 2) : 1;
    const span = stack ? (spec.dynamic / (6 * depth) * 1.08 + depth * 0.5 + 1.5) : 7.8;
    const extent = Math.max(stack ? 9.7 : 6.9, span / aspect) * (compact ? 0.56 : 0.5);
    Object.assign(camera, { left: -extent * aspect, right: extent * aspect, top: extent, bottom: -extent });
    camera.position.set(oblique ? 10 : 0, target + (oblique ? 6 : dim3 ? 2 : 0), 22);
    camera.lookAt(0, target, 0);
    camera.updateProjectionMatrix();
  }
  return {
    fit,
    load(next, data) {
      spec = next;
      frames = data;
      const stack = spec.id === 'stack', dim3 = spec.dimension === 3;
      grid.visible = ground.visible = dim3 && spec.id !== 'collision';
      baseline.visible = !dim3 && (stack || spec.id === 'bounce');
      cubes.visible = stack;
      spheres.visible = !stack;
      active = stack ? cubes : spheres;
      active.count = spec.dynamic;
      if (stack) {
        const perLayer = spec.dynamic / 6;
        for (let i = 0; i < active.count; i++) {
          active.setColorAt(i, colors[(i + Math.floor(i / perLayer)) % 3]);
        }
        active.instanceColor.needsUpdate = true;
      }
      trail.visible = Boolean(data && spec.id === 'flight');
      if (trail.visible) {
        const points = [];
        for (let j = 0; j < data.length; j += STRIDE) points.push(new T.Vector3().fromArray(data, j));
        trail.geometry.dispose();
        trail.geometry = new T.BufferGeometry().setFromPoints(points);
      }
      fit();
    },
    draw(step, body) {
      if (!frames) {
        renderer.clear();
        return;
      }
      for (let i = 0; i < spec.dynamic; i++) {
        const offset = (step * spec.dynamic + i) * STRIDE;
        pose.position.fromArray(frames, offset);
        pose.quaternion.fromArray(frames, offset + 3).normalize();
        pose.scale.set(1, 1, spec.dimension === 2 && spec.id === 'stack' ? 0.1 : 1);
        pose.updateMatrix();
        active.setMatrixAt(i, pose.matrix);
      }
      active.instanceMatrix.needsUpdate = true;
      if (trail.visible) trail.geometry.setDrawRange(0, step + 1);
      renderer.render(scene, camera);
      if (body) {
        marker.fromArray(frames, (step * spec.dynamic + body - 1) * STRIDE).project(camera);
        return [(marker.x + 1) / 2, (1 - marker.y) / 2];
      }
    },
  };
}

const left = 56, right = 23;
export function graphFrame(rect, clientX, steps) {
  const fraction = (clientX - rect.left - left) / Math.max(1, rect.width - left - right);
  return Math.round(Math.max(0, Math.min(1, fraction)) * steps);
}

export function plot(canvas, spec, lines, tick, mode) {
  const dpr = Math.min(2, devicePixelRatio);
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const c = canvas.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, w, h);
  const samples = lines.filter(Boolean).flat();
  if (!samples.length) return;
  const guide = mode === 'signal' && spec.id === 'flight'
    ? Array.from({ length: spec.steps + 1 }, (_, i) => idealCentres(spec, i * spec.dt)[0][1]) : null;
  const lo = mode === 'signal' ? Math.min(...samples, ...(guide || [])) : 0;
  const hi = Math.max(...samples, ...(guide || []), lo + (mode === 'signal' ? .01 : .000001));
  const margin = (hi - lo) * .1;
  const min = lo - margin, max = hi + margin;
  const x = i => left + (w - left - right) * i / spec.steps;
  const y = v => 8 + (h - 32) * (max - v) / (max - min);
  c.font = '11px Mono, monospace';
  c.fillStyle = '#53677f';
  c.textAlign = 'right';
  for (let i = 0; i <= 2; i++) {
    const v = lo + (hi - lo) * i / 2;
    const label = v && (Math.abs(v) < .01 || Math.abs(v) >= 1e4) ? v.toExponential(1) : +v.toPrecision(3);
    c.fillText(label, left - 8, y(v) + 4, left - 10);
    c.strokeStyle = '#dae3ef';
    c.beginPath(); c.moveTo(x(0), y(v)); c.lineTo(x(spec.steps), y(v)); c.stroke();
  }
  c.textAlign = 'center';
  const n = w < 480 ? 3 : 6;
  for (let i = 0; i <= n; i++) {
    const t = spec.steps * i / n;
    c.fillText((t * spec.dt).toFixed(2), x(t), h - 3);
  }
  function draw(data, color, dash, marker) {
    if (!data) return;
    c.strokeStyle = c.fillStyle = color;
    c.lineWidth = marker ? 2 : 1.5;
    c.setLineDash(dash);
    c.beginPath();
    data.forEach((v, i) => i ? c.lineTo(x(i), y(v)) : c.moveTo(x(i), y(v)));
    c.stroke();
    c.setLineDash([]);
    if (marker) {
      c.beginPath(); c.arc(x(tick), y(data[tick]), 3.6, 0, Math.PI * 2); c.fill();
    }
  }
  c.strokeStyle = '#7a8da6';
  c.beginPath(); c.moveTo(x(tick), 2); c.lineTo(x(tick), h - 20); c.stroke();
  draw(guide, '#34455c', [2, 3], false);
  draw(lines[0], '#205af1', [], true);
  draw(lines[1], '#c95308', [6, 4], true);
}
