import * as THREE from 'three';

const SEA = 5.5;
const BLUE = 0x0953e4,
  RED = 0xfb4321,
  WHITE = 0xf5fbff,
  NAVY = 0x132749,
  GOLD = 0xffa308;

function part(parent, geometry, color, x, y, z) {
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({ color, roughness: 0.42, metalness: 0.12 }),
  );
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}
function box(parent, color, x, y, z, a, b, c) {
  return part(parent, new THREE.BoxGeometry(a, b, c), color, x, y, z);
}

function wheelhouse(hull) {
  box(hull, RED, 0, -0.86, 0, 25.05, 1.48, 7.94);
  box(hull, WHITE, 0, 1.39, 0, 25.055, 0.092, 7.945);
  box(hull, 0x425873, 0, 1.61, 0, 24.98, 0.04, 7.87);
  // A raked bow with a central rubbing strip.
  const shape = new THREE.Shape();
  shape.moveTo(-4, 0);
  shape.lineTo(-2.4, 3.45);
  shape.lineTo(-0.5, 4.85);
  shape.lineTo(0.5, 4.85);
  shape.lineTo(2.4, 3.45);
  shape.lineTo(4, 0);
  shape.closePath();
  for (const [y, depth, color] of [
    [-0.12, 1.5, RED],
    [1.6, 1.72, NAVY],
    [1.64, 0.06, 0x425873],
  ]) {
    const nose = part(hull, new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }), color, 12.48, y, 0);
    // Local x runs across the beam, local y forward, extrusion down.
    nose.quaternion.setFromRotationMatrix(
      new THREE.Matrix4().makeBasis(
        new THREE.Vector3(0, 0, -1),
        new THREE.Vector3(1, 0, 0),
        new THREE.Vector3(0, -1, 0),
      ),
    );
  }
  for (const z of [-2.3, 2.3]) {
    part(hull, new THREE.CylinderGeometry(0.43, 0.43, 0.35, 16), GOLD, 13.1, 1.83, z);
  }
  box(hull, WHITE, -10.4, 3.65, 0, 3.9, 4.1, 6.45);
  for (let i = 0; i < 3; i++) {
    const y = 2.53 + i * 1.19;
    box(hull, 0x25405a, -10.4, y, 0, 3.98, 0.48, 6.49);
    box(hull, WHITE, -10.4, y + 0.43, 0, 4.07, 0.14, 6.77);
  }
  box(hull, WHITE, -9.7, 6.16, 0, 2.65, 1.21, 7.66);
  box(hull, 0x123763, -9.67, 6.35, 0, 2.73, 0.58, 7.72);
  for (let z = -3.5; z <= 3.5; z += 1) box(hull, WHITE, -8.25, 6.35, z, 0.15, 0.64, 0.085);
  box(hull, BLUE, -9.7, 6.88, 0, 2.95, 0.21, 8.04);
  for (const z of [-2, 2]) {
    box(hull, RED, -11.77, 6.65, z, 1.02, 2.2, 1.18);
    box(hull, NAVY, -11.77, 7.7, z, 1.07, 0.42, 1.23);
  }
  part(hull, new THREE.CylinderGeometry(0.055, 0.14, 2.92, 10), WHITE, -9.7, 8.4, 0);
  box(hull, WHITE, -9.7, 8.91, 0, 0.17, 0.12, 2.7);
  box(hull, RED, -9.7, 9.61, 0.55, 0.08, 0.63, 1.1);
}

// Rows of vertical samples estimate submerged volume. Each column contributes
// an upward force at its own center, giving a net buoyancy and righting moment.
function makeBuoyancy(bridge, water) {
  const p = new THREE.Vector3(),
    v = new THREE.Vector3(),
    omega = new THREE.Vector3();
  const force = new THREE.Vector3(),
    torque = new THREE.Vector3();
  return function float(entry, t, nx, nz, drag) {
    const {
      actor,
      mesh,
      dims: [length, height, width],
    } = entry;
    const c = mesh.position;
    if (c.y > SEA + height + 2.8 && nx === 1) return;
    const a = actor.getLinearVelocity();
    v.set(a.get_x(), a.get_y(), a.get_z());
    const w = actor.getAngularVelocity();
    omega.set(w.get_x(), w.get_y(), w.get_z());
    const area = (length * width) / (nx * nz);
    const gravity = Math.max(0, -bridge.gravityY);
    const scale = actor.getMass() / (nx * nz);
    force.set(0, 0, 0);
    torque.set(0, 0, 0);
    for (let ix = 0; ix < nx; ix++)
      for (let iz = 0; iz < nz; iz++) {
        p.set(((ix + 0.5) / nx - 0.5) * length, 0, ((iz + 0.5) / nz - 0.5) * width).applyQuaternion(
          mesh.quaternion,
        );
        const level = water(c.x + p.x, c.z + p.z, t);
        const depth = THREE.MathUtils.clamp(level - c.y - p.y + height / 2, 0, height);
        if (!depth) continue;
        const dy = v.y + omega.z * p.x - omega.x * p.z;
        const buoyancy = 1025 * gravity * area * depth;
        const resistance = dy * scale * drag * Math.min(1, (depth * 2) / height);
        const fy = buoyancy - resistance;
        force.y += fy;
        torque.x -= fy * p.z;
        torque.z += fy * p.x;
      }
    if (!force.y) return;
    force.x = -v.x * actor.getMass() * 0.47;
    force.z = -v.z * actor.getMass() * 0.65;
    const mode = bridge.PhysX.PxForceModeEnum.eFORCE;
    actor.addForce(bridge.scratchVec(...force.toArray()), mode, true);
    actor.addTorque(bridge.scratchVec(...torque.toArray()), mode, true);
  };
}

// Sea height and shade are evaluated on the same analytical waves used above.
function ocean(parent, water) {
  const geo = new THREE.PlaneGeometry(96, 96, 84, 84).rotateX(-Math.PI / 2);
  const points = geo.attributes.position;
  const colors = new THREE.BufferAttribute(new Float32Array(points.count * 3), 3);
  geo.setAttribute('color', colors);
  const surface = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.26,
      metalness: 0.13,
      flatShading: true,
      side: THREE.DoubleSide,
    }),
  );
  surface.receiveShadow = true;
  parent.add(surface);
  const deep = new THREE.Color(0x0768af),
    crest = new THREE.Color(0x43c9ed),
    c = new THREE.Color();
  return (time) => {
    for (let i = 0; i < points.count; i++) {
      const h = water(points.getX(i), points.getZ(i), time);
      points.setY(i, h);
      c.copy(deep).lerp(crest, THREE.MathUtils.clamp(0.36 + (h - SEA) * 0.44, 0, 1));
      colors.setXYZ(i, c.r, c.g, c.b);
    }
    points.needsUpdate = colors.needsUpdate = true;
  };
}

export function buildShips(b, camera, controls) {
  let amplitude = 0.45,
    heading = 90,
    time = 0;
  const waves = (x, z, t) => {
    const theta = (heading * Math.PI) / 180;
    const along = x * Math.cos(theta) + z * Math.sin(theta);
    return (
      SEA +
      amplitude * (0.84 * Math.sin(0.28 * along - 1.66 * t) + 0.16 * Math.cos(0.55 * x - 0.28 * z - 2.46 * t))
    );
  };
  const float = makeBuoyancy(b, waves);
  const sea = ocean(b.simGroup, waves);
  const hull = b.createDynamicActor({
    dims: [25, 3.2, 7.9],
    mass: 228000,
    pos: [0, SEA - 0.09, 0],
    color: NAVY,
    angularDamping: 0.32,
    linearDamping: 0.06,
    label: 'Carrier',
  });
  wheelhouse(hull.mesh);
  hull.actor.setSolverIterationCounts(18, 5);
  // A raised rear wall keeps containers out of the bridge.
  const geom = new b.PhysX.PxBoxGeometry(1.95, 2.1, 3.2);
  const shape = b.physics.createShape(geom, b.defaultMaterial, true, b.sharedShapeFlags);
  shape.setLocalPose(b.scratchPose(-10.4, 3.7, 0));
  shape.setSimulationFilterData(b.sharedFilterData);
  hull.actor.attachShape(shape);
  shape.release();
  b.PhysX.destroy(geom);

  const cargo = [];
  const palette = [0xef4c28, 0x1267f2, 0xf5b80d, 0xe5effa, 0x05a69a, 0x124287];
  const size = [2.78, 1.22, 1.68];
  // 7 bays × 4 rows × 3 tiers of unlashed, individually simulated cargo boxes.
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 7; i++)
      for (let k = 0; k < 4; k++) {
        const color = palette[(i * 13 + k * 2 + j * 5 + ((k * i) % 3)) % palette.length];
        const entry = b.createDynamicActor({
          dims: size,
          mass: 1360,
          color,
          angularDamping: 0.24,
          linearDamping: 0.04,
          pos: [1.95 + (i - 3) * 2.88, hull.mesh.position.y + 1.63 + (j + 0.5) * 1.225, (k - 1.5) * 1.75],
          label: 'Container_' + (cargo.length + 1),
        });
        cargo.push(entry);
      }
  const ribs = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.065, 1.08, 0.037),
    new THREE.MeshStandardMaterial({ roughness: 0.48 }),
    cargo.length * 18,
  );
  ribs.frustumCulled = false;
  for (let i = 0; i < cargo.length; i++) {
    const color = cargo[i].baseColor.clone().multiplyScalar(0.59);
    for (let k = 0; k < 18; k++) ribs.setColorAt(i * 18 + k, color);
  }
  b.simGroup.add(ribs);
  const mat = new THREE.Matrix4();
  function sync(when) {
    sea(when);
    for (const [i, { mesh }] of cargo.entries()) {
      mesh.updateMatrix();
      for (let k = 0; k < 18; k++) {
        mat.makeTranslation(((k % 9) - 4) * 0.292, 0, k < 9 ? 0.84 : -0.84);
        ribs.setMatrixAt(i * 18 + k, mat.premultiply(mesh.matrix));
      }
    }
    ribs.instanceMatrix.needsUpdate = true;
  }
  camera.position.set(22, 21, 33);
  controls.target.set(1, 7.33, 0);
  controls.update();
  sync(0);
  return {
    id: 'ships',
    controls: [
      {
        label: ['波幅', 'Wave amplitude'],
        min: 0,
        max: 2.8,
        step: 0.05,
        value: amplitude,
        unit: ' m',
        invalidatesHistory: true,
        onInput(v) {
          amplitude = v;
          sync(time);
        },
      },
      {
        label: ['来浪方向', 'Wave heading'],
        min: 0,
        max: 180,
        step: 5,
        value: heading,
        unit: '°',
        invalidatesHistory: true,
        onInput(v) {
          heading = v;
          sync(time);
        },
      },
      {
        label: ['施加横摇冲量', 'Apply roll impulse'],
        onClick() {
          hull.actor.addTorque(b.scratchVec(1370000, 0, 0), b.PhysX.PxForceModeEnum.eIMPULSE, true);
        },
      },
    ],
    onBeforeStep(dt, t) {
      time = t + dt;
      float(hull, t, 12, 6, 2.7);
      for (const item of cargo) float(item, t, 1, 1, 3.5);
    },
    onAfterSync() {
      sync(time);
    },
    onReplay: sync,
    readout(lang) {
      const { position, quaternion } = hull.mesh;
      const up = new THREE.Vector3(0, 1, 0).applyQuaternion(quaternion);
      const roll = (Math.atan2(up.z, up.y) * 180) / Math.PI;
      const inverse = quaternion.clone().invert();
      const loose = cargo.filter(({ mesh }) => {
        const p = mesh.position.clone().sub(position).applyQuaternion(inverse);
        return p.y < 1.6 || Math.abs(p.x) > 12.5 || Math.abs(p.z) > 3.95;
      }).length;
      return (
        (lang === 'zh' ? '横摇 ' : 'Roll ') +
        roll.toFixed(1) +
        '° · ' +
        (lang === 'zh' ? '离开甲板 ' : 'Off deck ') +
        loose +
        ' / ' +
        cargo.length
      );
    },
  };
}
