import * as THREE from 'three';

// Dimensions in metres. The main cable is prescribed as a parabola between
// rigid towers. Individual hangers are tension-only PhysX springs, and each
// deck seam is a real hinge. The main cable itself is not an elastic FEM model.
const N = 30,
  DX = 1.2,
  HALF = (N * DX) / 2;
const Y = 5.8,
  THICK = 0.48,
  WIDTH = 6.3,
  WIRE = 2.96;
const ROAD = 0x394a66,
  INK = 0x16304b,
  STEEL = 0x7d99b8,
  WHITE = 0xf4f8ff;
const RED = 0xf44419,
  DARK_RED = 0xa72a16,
  YELLOW = 0xffbe23;
const SIGNS = [-1, 1];
const crown = (x) => 9.6 + 7.7 * (x / HALF) ** 2;
const UP = new THREE.Vector3(0, 1, 0);
const vec = (x, y, z) => new THREE.Vector3(x, y, z);

// Batch hundreds of guardrail posts, wheel hubs, lane stripes and truss
// members into a few draws. Per-body details inherit the current replay pose.
function fixtures(group) {
  const boxes = [],
    rounds = [];
  const local = new THREE.Matrix4(),
    world = new THREE.Matrix4();
  const scale = new THREE.Vector3(),
    pos = new THREE.Vector3(),
    rot = new THREE.Quaternion();
  const batches = [];
  function box(color, dims, at, parent = null) {
    boxes.push({ color, parent, matrix: new THREE.Matrix4().makeScale(...dims).setPosition(...at) });
  }
  function beam(color, a, b, radius, parent = null) {
    scale.set(radius, a.distanceTo(b), radius);
    pos.lerpVectors(a, b, 0.5);
    rot.setFromUnitVectors(UP, b.clone().sub(a).normalize());
    rounds.push({ color, parent, matrix: new THREE.Matrix4().compose(pos, rot, scale) });
  }
  function commit() {
    for (const [parts, geometry] of [
      [boxes, new THREE.BoxGeometry()],
      [rounds, new THREE.CylinderGeometry(1, 1, 1, 12)],
    ]) {
      if (!parts.length) {
        geometry.dispose();
        continue;
      }
      const mesh = new THREE.InstancedMesh(
        geometry,
        new THREE.MeshStandardMaterial({ roughness: 0.42, metalness: 0.16 }),
        parts.length,
      );
      mesh.frustumCulled = false;
      mesh.castShadow = mesh.receiveShadow = true;
      parts.forEach(({ color, matrix }, i) => {
        mesh.setMatrixAt(i, matrix);
        mesh.setColorAt(i, new THREE.Color(color));
      });
      group.add(mesh);
      if (parts.some((p) => p.parent)) batches.push({ mesh, parts: [...parts] });
      parts.length = 0;
    }
    sync();
  }
  function sync() {
    for (const { mesh, parts } of batches) {
      let parent = null;
      parts.forEach((p, i) => {
        if (!p.parent) return;
        if (parent !== p.parent) {
          parent = p.parent;
          world.compose(parent.position, parent.quaternion, parent.scale);
        }
        if (parent.visible) local.multiplyMatrices(world, p.matrix);
        else local.makeScale(0, 0, 0);
        mesh.setMatrixAt(i, local);
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
  return { box, beam, commit, sync };
}

function buildStructure(b, trim) {
  const { box, beam } = trim;
  const deckTop = Y + THICK / 2;
  const approach = [];
  // Water marks the impact basin. The collision surface is the lab floor.
  box(0x33abd1, [39, 0.14, 18], [0, 0.08, 0]);
  for (let i = 0; i < 50; i++) {
    box(
      i % 3 ? 0x84d9eb : 0x47bad9,
      [0.5 + (i % 5) * 0.25, 0.012, 0.08],
      [((i * 7.43) % 34) - 17, 0.154, ((i * 3.7) % 17) - 8.5],
    );
  }
  for (const s of SIGNS) {
    const x = s * HALF;
    b.createStaticBox([9, Y - THICK / 2, 12], [s * 22.5, (Y - THICK / 2) / 2, 0], undefined, 0x9cb2ca);
    box(0x688994, [9.05, 0.48, 12.05], [s * 22.5, 0.55, 0]);
    box(0x80be90, [9.1, 0.16, 12.08], [s * 22.5, Y - 0.24, 0]);
    const end = b.createStaticBox([9, THICK, WIDTH], [s * 22.5, Y, 0], undefined, ROAD);
    approach.push(end);
    for (let i = 0; i < 5; i++) box(WHITE, [0.88, 0.02, 0.1], [s * (18.9 + i * 1.8), deckTop + 0.01, 0]);

    for (const side of SIGNS) {
      const z = side * 3.62;
      box(YELLOW, [9, 0.02, 0.09], [s * 22.5, deckTop + 0.01, side * 2.73]);
      b.createStaticBox([2.3, 1.65, 2.3], [x, 0.825, z], undefined, STEEL);
      b.createStaticBox([1.05, 16.35, 1.06], [x, 9.825, z], undefined, RED, { metalness: 0.18 });
      box(DARK_RED, [0.42, 15.9, 0.08], [x, 9.87, z + side * 0.53]);
      for (const h of [1.9, 5.27, 12.25, 16.45]) box(DARK_RED, [1.18, 0.24, 1.19], [x, h, z]);
      box(RED, [1.15, 0.54, 1.65], [x, 17.22, z - side * 0.34]);
      box(WHITE, [1.15, 0.21, 1.12], [x, 17.9, z]);
      box(RED, [0.78, 0.45, 0.77], [x, 18.23, z]);
      box(YELLOW, [0.4, 0.18, 0.4], [x, 18.56, z]);
      // Cable anchor block and parabolic stays.
      box(0x5f7797, [1.38, 1.05, 1.25], [s * 26, deckTop + 0.15, side * 4.12]);
      beam(RED, vec(s * 26, deckTop + 0.63, side * 4.12), vec(x, crown(HALF), side * WIRE), 0.14);
      for (let j = 0; j < 15; j++) {
        const u = s * j * DX,
          v = s * (j + 1) * DX;
        beam(RED, vec(u, crown(u), side * WIRE), vec(v, crown(v), side * WIRE), 0.13);
      }
      // Roadside foliage, with slim trunks and two tiers of evergreen branches.
      for (let j = 0; j < 3; j++) {
        const tx = s * (20.4 + 1.67 * j),
          tz = side * (4.72 + 0.32 * (j % 2));
        const h = deckTop + 0.24 + j * 0.16;
        box(0x765445, [0.22, 1.22, 0.22], [tx, h, tz]);
        box(0x268669, [1.08, 1.18, 1.08], [tx, h + 0.78, tz]);
        box(0x5cad75, [0.78, 0.88, 0.78], [tx, h + 1.54, tz]);
      }
    }
    for (const h of [3.97, 12.25, 16.45]) {
      b.createStaticBox([1, 0.82, 7.3], [x, h, 0], undefined, RED);
      box(DARK_RED, [1.055, 0.12, 7.1], [x, h - 0.24, 0]);
    }
    for (const side of SIGNS) {
      beam(DARK_RED, vec(x, 12.5, side * 3.35), vec(x, 16.35, -side * 3.35), 0.21);
      beam(RED, vec(x, 8.9, side * 3.31), vec(x, 12.22, side * 1.46), 0.2);
    }
  }
  return approach;
}

function trimPanel({ box }, mesh, i) {
  if (i % 2) box(WHITE, [0.86, 0.02, 0.1], [0, THICK / 2 + 0.01, 0], mesh);
  for (const s of SIGNS) {
    box(YELLOW, [DX, 0.02, 0.09], [0, THICK / 2 + 0.01, s * 2.73], mesh);
    box(STEEL, [DX, 0.13, 0.18], [0, -0.18, s * 3.1], mesh);
    box(WHITE, [0.09, 0.73, 0.09], [0, 0.58, s * 2.91], mesh);
    box(WHITE, [DX, 0.085, 0.1], [0, 0.92, s * 2.91], mesh);
    box(INK, [DX - 0.02, 0.12, 0.19], [0, -0.34, s * 2.9], mesh);
  }
}

function trimTruck({ box, beam }, mesh, color) {
  // The six tyres are low-friction spherical contacts on a guided rigid chassis.
  const solid = (c, d, p) => box(c, d, p, mesh);
  solid(INK, [4.06, 0.26, 1.76], [0, -0.39, 0]);
  solid(color, [2.71, 1.58, 1.84], [-0.63, 0.56, 0]);
  solid(WHITE, [2.74, 0.11, 1.87], [-0.63, 1.39, 0]);
  solid(WHITE, [1.22, 1.07, 1.8], [1.43, 0.28, 0]);
  solid(0x0c3958, [1.07, 0.49, 1.72], [1.46, 0.8, 0]);
  solid(WHITE, [1.17, 0.17, 1.85], [1.43, 1.13, 0]);
  solid(YELLOW, [0.1, 0.13, 1.54], [2.04, 0.03, 0]);
  solid(INK, [0.11, 0.28, 0.91], [2.05, 0.12, 0]);
  for (const s of SIGNS) {
    for (let i = 0; i < 7; i++) solid(color, [0.081, 1.27, 0.062], [-1.69 + 0.36 * i, 0.55, s * 0.93]);
    solid(WHITE, [2.7, 0.12, 0.064], [-0.63, 0.02, s * 0.93]);
    for (const x of [-1.46, -0.61, 1.38]) {
      beam(0x102237, vec(x, -0.62, s * 0.56), vec(x, -0.62, s * 0.96), 0.38, mesh);
      beam(0xacc0d6, vec(x, -0.62, s * 0.97), vec(x, -0.62, s * 1.0), 0.2, mesh);
    }
  }
}

export function buildSuspension(b, camera, controls) {
  const P = b.PhysX;
  const trim = fixtures(b.simGroup);
  const abutments = buildStructure(b, trim);
  const deck = [],
    hinges = [],
    hangers = [],
    trucks = [];
  const flags = P.PxDistanceJointFlagEnum;
  const material = b.physics.createMaterial(0.022, 0.018, 0.01);
  material.setFrictionCombineMode(P.PxCombineModeEnum.eMIN);
  material.setRestitutionCombineMode(P.PxCombineModeEnum.eMIN);
  let speed = 4,
    tonnes = 2,
    stiffness = 28,
    cuts = 0;
  const cableMesh = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.048, 0.048, 1, 8),
    new THREE.MeshStandardMaterial({ color: 0x17334c, metalness: 0.32, roughness: 0.39 }),
    2 * N,
  );
  cableMesh.frustumCulled = false;
  b.simGroup.add(cableMesh);

  function frame(pose, x, y, z, hinge = false) {
    pose.set_p(b.scratchVec(x, y, z));
    pose.set_q(hinge ? b.scratchQuat(0, -Math.SQRT1_2, 0, Math.SQRT1_2) : b.scratchQuat(0, 0, 0, 1));
    return pose;
  }
  function hinge(a, x0, c, x1) {
    const joint = P.RevoluteJointCreate(
      b.physics,
      a,
      frame(b.tmpLocalPose0, x0, 0, 0, true),
      c,
      frame(b.tmpLocalPose1, x1, 0, 0, true),
    );
    const limit = new P.PxJointAngularLimitPair(-0.48, 0.48);
    joint.setLimit(limit);
    joint.setRevoluteJointFlag(P.PxRevoluteJointFlagEnum.eLIMIT_ENABLED, true);
    P.destroy(limit);
    b.sceneJoints.push(joint);
    hinges.push(joint);
  }

  for (let i = 0; i < N; i++) {
    const x = (i + 0.5) * DX - HALF;
    const panel = b.createDynamicActor({
      dims: [DX - 0.012, THICK, WIDTH],
      pos: [x, Y, 0],
      mass: 360,
      color: ROAD,
      roughness: 0.78,
      metalness: 0.1,
      label: 'Deck_' + (i + 1),
      linearDamping: 0.74,
      angularDamping: 0.88,
    });
    panel.actor.setSolverIterationCounts(Math.max(24, b.solverPosIters), Math.max(6, b.solverVelIters));
    trimPanel(trim, panel.mesh, i);
    if (i) hinge(deck.at(-1).actor, DX / 2, panel.actor, -DX / 2);
    else hinge(abutments[0], 4.5, panel.actor, -DX / 2);
    deck.push(panel);
    for (const s of SIGNS) {
      const z = s * WIRE;
      const top = vec(x, crown(x), z);
      const joint = P.DistanceJointCreate(
        b.physics,
        abutments[0],
        frame(b.tmpLocalPose0, x + 22.5, top.y - Y, z),
        panel.actor,
        frame(b.tmpLocalPose1, 0, THICK / 2, z),
      );
      joint.setDistanceJointFlag(flags.eMAX_DISTANCE_ENABLED, true);
      joint.setDistanceJointFlag(flags.eSPRING_ENABLED, true);
      joint.setTolerance(0.001);
      joint.setMaxDistance(top.y - Y - THICK / 2);
      joint.setStiffness(stiffness * 1000);
      joint.setDamping(2300);
      b.sceneJoints.push(joint);
      hangers.push({ joint, top, mesh: panel.mesh, offset: vec(0, THICK / 2, z) });
    }
  }
  hinge(deck.at(-1).actor, DX / 2, abutments[1], -4.5);
  trim.commit();

  function truck(direction, start) {
    const body = b.createDynamicActor({
      dims: [4.08, 1.2, 1.88],
      pos: [-direction * start, Y + THICK / 2 + 1.02, direction * 1.36],
      rotEuler: [0, direction > 0 ? 0 : Math.PI, 0],
      label: 'Truck_' + (trucks.length + 1),
      mass: 1000 * tonnes,
      color: WHITE,
      material,
      linearDamping: 0.02,
      angularDamping: 1.8,
    });
    const tyre = new P.PxSphereGeometry(0.38);
    for (const z of [-0.68, 0.68])
      for (const x of [-1.46, -0.61, 1.38]) {
        const shape = b.physics.createShape(tyre, material, true, b.sharedShapeFlags);
        shape.setSimulationFilterData(b.sharedFilterData);
        shape.setLocalPose(b.scratchPose(x, -0.62, z));
        body.actor.attachShape(shape);
        shape.release();
      }
    P.destroy(tyre);
    const top = new P.PxBoxGeometry(1.99, 0.36, 0.89);
    const roof = b.physics.createShape(top, material, true, b.sharedShapeFlags);
    roof.setSimulationFilterData(b.sharedFilterData);
    roof.setLocalPose(b.scratchPose(0, 0.96, 0));
    body.actor.attachShape(roof);
    roof.release();
    P.destroy(top);
    P.PxRigidBodyExt.prototype.setMassAndUpdateInertia(body.actor, tonnes * 1000);
    body.mesh.material.visible = false;
    trimTruck(trim, body.mesh, [0x125feb, YELLOW, 0x1aa891, RED][trucks.length % 4]);
    const lock = P.PxRigidDynamicLockFlagEnum;
    for (const f of [lock.eLOCK_LINEAR_Z, lock.eLOCK_ANGULAR_X, lock.eLOCK_ANGULAR_Y])
      body.actor.setRigidDynamicLockFlag(f, true);
    trucks.push({ body, direction });
  }
  truck(1, 10);
  truck(-1, 6);
  trim.commit();

  let waiting = 0;
  function dispatch() {
    if (!waiting || trucks.some(({ body, direction }) => body.mesh.position.x * direction < -17.8)) return;
    waiting--;
    truck(1, 23);
    truck(-1, 23);
    trim.commit();
  }
  function sever(joint) {
    const index = b.sceneJoints.indexOf(joint);
    if (index >= 0) {
      b.sceneJoints.splice(index, 1);
      joint.release();
    }
  }
  function cutCables() {
    cuts = Math.min(N / 2, cuts + 3);
    for (const hanger of hangers) {
      if (hanger.joint && Math.abs(hanger.top.x) < cuts * DX) {
        sever(hanger.joint);
        hanger.joint = null;
      }
    }
    for (const { actor } of deck) actor.wakeUp();
    sync();
  }

  const matrix = new THREE.Matrix4();
  const end = vec(),
    mid = vec(),
    scale = vec();
  const rotation = new THREE.Quaternion();
  function sync() {
    let n = 0;
    for (const { joint, top, mesh, offset } of hangers) {
      if (!joint) continue;
      end.copy(offset).applyQuaternion(mesh.quaternion).add(mesh.position);
      scale.set(1, top.distanceTo(end), 1);
      mid.lerpVectors(top, end, 0.5);
      rotation.setFromUnitVectors(UP, end.sub(top).normalize());
      cableMesh.setMatrixAt(n++, matrix.compose(mid, rotation, scale));
    }
    cableMesh.count = n;
    cableMesh.instanceMatrix.needsUpdate = true;
    trim.sync();
  }

  camera.position.set(25, 32, 66);
  controls.target.set(0, 7.8, 0);
  controls.update();
  sync();

  return {
    id: 'suspension',
    controls: [
      {
        label: ['车重', 'Truck mass'],
        value: tonnes,
        min: 0.5,
        max: 8,
        step: 0.5,
        unit: ' t',
        onInput(v) {
          tonnes = v;
          for (const { body } of trucks) {
            P.PxRigidBodyExt.prototype.setMassAndUpdateInertia(body.actor, v * 1000);
            body.actor.wakeUp();
          }
        },
      },
      {
        label: ['车速', 'Cruise speed'],
        value: speed,
        min: 0,
        max: 12,
        step: 0.5,
        unit: ' m/s',
        onInput(v) {
          speed = v;
        },
      },
      {
        label: ['吊索刚度', 'Hanger stiffness'],
        value: stiffness,
        min: 4,
        max: 80,
        step: 2,
        unit: ' kN/m',
        onInput(v) {
          stiffness = v;
          for (const { joint } of hangers) joint?.setStiffness(v * 1000);
          for (const { actor } of deck) actor.wakeUp();
        },
      },
      {
        label: ['追加 2 辆（最多 8 辆）', 'Add 2 trucks (max 8)'],
        onClick() {
          waiting = Math.min(waiting + 1, 4 - trucks.length / 2);
          dispatch();
        },
      },
      { label: ['切断中段 12 根吊索', 'Cut 12 central hangers'], invalidatesHistory: true, onClick: cutCables },
      {
        label: ['切断跨中铰链与吊索', 'Rupture center span'],
        invalidatesHistory: true,
        onClick() {
          sever(hinges[N / 2]);
          if (cuts < 2) cutCables();
          for (const { actor } of deck) actor.wakeUp();
        },
      },
    ],
    onBeforeStep() {
      dispatch();
      for (const {
        body: { mesh, actor },
        direction,
      } of trucks) {
        // A velocity controller models traction on a guided lane. The deck
        // carries the vertical load through contact, never a prescribed pose.
        const x = mesh.position.x * direction;
        if (mesh.position.y < Y - 1 || x > 25) continue;
        const v = actor.getLinearVelocity().get_x() * direction;
        // Brake early enough to park on the far bank or queue behind a truck.
        let stop = 23.6;
        for (const other of trucks) {
          const ahead = other.body.mesh.position.x * direction;
          if (other.direction === direction && ahead > x && other.body.mesh.position.y > Y - 1)
            stop = Math.min(stop, ahead - 4.6);
        }
        const room = Math.max(0, stop - x);
        const goal = Math.min(speed, room * 1.6, Math.sqrt(14 * room));
        const a = THREE.MathUtils.clamp((goal - v) * 4, -14, 7);
        actor.addForce(b.scratchVec(a * direction * actor.getMass(), 0, 0), P.PxForceModeEnum.eFORCE, true);
      }
    },
    onAfterSync: sync,
    onReplay: sync,
    readout(lang) {
      const sag = Math.max(0, ...deck.map(({ mesh }) => Y - mesh.position.y));
      const count = trucks.filter(
        ({ body }) => body.mesh.visible && Math.abs(body.mesh.position.x) < HALF && body.mesh.position.y > Y - 2,
      ).length;
      return lang === 'zh'
        ? '最大下挠 ' +
            sag.toFixed(2) +
            ' m · 跨内 ' +
            count +
            ' 辆 · 吊索 ' +
            cableMesh.count +
            '/60' +
            (waiting ? ' · 待发 ' + 2 * waiting : '')
        : 'Deflection ' +
            sag.toFixed(2) +
            ' m · ' +
            count +
            ' on span · ' +
            cableMesh.count +
            '/60 hangers' +
            (waiting ? ' · queued ' + 2 * waiting : '');
    },
    dispose() {
      material.release();
    },
  };
}
