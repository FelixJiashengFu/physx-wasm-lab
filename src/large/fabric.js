import * as THREE from 'three';

const NX = 30,
  NY = 18;
const PITCH = 0.52;
const WIDTH = (NX - 1) * PITCH,
  HEIGHT = (NY - 1) * PITCH;
const TOP = 11.05,
  MID = NX / 2 - 1;
const NAVY = 0x233b5b,
  STEEL = 0x6786ab,
  SILVER = 0xdde5f2,
  AMBER = 0xff720a;
const index = (x, y) => y * NX + x;

// A UV print and double-stitched panel grid. The cloth is a deforming surface,
// not 540 rendered balls; all its vertices come from the solver.
function sailPrint() {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  const w = (canvas.width = (NX - 1) * 60),
    h = (canvas.height = (NY - 1) * 60);
  const ctx = canvas.getContext('2d');
  const paint = ctx.createLinearGradient(0, h, w, 0);
  paint.addColorStop(0, '#0c2388');
  paint.addColorStop(0.47, '#1754fa');
  paint.addColorStop(1, '#00c5ff');
  ctx.fillStyle = paint;
  ctx.fillRect(0, 0, w, h);
  // Two continuous ribbons, interrupted by the central mechanical seam.
  for (const [offset, color] of [
    [-60, '#ffffff'],
    [-15, '#0c4add'],
    [0, '#ff7107'],
    [165, '#ffab11'],
    [209, '#0b358c'],
  ]) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, 430 + offset);
    ctx.bezierCurveTo(580, 1390 + offset, 1190, 100 + offset, w, 250 + offset);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.fill();
  }
  ctx.save();
  ctx.translate(525, 350);
  ctx.fillStyle = '#fff';
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(26, 29);
    ctx.bezierCurveTo(80, 12, 172, -5, 202, 54);
    ctx.quadraticCurveTo(226, -30, 180, -104);
    ctx.bezierCurveTo(100, -101, 61, -73, 26, 29);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(0, 0, 25, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,.29)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  for (let x = 60; x < w; x += 60) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
  }
  for (let y = 60; y < h; y += 60) {
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.78)';
  ctx.lineWidth = 4;
  ctx.setLineDash([12, 8]);
  ctx.strokeRect(15, 15, w - 30, h - 30);
  for (const x of [w / 2 - 38, w / 2 + 38]) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function testFrame(bridge) {
  const block = (size, position, color) =>
    bridge.createStaticBox(size, position, undefined, color, { metalness: 0.36, roughness: 0.32 });
  const x = WIDTH / 2 + 0.56;
  for (const side of [-1, 1]) {
    const px = x * side;
    block([1.75, 0.35, 5.8], [px, 0.175, 0], NAVY);
    block([0.95, 0.74, 1.45], [px, 0.7, 0], STEEL);
    block([0.45, 11, 0.48], [px, 5.9, 0], NAVY);
    block([0.16, 10.2, 0.05], [px, 6.25, 0.25], STEEL);
    for (const end of [-1, 1]) block([1.25, 0.1, 0.32], [px, 0.39, end * 2.56], AMBER);
    for (const y of [TOP - HEIGHT, TOP - HEIGHT / 2, TOP + 0.42]) {
      block([0.72, 0.62, 0.77], [px, y, 0], STEEL);
      block([0.47, 0.24, 0.06], [px, y, 0.4], AMBER);
    }
  }
  const rail = block([2 * x, 0.32, 0.48], [0, TOP + 0.42, 0], NAVY);
  block([2 * x, 0.08, 0.23], [0, TOP + 0.62, 0], SILVER);
  block([2 * x, 0.26, 0.58], [0, 0.18, 0], STEEL);
  for (let i = 0; i < NX; i += 1) {
    if (i % 3 === 0 || i === NX - 1) {
      block([0.22, 0.32, 0.14], [i * PITCH - WIDTH / 2, TOP + 0.32, 0.28], AMBER);
    }
  }
  return rail;
}

function surface(bridge, nodes) {
  const map = sailPrint();
  const geo = new THREE.PlaneGeometry(WIDTH, HEIGHT, NX - 1, NY - 1);
  const mat = new THREE.MeshStandardMaterial({
    map,
    color: map ? 0xffffff : 0x2362f7,
    side: THREE.DoubleSide,
    roughness: 0.73,
  });
  if (map) mat.addEventListener('dispose', () => map.dispose());
  const cloth = new THREE.Mesh(geo, mat);
  cloth.frustumCulled = false;
  cloth.castShadow = true;
  cloth.receiveShadow = true;
  bridge.simGroup.add(cloth);
  // Keep seam cells last and in ascending order so an opening slit changes
  // only the index draw range. Normals also need to exclude the severed cells.
  const sewn = [],
    lip = [];
  for (let y = 0; y < NY - 1; y++) {
    for (let x = 0; x < NX - 1; x++) {
      const a = index(x, y),
        b = a + NX;
      const list = x === MID ? lip : sewn;
      if ((x + y) % 2) list.push(a, b, a + 1, b, b + 1, a + 1);
      else list.push(a, b, b + 1, a, b + 1, a + 1);
    }
  }
  const indices = new Uint16Array([...sewn, ...lip]);
  geo.index.setUsage(THREE.DynamicDrawUsage);
  const ties = [];
  for (let x = 0; x < NX; x++) ties.push({ i: index(x, 0), end: [x * PITCH - WIDTH / 2, TOP + 0.32, 0] });
  for (let y = 1; y < NY; y++)
    for (const side of [-1, 1]) {
      ties.push({
        i: index(side === -1 ? 0 : NX - 1, y),
        end: [side * (WIDTH / 2 + 0.52), TOP - y * PITCH, 0],
      });
    }
  const strands = new THREE.BufferGeometry();
  const ends = new THREE.BufferAttribute(new Float32Array(ties.length * 6), 3);
  strands.setAttribute('position', ends.setUsage(THREE.DynamicDrawUsage));
  const threads = new THREE.LineSegments(strands, new THREE.LineBasicMaterial({ color: NAVY }));
  threads.frustumCulled = false;
  bridge.simGroup.add(threads);
  ties.forEach(({ end }, i) => ends.array.set(end, 6 * i));
  const pos = geo.attributes.position.setUsage(THREE.DynamicDrawUsage);
  let previous = -1;
  function sync(open) {
    if (open !== previous) {
      const count = indices.length - open * 6;
      geo.index.array.set(indices.subarray(0, count));
      geo.index.array.fill(0, count);
      geo.index.needsUpdate = true;
      geo.setDrawRange(0, count);
      previous = open;
    }
    for (let i = 0; i < nodes.length; i++) nodes[i].mesh.position.toArray(pos.array, 3 * i);
    ties.forEach(({ i }, j) => nodes[i].mesh.position.toArray(ends.array, 6 * j + 3));
    ends.needsUpdate = true;
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  }
  sync(0);
  return { sync, normals: geo.attributes.normal };
}

export function buildFabric(bridge, camera, controls) {
  const P = bridge.PhysX;
  const rail = testFrame(bridge);
  const nodes = [];
  const seam = Array.from({ length: NY - 1 }, () => []);
  const local = new P.PxTransform(P.PxIDENTITYEnum.PxIdentity);
  const origin = new P.PxTransform(P.PxIDENTITYEnum.PxIdentity);
  function link(a, b, span, frame = origin) {
    const joint = P.DistanceJointCreate(bridge.physics, a, frame, b, origin);
    joint.setTolerance(0.002);
    joint.setDistanceJointFlag(P.PxDistanceJointFlagEnum.eSPRING_ENABLED, true);
    joint.setStiffness(span > 0.05 ? 820 : 5700);
    joint.setDamping(span > 0.05 ? 32 : 105);
    joint.setMaxDistance(span * 1.047);
    joint.setDistanceJointFlag(P.PxDistanceJointFlagEnum.eMAX_DISTANCE_ENABLED, true);
    if (span > 0.05) {
      joint.setMinDistance(span * 0.93);
      joint.setDistanceJointFlag(P.PxDistanceJointFlagEnum.eMIN_DISTANCE_ENABLED, true);
    }
    bridge.sceneJoints.push(joint);
    return joint;
  }

  for (let y = 0; y < NY; y++)
    for (let x = 0; x < NX; x++) {
      const px = x * PITCH - WIDTH / 2;
      const py = TOP - y * PITCH;
      const node = bridge.createDynamicActor({
        type: 'sphere',
        dims: [0.225],
        pos: [px, py, 0],
        mass: 0.32,
        color: 0x1e66f8,
        label: 'Sail_' + x + '_' + y,
        linearDamping: 1.25,
        angularDamping: 1,
        visual: false,
      });
      node.actor.setMaxLinearVelocity(12);
      nodes.push(node);
      if (!y || x === 0 || x === NX - 1) {
        local.set_p(bridge.scratchVec(px, py - TOP - 0.42, 0));
        link(rail, node.actor, 0.013, local);
      }
    }
  P.destroy(local);

  function stitch(i, j, length, row) {
    const a = nodes[i],
      b = nodes[j];
    const joint = link(a.actor, b.actor, length);
    if (row !== undefined) seam[row].push({ a, b, length, joint });
  }
  for (let y = 0; y < NY; y++)
    for (let x = 0; x < NX; x++) {
      const a = index(x, y);
      if (x < NX - 1) stitch(a, a + 1, PITCH, x === MID && y > 0 ? y - 1 : undefined);
      if (y === NY - 1) continue;
      stitch(a, a + NX, PITCH);
      if (x < NX - 1) {
        const flipped = (x + y) % 2;
        stitch(a + flipped, a + NX + 1 - flipped, PITCH * Math.SQRT2, x === MID ? y : undefined);
      }
    }
  const cloth = surface(bridge, nodes);
  let speed = 9,
    angle = 0,
    opening = false,
    open = 0,
    frame = 0;
  // Retain the same 12 s + endpoint as the fixed-step pose history.
  const seamLog = new Uint8Array(721);
  let solverIters = 0;
  function stabilize() {
    // This dense cloth needs a floor on TGS passes, including after interactive
    // changes to iteration count. Extra passes above the floor still apply.
    if (solverIters === bridge.solverPosIters) return;
    solverIters = bridge.solverPosIters;
    for (const { actor } of nodes)
      actor.setSolverIterationCounts(Math.max(10, solverIters), Math.max(3, bridge.solverVelIters));
  }
  stabilize();
  const relacing = new Set();
  // Release or gather the seam from the free hem, one segment at a time.
  function zip(dt) {
    if (frame % 3 === 0 && opening && open < seam.length) {
      for (const pair of seam[seam.length - 1 - open]) {
        relacing.delete(pair);
        bridge.sceneJoints.splice(bridge.sceneJoints.indexOf(pair.joint), 1);
        pair.joint.release();
        pair.joint = null;
      }
      open++;
    } else if (frame % 3 === 0 && !opening && open > 0) {
      for (const pair of seam[seam.length - open]) {
        const { a, b, length } = pair;
        const d = a.mesh.position.distanceTo(b.mesh.position);
        pair.joint = link(a.actor, b.actor, length);
        pair.remaining = Math.max(length * 1.047, d);
        relacing.add(pair);
      }
      open--;
    }
    for (const pair of relacing) {
      const limit = pair.length * 1.047;
      pair.remaining = Math.max(limit, pair.remaining - 6 * dt);
      pair.joint.setMaxDistance(pair.remaining);
      if (pair.remaining <= limit) relacing.delete(pair);
    }
  }

  camera.position.set(10.8, 11.2, 24.6);
  controls.target.set(0, 6, 1.15);
  controls.update();
  return {
    id: 'fabric',
    controls: [
      {
        label: ['风速', 'Wind speed'],
        min: 0,
        max: 14,
        step: 0.5,
        unit: ' m/s',
        value: speed,
        onInput(v) {
          speed = v;
        },
      },
      {
        label: ['侧风角', 'Yaw angle'],
        min: -70,
        max: 70,
        step: 5,
        unit: '°',
        value: angle,
        onInput(v) {
          angle = v;
        },
      },
      {
        label: ['撕开 / 收拢中缝', 'Split / mend seam'],
        onClick() {
          opening = !opening;
        },
      },
    ],
    onBeforeStep(dt, time) {
      stabilize();
      frame++;
      zip(dt);
      if (speed === 0) return;
      const yaw = THREE.MathUtils.degToRad(angle);
      const sin = Math.sin(yaw),
        cos = Math.cos(yaw);
      const normal = cloth.normals.array;
      // Aerodynamic approximation on the current, deformed node normals.
      // q = 1/2 rho Cd A v_n |v_n| with a small tangential shear component.
      const q = 0.5 * 1.225 * 1.15 * PITCH * PITCH;
      for (let i = NX; i < nodes.length; i++) {
        const actor = nodes[i].actor;
        const x = i % NX,
          y = Math.floor(i / NX);
        const gust =
          speed * (1 + 0.2 * Math.sin(time * 3.7 - x * 0.34 + y * 0.33) + 0.12 * Math.cos(time * 5.7 - y * 0.44));
        const v = actor.getLinearVelocity();
        const vx = gust * sin - v.get_x(),
          vy = -v.get_y(),
          vz = gust * cos - v.get_z();
        const nx = normal[3 * i],
          ny = normal[3 * i + 1],
          nz = normal[3 * i + 2];
        const vn = vx * nx + vy * ny + vz * nz;
        // Bound the load from sudden impacts and strong gusts.
        const pressure = q * THREE.MathUtils.clamp(vn * Math.abs(vn), -130, 130);
        const shear = 0.08 * q * gust;
        actor.addForce(
          bridge.scratchVec(nx * pressure + vx * shear, ny * pressure + vy * shear, nz * pressure + vz * shear),
          P.PxForceModeEnum.eFORCE,
          true,
        );
      }
    },
    onAfterSync() {
      // Gathering the fasteners takes longer than inserting a constraint.
      // Do not draw triangles across the gap until the two lips actually meet.
      let slit = open;
      for (let row = 0; row < seam.length - open && relacing.size; row++) {
        const { a, b } = seam[row][0];
        if (a.mesh.position.distanceTo(b.mesh.position) > PITCH * 2.3) {
          slit = seam.length - row;
          break;
        }
      }
      seamLog[frame % seamLog.length] = slit;
      cloth.sync(slit);
    },
    onReplay(time = frame / 60) {
      cloth.sync(seamLog[Math.round(time * 60) % seamLog.length]);
    },
    readout(lang) {
      let bow = 0;
      for (const { mesh } of nodes) bow = Math.max(bow, Math.abs(mesh.position.z));
      return (
        (lang === 'zh' ? '峰值挠度 ' : 'Peak deflection ') +
        bow.toFixed(2) +
        ' m · ' +
        (lang === 'zh' ? '开缝 ' : 'Slit ') +
        (seamLog[frame % seamLog.length] * PITCH).toFixed(2) +
        ' m'
      );
    },
    dispose() {
      P.destroy(origin);
    },
  };
}
