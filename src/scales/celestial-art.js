import * as THREE from 'three';

const TAU = Math.PI * 2;

export function frame(camera, controls, radius) {
  const distance = radius * 2.85;
  camera.position.set(0.07 * distance, 0.79 * distance, 0.61 * distance);
  controls.target.set(0, 0, 0);
  controls.update();
}

// Geometry and vertex colour only: no remote textures, including offline playback.
function surface(kind, p) {
  const { x, y, z } = p;
  const longitude = Math.atan2(z, x);
  const grain = Math.sin(22 * x + 20 * y) * Math.sin(25 * z + 37 * y + 3 * Math.sin(39 * x));
  const waves = Math.sin(8 * z + 5 * x) * Math.cos(9 * y - 2 * z + 7 * x);
  const cloud = Math.sin(18 * z + 23 * y + 1.7 * Math.cos(9 * x)) + Math.cos(21 * x + 16 * y);
  if (kind === 'earth') {
    const height = Math.sin(5.5 * x + 3 * z) * Math.sin(5 * y + 4 * z) + 0.49 * waves + 0.12 * grain;
    const land = height > 0.26;
    const base = new THREE.Color(
      Math.abs(y) > 0.94 + 0.035 * waves
        ? 0xe0faff
        : land
          ? height > 0.85
            ? 0xc1bb78
            : 0x3b9c84
          : height > 0.16
            ? 0x1177b9
            : 0x143991,
    );
    return base.lerp(
      new THREE.Color(0xfcfffa),
      0.84 * THREE.MathUtils.smoothstep(cloud + grain * 0.55, 0.85, 2.2),
    );
  }
  if (kind === 'jupiter') {
    const b = y + 0.015 * Math.sin(x * 17 + 4 * z) + 0.023 * waves + 0.005 * grain;
    const bands = Math.sin(22 * b) + 0.37 * Math.sin(91 * b) + 0.08 * grain;
    const tint = new THREE.Color(bands > 0 ? 0xffe4ba : 0xc77247);
    if (((longitude - 1.57) / 0.38) ** 2 + ((y + 0.24) / 0.14) ** 2 < 1 + 0.11 * grain) tint.set(0xac3016);
    return tint.multiplyScalar(0.85 + 0.2 * bands + 0.14 * grain);
  }
  return new THREE.Color(kind === 'sun' ? 0xff7913 : 0x2c9eff).lerp(
    new THREE.Color(0xfffadd),
    0.45 + 0.24 * grain + 0.25 * waves,
  );
}

// Add a camera-facing corona with a smooth radial falloff. The solid core
// writes depth, so spacecraft and orbit lines pass behind the limb correctly.
function halo(parent, radius, color, extent) {
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(2 * radius * extent, 2 * radius * extent),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { tint: { value: new THREE.Color(color) }, spread: { value: extent } },
      vertexShader: `
        varying vec2 st;
        void main() {
          st = uv * 2. - 1.;
          vec4 anchor = modelViewMatrix * vec4(0.,0.,0.,1.);
          gl_Position = projectionMatrix * (anchor + vec4(position.xy,0.,0.));
        }`,
      fragmentShader: `
        varying vec2 st;
        uniform vec3 tint;
        uniform float spread;
        void main() {
          float r = clamp((1.-length(st))/(1.-1./spread),0.,1.);
          gl_FragColor = vec4(tint, .76 * pow(r, 3.6));
          #include <colorspace_fragment>
        }`,
    }),
  );
  parent.add(glow);
}

export function globe(parent, kind, radius) {
  const sphere = new THREE.SphereGeometry(radius, 128, 80);
  const position = sphere.getAttribute('position');
  const rgb = new THREE.BufferAttribute(new Float32Array(position.count * 3), 3);
  const p = new THREE.Vector3();
  for (let i = 0; i < position.count; ++i) {
    const c = surface(kind, p.fromBufferAttribute(position, i).normalize());
    rgb.setXYZ(i, c.r, c.g, c.b);
  }
  sphere.setAttribute('color', rgb);
  const star = kind === 'sun' || kind === 'companion';
  const mat = star
    ? new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })
    : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 });
  const body = new THREE.Mesh(sphere, mat);
  parent.add(body);
  body.rotation.set(-0.58, -0.24, -0.25);
  const warm = kind === 'sun' || kind === 'jupiter';
  halo(parent, radius, warm ? 0xff9a34 : 0x4eafff, star ? 2.6 : 1.22);
  return body;
}

// Instrument model enlarged for visibility. PhysX uses a small query sphere.
export function spacecraft(parent) {
  const craft = new THREE.Group();
  parent.add(craft);
  function part(geo, color, x, y, z) {
    const piece = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({ color, metalness: 0.28, roughness: 0.37 }),
    );
    piece.position.set(x, y, z);
    craft.add(piece);
    return piece;
  }
  const silver = 0xdaeeff;
  part(new THREE.CylinderGeometry(0.28, 0.28, 0.52, 8), 0xffb121, 0, 0, 0);
  part(new THREE.BoxGeometry(2.2, 0.06, 0.09), silver, 0, 0, 0);
  for (const side of [-1, 1]) {
    part(new THREE.BoxGeometry(0.89, 0.045, 0.62), silver, side * 0.89, 0, 0);
    for (let i = 0; i < 4; ++i)
      for (let j of [-1, 1]) {
        part(new THREE.BoxGeometry(0.19, 0.07, 0.265), 0x1b63e0, side * (0.575 + i * 0.21), 0, j * 0.15);
      }
  }
  part(new THREE.SphereGeometry(0.32, 24, 10, 0, TAU, 2.06, 1.08), silver, 0, 0.51, 0).material.side =
    THREE.DoubleSide;
  part(new THREE.CylinderGeometry(0.02, 0.02, 0.27), 0xa0aec8, 0, 0.35, 0);
  part(new THREE.SphereGeometry(0.055), 0xff7621, 0, 0.51, 0);
  halo(craft, 0.23, 0xffbf45, 4);
  return craft;
}

export function path(parent, sample, color, dashed = false) {
  const points = Array.from({ length: 241 }, (_, i) => {
    const [x, z] = sample(i / 240);
    return new THREE.Vector3(x, 0, z);
  });
  const opts = { color, opacity: dashed ? 0.68 : 0.91, transparent: true };
  const line = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(points),
    dashed
      ? new THREE.LineDashedMaterial({ ...opts, dashSize: 0.2, gapSize: 0.18 })
      : new THREE.LineBasicMaterial(opts),
  );
  if (dashed) line.computeLineDistances();
  parent.add(line);
  return line;
}

export function circle(parent, radius, color, dashed = false) {
  return path(parent, (t) => [radius * Math.cos(t * TAU), radius * Math.sin(t * TAU)], color, dashed);
}

export function beacon(parent, x, z, color) {
  const dot = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), new THREE.MeshBasicMaterial({ color }));
  dot.position.set(x, 0, z);
  halo(dot, 0.09, color, 6);
  parent.add(dot);
  return dot;
}

// Store enough samples for the 12 s pose history plus the trail immediately
// preceding its first frame. A new injection never draws a line across space.
export function trail(parent, mesh, color, size = 120) {
  const cache = Array.from({ length: 721 + size }, () => new THREE.Vector3());
  const series = new Int32Array(cache.length);
  const position = new THREE.BufferAttribute(new Float32Array(size * 3), 3);
  const tint = new THREE.Color(color);
  const rgb = new Float32Array(size * 3);
  for (let i = 0; i < size; ++i)
    tint
      .clone()
      .multiplyScalar((i / size) ** 2)
      .toArray(rgb, i * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', position);
  geo.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
  const line = new THREE.Line(
    geo,
    new THREE.LineBasicMaterial({
      vertexColors: true,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    }),
  );
  line.frustumCulled = false;
  parent.add(line);
  return (time, cycle) => {
    const end = Math.round(time * 60);
    const index = end % cache.length;
    if (cycle !== undefined) {
      cache[index].copy(mesh.position);
      series[index] = cycle;
    }
    let n = 0;
    for (; n < size && n <= end; ++n) {
      const k = (end - n) % cache.length;
      if (series[k] !== series[index]) break;
      cache[k].toArray(position.array, 3 * (size - 1 - n));
    }
    geo.setDrawRange(size - n, n);
    position.needsUpdate = true;
  };
}
