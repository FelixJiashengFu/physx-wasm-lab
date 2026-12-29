import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// Faint, deterministic backdrop. Only the two coloured populations below are
// measurements, and their coordinates are read directly from WASM memory.
function backdrop() {
  const field = document.createElement('canvas');
  field.width = 1800;
  field.height = 1080;
  const c = field.getContext('2d');
  const gradient = c.createRadialGradient(800, 540, 0, 900, 540, 1100);
  gradient.addColorStop(0, '#0b182d');
  gradient.addColorStop(1, '#020611');
  c.fillStyle = gradient;
  c.fillRect(0, 0, 1800, 1080);
  let seed = 547;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 2400; i++) {
    const r = 0.5 + 1.45 * rand() ** 5;
    c.fillStyle = 'rgba(198,220,251,' + (rand() * 0.55 + 0.1) + ')';
    c.beginPath();
    c.arc(rand() * 1800, rand() * 1080, r, 0, Math.PI * 2);
    c.fill();
  }
  return field;
}

function stars() {
  const material = new T.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending,
    uniforms: { size: { value: 1 }, opacity: { value: 1 }, split: { value: 1 } },
    vertexShader: `
      uniform float size, split;
      varying float light;
      varying vec3 tint;
      void main() {
        float id = float(gl_VertexID);
        float noise = fract(id * .618033989);
        light = .32 + .68 * pow(noise, 4.);
        tint = id < split ? vec3(.19,.57,1.) : vec3(1.,.41,.12);
        tint = mix(tint, vec3(1.,.97,.9), .55 * pow(noise, 12.));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        gl_PointSize = size * (1. + light);
      }`,
    fragmentShader: `
      varying vec3 tint;
      varying float light;
      uniform float opacity;
      void main() {
        vec2 uv = gl_PointCoord * 2. - 1.;
        float r2 = dot(uv, uv);
        float a = exp(-14. * r2) + .105 * max(0., exp(-3.5 * r2) - .03);
        gl_FragColor = vec4(tint, a * opacity * light);
      }`,
  });
  const points = new T.Points(new T.BufferGeometry(), material);
  points.frustumCulled = false;
  return points;
}

function core(index) {
  const material = new T.ShaderMaterial({
    transparent: true, blending: T.AdditiveBlending, depthTest: false, depthWrite: false,
    uniforms: { color: { value: index ? new T.Vector3(1, .45, .11) : new T.Vector3(.16, .51, 1) } },
    vertexShader: `
      varying vec2 st;
      void main() {
        st = 2. * uv - 1.;
        vec4 p = modelViewMatrix * vec4(0., 0., 0., 1.);
        gl_Position = projectionMatrix * (p + vec4(position.xy, 0., 0.));
      }`,
    fragmentShader: `
      varying vec2 st;
      uniform vec3 color;
      void main() {
        float r = length(st);
        float glow = .42 * pow(max(0., 1. - r), 3.) + .78 * exp(-15. * r);
        gl_FragColor = vec4(color * glow + vec3(1.) * 1.65 * exp(-44. * r), 1.);
      }`,
  });
  return new T.Mesh(new T.PlaneGeometry(1.24, 1.24), material);
}

function webgl(canvas, context, camera, field) {
  const renderer = new T.WebGLRenderer({ canvas, context, antialias: true });
  const scene = new T.Scene();
  scene.background = new T.CanvasTexture(field);
  scene.background.colorSpace = T.SRGBColorSpace;
  const clouds = [stars(), stars()], centres = [core(0), core(1)];
  const lines = [0x64c1ff, 0xffb067].map(color => new T.Line(new T.BufferGeometry(),
    new T.LineDashedMaterial({ color, transparent: true, opacity: .52, dashSize: .052, gapSize: .043, depthTest: false })));
  scene.add(...lines, ...clouds, ...centres);
  let current;
  const dims = new T.Vector2();
  return (panels, paths, width, height, dpr, scale) => {
    const model = panels[0].model;
    if (current !== model) {
      current = model;
      lines.forEach((line, i) => {
        line.geometry.dispose();
        line.geometry = new T.BufferGeometry().setFromPoints(model.path.map(({ positions: pos }) =>
          new T.Vector3(pos[2 * i], 0, pos[2 * i + 1])));
        line.computeLineDistances();
      });
    }
    if (renderer.getSize(dims).x !== width || dims.y !== height || renderer.getPixelRatio() !== dpr) {
      renderer.setPixelRatio(dpr);
      renderer.setSize(width, height, false);
    }
    const pos = model.path[model.frame].positions;
    centres.forEach((mesh, i) => mesh.position.set(pos[2 * i], 0, pos[2 * i + 1]));
    lines.forEach(line => { line.visible = paths; });
    renderer.setScissorTest(panels.length === 2);
    for (const [i, { model: run, x, y, w, h }] of panels.entries()) {
      renderer.setViewport(x, height - y - h, w, h);
      renderer.setScissor(x, height - y - h, w, h);
      const points = clouds[i];
      clouds[1 - i].visible = false;
      points.visible = true;
      if (points.geometry.attributes.position?.array !== run.x) {
        points.geometry.dispose();
        points.geometry = new T.BufferGeometry();
        points.geometry.setAttribute('position', new T.BufferAttribute(run.x, 3).setUsage(T.DynamicDrawUsage));
      }
      const u = points.material.uniforms, count = run.config.stars;
      u.size.value = dpr * Math.max(1.6, Math.min(6, 2.65 * (scale / 110) ** .45 * (32768 / count) ** .23));
      u.opacity.value = Math.min(1.15, .68 * (32768 / count) ** .38 * (scale / 110) ** .45);
      u.split.value = count / 2;
      points.geometry.attributes.position.needsUpdate = true;
      renderer.render(scene, camera);
    }
  };
}

// Use the same movable orthographic camera without requiring WebGL 2.
function planar(canvas, camera, field) {
  const ctx = canvas.getContext('2d'), transform = new T.Matrix4();
  function draw({ path, frame, x }, paths, w, h, scale) {
    ctx.drawImage(field, 0, 0, w, h);
    const e = transform.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).elements;
    const px = (a, b, c) => (1 + e[0] * a + e[4] * b + e[8] * c + e[12]) * w / 2;
    const py = (a, b, c) => (1 - e[1] * a - e[5] * b - e[9] * c - e[13]) * h / 2;
    ctx.globalCompositeOperation = 'lighter';
    for (const side of [0, 1]) {
      const k = side * 2, split = x.length / 2;
      const color = side ? '#ff752b' : '#359cff';
      if (paths) {
        ctx.setLineDash([5, 4]);
        ctx.strokeStyle = color + '69';
        ctx.beginPath();
        for (const { positions: p } of path) ctx.lineTo(px(p[k], 0, p[k + 1]), py(p[k], 0, p[k + 1]));
        ctx.stroke();
      }
      const pos = path[frame].positions;
      const glow = ctx.createRadialGradient(px(pos[k], 0, pos[k + 1]), py(pos[k], 0, pos[k + 1]), 0,
        px(pos[k], 0, pos[k + 1]), py(pos[k], 0, pos[k + 1]), scale * .52);
      glow.addColorStop(0, '#fff');
      glow.addColorStop(.1, color + 'aa');
      glow.addColorStop(1, color + '00');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = color + '70';
      for (let i = side * split; i < (side + 1) * split; i += 3) {
        ctx.fillRect(px(x[i], x[i + 1], x[i + 2]), py(x[i], x[i + 1], x[i + 2]), 1.1, 1.1);
      }
    }
  }
  return (panels, paths, width, height, dpr, scale) => {
    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }
    for (const { model, x, y, w, h } of panels) {
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, x * dpr, y * dpr);
      ctx.beginPath();
      ctx.rect(0, 0, w, h);
      ctx.clip();
      draw(model, paths, w, h, scale);
      ctx.restore();
    }
  };
}

// Keep exactly one projection and camera, including on phones where the
// panels stack vertically. The same split is reused in the exported PNG.
function viewports(width, height, model, peer, stacked) {
  if (!peer) return [{ x: 0, y: 0, w: width, h: height, model }];
  const w = stacked ? width : width / 2, h = stacked ? height / 2 : height;
  return [{ x: 0, y: 0, w, h, model }, { x: width - w, y: height - h, w, h, model: peer }];
}

export function sky(canvas, scaleBar, invalidate) {
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, .1, 100);
  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = false;
  controls.minZoom = .55;
  controls.maxZoom = 5;
  controls.addEventListener('change', invalidate);
  const context = canvas.getContext('webgl2', { antialias: true });
  const draw = context ? webgl(canvas, context, camera, backdrop()) : planar(canvas, camera, backdrop());
  function reset(top = false) {
    camera.position.copy(controls.target).add(top ? new T.Vector3(0, 18, .001) : new T.Vector3(12, 10, 5));
    camera.zoom = 1;
    controls.update();
    invalidate();
  }
  reset();
  return {
    reset,
    draw(model, paths, peer) {
      const width = canvas.clientWidth, height = canvas.clientHeight;
      if (!width || !height) return;
      const panels = viewports(width, height, model, peer, matchMedia('(max-width: 650px)').matches);
      const { w, h } = panels[0];
      const pos = model.path[model.frame].positions;
      const next = new T.Vector3((pos[0] + pos[2]) / 2, 0, (pos[1] + pos[3]) / 2);
      camera.position.add(next.clone().sub(controls.target));
      controls.target.copy(next);
      camera.lookAt(next);
      // Ease back as the tails spread. The same frame has the same framing
      // after a seek, and switching disk tilt keeps the scale comparable.
      const tall = 2.08 + .0042 * Math.max(0, model.frame - 435);
      const wide = 3.25 + .0095 * Math.max(0, model.frame - 595);
      const extent = Math.max(tall, wide * h / w);
      camera.top = extent;
      camera.bottom = -extent;
      camera.right = extent * w / h;
      camera.left = -camera.right;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      const scale = camera.zoom * h / (2 * extent);
      const length = [20, 10, 5, 2, 1].find(kpc => scale * kpc / 10 <= 96) ?? 1;
      scaleBar.textContent = length + ' kpc';
      scaleBar.nextElementSibling.style.width = (scale * length / 10) + 'px';
      draw(panels, paths, width, height, Math.min(devicePixelRatio, 2), scale);
      return panels;
    },
  };
}
