import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const teal = 0x42dbc0, amber = 0xffb350, steel = 0x586f86, zinc = 0xc2d5df, graphite = 0x23384d;
export const PALETTE = [0x85c93e, teal, 0x38bdf8, 0x6593ff, 0xb399fb, 0xff777e, amber];

// Small visual details attach to the parent body and use its pose.
function detail(parent, geometry, xyz, color, metalness = 0.38) {
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color, metalness, roughness: 0.29 }));
  mesh.position.set(...xyz);
  parent.add(mesh);
  return mesh;
}

const trim = (parent, size, xyz, color) => detail(parent, new THREE.BoxGeometry(...size), xyz, color);

/**
 * Builds one of the 6 flagship PhysX 5.12.0 interactive scenes.
 * Returns a scene context object with optional hooks:
 *   onBeforeStep(dt, simTime), onAfterSync(), setArticulationPD(k, d),
 *   reSwing(), setWreckMass(m), releaseCradle(n), injectAsteroids()
 */
export function buildScene(sceneId, bridge, camera, controls, options = {}) {
  bridge.clearScene();

  if (sceneId === 'stack') return buildStackScene(bridge, camera, controls, options);
  if (sceneId === 'articulation') return buildArticulationScene(bridge, camera, controls, options);
  if (sceneId === 'wrecking') return buildWreckingCitadelScene(bridge, camera, controls, options);
  if (sceneId === 'cradle') return buildNewtonsCradleScene(bridge, camera, controls, options);
  if (sceneId === 'pachinko') return buildKinematicPachinkoScene(bridge, camera, controls, options);
  if (sceneId === 'orbital') return buildOrbitalWellScene(bridge, camera, controls, options);

  return buildStackScene(bridge, camera, controls, options);
}

// ---------------------------------------------------------------------------
// 1. Rigid Body Tower & 16-Domino S-Curve Cascade
// ---------------------------------------------------------------------------
function buildStackScene(bridge, camera, controls, { layers = 6, kick = 3.4 }) {
  const towerX = 2.4;
  const bw = 0.76;
  const bh = 0.58;
  const bd = 0.76;
  const gap = 0.04;
  const blocks = [], dominoes = [];

  for (let layer = 0; layer < layers; layer++) {
    const offset = layer % 2 === 1 ? 0.14 : 0.0;
    for (let ix = 0; ix < 4; ix++) {
      for (let iz = 0; iz < 3; iz++) {
        const x = towerX + (ix - 1.5) * (bw + gap) + offset;
        const y = bh * 0.5 + layer * bh + 0.004;
        const z = (iz - 1.0) * (bd + gap);
        const block = bridge.createDynamicActor({
          type: 'box',
          dims: [bw, bh, bd],
          pos: [x, y, z],
          color: PALETTE[(layer + ix) % PALETTE.length],
          density: 1.7,
          roughness: 0.3,
          metalness: 0.28,
          label: `Tower_${blocks.length + 1}`,
        });
        blocks.push({ block, initial: block.mesh.position.clone() });
      }
    }
  }

  // 16 Dominoes following a smooth S-curve straight into the tower base
  const count = 16;
  const pts = [];
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const x = -7.6 + t * 7.3;
    const z = Math.sin(t * Math.PI * 1.68) * 1.6 * (1 - t * 0.83);
    pts.push([x, z]);
  }

  for (let i = 0; i < count; i++) {
    const [x, z] = pts[i];
    const [nx, nz] = i < count - 1 ? pts[i + 1] : [towerX, 0];
    const yaw = Math.atan2(-(nz - z), nx - x);
    const dEntry = bridge.createDynamicActor({
      type: 'box',
      dims: [0.2, 1.8, 0.86],
      pos: [x, 0.91, z],
      rotEuler: [0, yaw, i === 0 ? -0.18 : 0],
      color: i === 0 ? amber : i === count - 1 ? teal : 0xe2e8f0,
      // Heavy tiles striking a much lighter stack of hollow blocks.
      density: 48,
      roughness: 0.25,
      metalness: 0.25,
      label: `Domino_${i + 1}`,
    });
    dominoes.push(dEntry);
    trim(dEntry.mesh, [0.205, 0.105, 0.864], [0, 0.64, 0], i % 4 ? steel : teal);

    if (i === 0) {
      const vx = Math.cos(-yaw) * kick;
      const vz = Math.sin(-yaw) * kick;
      dEntry.actor.setLinearVelocity(bridge.scratchVec(vx, 0, vz), true);
      dEntry.actor.setAngularVelocity(bridge.scratchVec(vz / 0.9, 0, -vx / 0.9), true);
    }
  }

  camera.position.set(-5.9, 6.95, 11.65);
  controls.target.set(-2.15, layers * bh * 0.4, 0);
  controls.update();

  return {
    id: 'stack',
    signal: {
      key: 'last_domino_y_m', label: ['末块质心高度', 'Last domino Y'], unit: 'm',
      value: () => dominoes.at(-1).mesh.position.y,
    },
    readout() {
      const tilted = dominoes.filter(({ mesh: { quaternion: q } }) =>
        1 - 2 * (q.x * q.x + q.z * q.z) < Math.SQRT1_2).length;
      const shifted = blocks.filter(({ block, initial }) => block.mesh.position.distanceToSquared(initial) > 0.16).length;
      return [
        { label: ['倾斜超 45°', 'Tilt > 45°'], value: `${tilted} / ${count}` },
        { label: ['移位超 40 cm', 'Moved > 40 cm'], value: `${shifted} / ${blocks.length}` },
      ];
    },
  };
}

// ---------------------------------------------------------------------------
// 2. 4-DOF Articulated Robot Arm (PxArticulationReducedCoordinate + Live PD)
// ---------------------------------------------------------------------------
function buildArticulationScene(bridge, camera, controls, options) {
  const P = bridge.PhysX;
  const art = bridge.physics.createArticulationReducedCoordinate();
  art.setArticulationFlag(P.PxArticulationFlagEnum.eFIX_BASE, true);
  art.setArticulationFlag(P.PxArticulationFlagEnum.eDISABLE_SELF_COLLISION, true);
  art.setSolverIterationCounts(Math.max(16, bridge.solverPosIters), Math.max(4, bridge.solverVelIters));

  const links = [];
  const initStiffness = options.stiffness ?? 620;
  const initDamping = options.damping ?? 62;

  function registerLink(link, mesh, label) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    bridge.simGroup.add(mesh);
    links.push({ link, mesh, ptr: link.ptr, label });
    bridge.actorByPtr.set(link.ptr, {
      actor: link,
      mesh,
      label,
      isArticulationLink: true,
      entry: null,
    });
  }

  // Link 0: Heavy fixed base
  const baseLink = art.createLink(null, bridge.scratchPose(0, 0.35, 0));
  {
    const g = new P.PxBoxGeometry(0.85, 0.35, 0.85);
    const s = bridge.physics.createShape(g, bridge.defaultMaterial, true, bridge.sharedShapeFlags);
    s.setSimulationFilterData(bridge.sharedFilterData);
    baseLink.attachShape(s);
    P.PxRigidBodyExt.prototype.updateMassAndInertia(baseLink, 25.0);
    s.release();
    P.destroy(g);
    registerLink(
      baseLink,
      new THREE.Mesh(
        new RoundedBoxGeometry(1.7, 0.7, 1.7, 2, 0.08),
        new THREE.MeshStandardMaterial({ color: 0x283546, roughness: 0.45, metalness: 0.55 })
      ),
      'Arm_Base'
    );
    const base = links.at(-1).mesh;
    trim(base, [1.72, 0.052, 1.72], [0, 0.18, 0], teal);
    for (const x of [-0.66, 0.66]) for (const z of [-0.66, 0.66]) {
      detail(base, new THREE.CylinderGeometry(0.074, 0.074, 0.069, 6), [x, 0.37, z], zinc);
    }
  }

  // Link 1: Rotating Turret (J1 Yaw around Y)
  const turretLink = art.createLink(baseLink, bridge.scratchPose(0, 1.05, 0));
  {
    const g = new P.PxBoxGeometry(0.5, 0.35, 0.5);
    const s = bridge.physics.createShape(g, bridge.defaultMaterial, true, bridge.sharedShapeFlags);
    s.setSimulationFilterData(bridge.sharedFilterData);
    turretLink.attachShape(s);
    P.PxRigidBodyExt.prototype.updateMassAndInertia(turretLink, 8.0);
    s.release();
    P.destroy(g);
    registerLink(
      turretLink,
      new THREE.Mesh(
        new THREE.CylinderGeometry(0.56, 0.68, 0.7, 28),
        new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.35, metalness: 0.65 })
      ),
      'Arm_Turret'
    );
  }
  const j1 = turretLink.getInboundJoint();
  j1.setParentPose(bridge.scratchPose(0, 0.35, 0));
  j1.setChildPose(bridge.scratchPose(0, -0.35, 0));
  j1.setJointType(P.PxArticulationJointTypeEnum.eREVOLUTE);
  j1.setMotion(P.PxArticulationAxisEnum.eSWING1, P.PxArticulationMotionEnum.eLIMITED);

  // Link 2: Upper Arm (J2 Pitch around Z)
  const upperLink = art.createLink(turretLink, bridge.scratchPose(0, 2.45, 0));
  {
    const g = new P.PxBoxGeometry(0.24, 1.1, 0.24);
    const s = bridge.physics.createShape(g, bridge.defaultMaterial, true, bridge.sharedShapeFlags);
    s.setSimulationFilterData(bridge.sharedFilterData);
    upperLink.attachShape(s);
    P.PxRigidBodyExt.prototype.updateMassAndInertia(upperLink, 4.2);
    s.release();
    P.destroy(g);
    const mesh = new THREE.Mesh(
      new RoundedBoxGeometry(0.48, 2.2, 0.48, 2, 0.064),
      new THREE.MeshStandardMaterial({ color: teal, roughness: 0.28, metalness: 0.38 })
    );
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 0.6, 20),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.7 })
    );
    hub.rotation.x = Math.PI / 2;
    hub.position.y = -1.05;
    mesh.add(hub);
    detail(hub, new THREE.CylinderGeometry(0.17, 0.17, 0.63, 22), [0, 0, 0], zinc);
    trim(mesh, [0.14, 1.18, 0.49], [0, 0.03, 0], graphite);
    registerLink(upperLink, mesh, 'Arm_Upper');
  }
  const j2 = upperLink.getInboundJoint();
  j2.setParentPose(bridge.scratchPose(0, 0.35, 0));
  j2.setChildPose(bridge.scratchPose(0, -1.05, 0));
  j2.setJointType(P.PxArticulationJointTypeEnum.eREVOLUTE);
  j2.setMotion(P.PxArticulationAxisEnum.eSWING2, P.PxArticulationMotionEnum.eLIMITED);

  // Link 3: Forearm (J3 Pitch around Z)
  const foreLink = art.createLink(upperLink, bridge.scratchPose(0, 4.4, 0));
  {
    const g = new P.PxBoxGeometry(0.2, 0.95, 0.2);
    const s = bridge.physics.createShape(g, bridge.defaultMaterial, true, bridge.sharedShapeFlags);
    s.setSimulationFilterData(bridge.sharedFilterData);
    foreLink.attachShape(s);
    P.PxRigidBodyExt.prototype.updateMassAndInertia(foreLink, 3.2);
    s.release();
    P.destroy(g);
    const mesh = new THREE.Mesh(
      new RoundedBoxGeometry(0.4, 1.9, 0.4, 2, 0.065),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.28, metalness: 0.52 })
    );
    const elbow = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.28, 0.54, 20),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.7 })
    );
    elbow.rotation.x = Math.PI / 2;
    elbow.position.y = -0.9;
    mesh.add(elbow);
    detail(elbow, new THREE.CylinderGeometry(0.15, 0.15, 0.57, 22), [0, 0, 0], zinc);
    trim(mesh, [0.12, 1.02, 0.41], [0, 0.03, 0], graphite);
    registerLink(foreLink, mesh, 'Arm_Forearm');
  }
  const j3 = foreLink.getInboundJoint();
  j3.setParentPose(bridge.scratchPose(0, 1.05, 0));
  j3.setChildPose(bridge.scratchPose(0, -0.9, 0));
  j3.setJointType(P.PxArticulationJointTypeEnum.eREVOLUTE);
  j3.setMotion(P.PxArticulationAxisEnum.eSWING2, P.PxArticulationMotionEnum.eLIMITED);

  // Link 4: Wrist + Twin-Prong End Effector (J4 Pitch around Z)
  const wristLink = art.createLink(foreLink, bridge.scratchPose(0, 5.64, 0));
  {
    const gPalm = new P.PxBoxGeometry(0.18, 0.28, 0.36);
    const sPalm = bridge.physics.createShape(gPalm, bridge.heavyMaterial, true, bridge.sharedShapeFlags);
    sPalm.setSimulationFilterData(bridge.sharedFilterData);
    wristLink.attachShape(sPalm);
    sPalm.release();
    P.destroy(gPalm);

    const gProng = new P.PxBoxGeometry(0.08, 0.34, 0.1);
    for (const zOff of [-0.24, 0.24]) {
      const sp = bridge.physics.createShape(gProng, bridge.heavyMaterial, true, bridge.sharedShapeFlags);
      sp.setSimulationFilterData(bridge.sharedFilterData);
      sp.setLocalPose(bridge.scratchPose(0, 0.48, zOff));
      wristLink.attachShape(sp);
      sp.release();
    }
    P.destroy(gProng);
    P.PxRigidBodyExt.prototype.updateMassAndInertia(wristLink, 2.4);

    const palmMesh = new THREE.Mesh(
      new RoundedBoxGeometry(0.36, 0.56, 0.72, 2, 0.06),
      new THREE.MeshStandardMaterial({ color: amber, roughness: 0.25, metalness: 0.54 })
    );
    detail(palmMesh, new THREE.CylinderGeometry(0.14, 0.14, 0.54, 20), [0, -0.34, 0], graphite).rotation.x = Math.PI / 2;
    for (const zOff of [-0.24, 0.24]) {
      const prongMesh = new THREE.Mesh(
        new RoundedBoxGeometry(0.16, 0.68, 0.2, 2, 0.032),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.22, metalness: 0.85 })
      );
      prongMesh.position.set(0, 0.48, zOff);
      prongMesh.castShadow = true;
      palmMesh.add(prongMesh);
    }
    registerLink(wristLink, palmMesh, 'Arm_WristGripper');
  }
  const j4 = wristLink.getInboundJoint();
  j4.setParentPose(bridge.scratchPose(0, 0.9, 0));
  j4.setChildPose(bridge.scratchPose(0, -0.34, 0));
  j4.setJointType(P.PxArticulationJointTypeEnum.eREVOLUTE);
  j4.setMotion(P.PxArticulationAxisEnum.eSWING2, P.PxArticulationMotionEnum.eLIMITED);

  const joints = [
    { joint: j1, axis: P.PxArticulationAxisEnum.eSWING1, name: 'J1 Yaw',      low: -Math.PI, high: Math.PI, maxEff: 2800, scale: 1.0,  targetRad: 0 },
    { joint: j2, axis: P.PxArticulationAxisEnum.eSWING2, name: 'J2 Shoulder', low: -1.25,    high: 1.25,    maxEff: 3200, scale: 1.15, targetRad: -0.45 },
    { joint: j3, axis: P.PxArticulationAxisEnum.eSWING2, name: 'J3 Elbow',    low: -2.1,     high: 2.1,     maxEff: 2400, scale: 0.9,  targetRad: 0.95 },
    { joint: j4, axis: P.PxArticulationAxisEnum.eSWING2, name: 'J4 Wrist',    low: -1.8,     high: 1.8,     maxEff: 1400, scale: 0.65, targetRad: 0.35 },
  ];

  function applyJointParams(stiffness, damping) {
    for (const jm of joints) {
      const lim = new P.PxArticulationLimit(jm.low, jm.high);
      const env = new P.PxPerformanceEnvelope(jm.maxEff, 20, 0, 0);
      const drv = new P.PxArticulationDrive(
        stiffness * jm.scale,
        damping * jm.scale,
        env,
        P.PxArticulationDriveTypeEnum.eFORCE
      );
      jm.joint.setLimitParams(jm.axis, lim);
      jm.joint.setDriveParams(jm.axis, drv);
      jm.joint.setDriveTarget(jm.axis, jm.targetRad, true);
      P.destroy(drv);
      P.destroy(env);
      P.destroy(lim);
    }
  }

  applyJointParams(initStiffness, initDamping);
  bridge.pxScene.addArticulation(art);
  bridge.sceneArticulations.push({ art, links, joints });

  // Twin industrial target pedestals with stackable payloads
  const tables = [
    { pos: [2.75, 0.72, 0.0], size: [1.35, 1.44, 2.0] },
    { pos: [-2.75, 0.72, 0.0], size: [1.35, 1.44, 2.0] },
  ];
  tables.forEach((t, ti) => {
    bridge.createStaticBox(t.size, t.pos, [0, 0, 0], 0x1e293b, { roughness: 0.6, metalness: 0.3 });
    trim(bridge.simGroup, [1.38, 0.09, 2.03], [t.pos[0], 1.31, 0], ti ? amber : teal);
    trim(bridge.simGroup, [1.4, 0.18, 2.05], [t.pos[0], 0.09, 0], steel);
    let cIdx = 0;
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 2; col++) {
        bridge.createDynamicActor({
          type: 'box',
          dims: [0.46, 0.46, 0.46],
          pos: [t.pos[0], t.size[1] + 0.24 + row * 0.48, t.pos[2] + (col - 0.5) * 0.6],
          color: PALETTE[(ti * 3 + cIdx++) % PALETTE.length],
          density: 1.3,
          label: `Cube_${ti + 1}_${cIdx}`,
        });
      }
    }
  });

  camera.position.set(5.4, 5.52, 11.5);
  controls.target.set(0, 2.9, 0);
  controls.update();

  return {
    id: 'articulation',
    art,
    joints,
    setArticulationPD(stiffness, damping) {
      applyJointParams(stiffness, damping);
      art.wakeUp();
    },
  };
}

// ---------------------------------------------------------------------------
// 3. Wrecking Ball Chain vs 3-Tier Pillared Masonry Citadel
// ---------------------------------------------------------------------------
function buildWreckingCitadelScene(bridge, camera, controls, options) {
  const P = bridge.PhysX;
  const ballMass = options.wreckMass ?? 55;
  const anchorPos = [-2, 8.52, 0];

  // A portal leaves the full sweep clear between the two supports.
  for (const z of [-1.95, 1.95]) {
    bridge.createStaticBox([1.04, 0.56, 0.98], [-4.55, 0.28, z], [0, 0, 0], steel);
    bridge.createStaticBox([0.42, 8.04, 0.42], [-4.55, 4.58, z], [0, 0, 0], zinc);
    trim(bridge.simGroup, [0.2, 7.84, 0.425], [-4.55, 4.58, z], graphite);
    for (let i = 0; i < 4; i++) {
      trim(bridge.simGroup, [0.45, 0.14, 0.45], [-4.55, 0.74 + i * 0.3, z], amber);
    }
  }
  bridge.createStaticBox([0.58, 0.46, 4.42], [-4.55, 8.83, 0], [0, 0, 0], graphite);
  bridge.createStaticBox([2.7, 0.42, 0.46], [-3.28, 8.83, 0], [0, 0, 0], steel);
  trim(bridge.simGroup, [2.6, 0.065, 0.47], [-3.28, 8.83, 0], teal);
  const anchorActor = bridge.createStaticBox([0.76, 0.48, 0.74], anchorPos, [0, 0, 0], amber);

  // 6-Link spherical chain raised back at -56°
  const chainCount = 6;
  const segLen = 0.96;
  const angle = -0.98;
  const dirX = Math.sin(angle);
  const dirY = -Math.cos(angle);
  const rotZ = Math.atan2(dirY, dirX);
  const pivotY = anchorPos[1] - 0.24;
  let prevActor = anchorActor;
  let prevLocal = [0, -0.24, 0];

  for (let i = 0; i < chainCount; i++) {
    const d = (i + 0.5) * segLen;
    const px = anchorPos[0] + dirX * d;
    const py = pivotY + dirY * d;
    const link = bridge.createDynamicActor({
      type: 'capsule',
      dims: [0.11, segLen * 0.44],
      pos: [px, py, 0],
      rotEuler: [0, 0, rotZ],
      color: i % 2 ? steel : zinc,
      mass: 5,
      metalness: 0.62,
      roughness: 0.25,
      label: `Chain_${i + 1}`,
    });
    bridge.setIterationFloor(link, 16, 4);

    bridge.tmpLocalPose0.set_p(bridge.scratchVec(prevLocal[0], prevLocal[1], prevLocal[2]));
    // The first limit cone is centered on the downward direction.
    bridge.tmpLocalPose0.set_q(i === 0
      ? bridge.scratchQuat(0, 0, -Math.SQRT1_2, Math.SQRT1_2) : bridge.scratchQuat(0, 0, 0, 1));
    bridge.tmpLocalPose1.set_p(bridge.scratchVec(-segLen * 0.5, 0, 0));
    bridge.tmpLocalPose1.set_q(bridge.scratchQuat(0, 0, 0, 1));
    const joint = P.SphericalJointCreate(bridge.physics, prevActor, bridge.tmpLocalPose0, link.actor, bridge.tmpLocalPose1);
    const cone = new P.PxJointLimitCone(Math.PI * 0.42, Math.PI * 0.42);
    joint.setLimitCone(cone);
    joint.setSphericalJointFlag(P.PxSphericalJointFlagEnum.eLIMIT_ENABLED, true);
    P.destroy(cone);
    bridge.sceneJoints.push(joint);

    prevActor = link.actor;
    prevLocal = [segLen * 0.5, 0, 0];
  }

  // Heavy steel wrecking sphere
  const ballDist = chainCount * segLen + 1.02;
  const ballEntry = bridge.createDynamicActor({
    type: 'sphere',
    dims: [1.02],
    pos: [anchorPos[0] + dirX * ballDist, pivotY + dirY * ballDist, 0],
    rotEuler: [0, 0, rotZ],
    color: amber,
    mass: ballMass,
    material: bridge.heavyMaterial,
    metalness: 0.54,
    roughness: 0.18,
    label: 'WreckingBall',
  });
  bridge.setIterationFloor(ballEntry, 16, 4);
  detail(ballEntry.mesh, new THREE.TorusGeometry(1.006, 0.038, 8, 48), [0, 0, 0], graphite).rotation.y = Math.PI / 2;

  bridge.tmpLocalPose0.set_p(bridge.scratchVec(prevLocal[0], prevLocal[1], prevLocal[2]));
  bridge.tmpLocalPose0.set_q(bridge.scratchQuat(0, 0, 0, 1));
  bridge.tmpLocalPose1.set_p(bridge.scratchVec(-1.02, 0, 0));
  bridge.tmpLocalPose1.set_q(bridge.scratchQuat(0, 0, 0, 1));
  bridge.sceneJoints.push(
    P.SphericalJointCreate(bridge.physics, prevActor, bridge.tmpLocalPose0, ballEntry.actor, bridge.tmpLocalPose1)
  );

  // 3-Tier Pillared Masonry Citadel at X = +1.3
  const cx = 1.3;
  let bIdx = 0;
  const tiers = [
    { baseY: 0.0, pillarH: 1.55, cols: [-2.1, -0.7, 0.7, 2.1], beamLen: 5.1, colorP: 0xb45309, colorB: 0x92400e },
    { baseY: 1.9, pillarH: 1.45, cols: [-1.4, 0.0, 1.4],        beamLen: 3.7, colorP: 0xd97706, colorB: 0xb45309 },
    { baseY: 3.7, pillarH: 1.35, cols: [-0.7, 0.7],             beamLen: 2.3, colorP: 0xf59e0b, colorB: 0xd97706 },
  ];

  for (const tier of tiers) {
    // Front & back pillars
    for (const xOff of [-0.55, 0.55]) {
      for (const zPos of tier.cols) {
        bridge.createDynamicActor({
          type: 'box',
          dims: [0.46, tier.pillarH, 0.46],
          pos: [cx + xOff, tier.baseY + tier.pillarH * 0.5 + 0.005, zPos],
          color: tier.colorP,
          density: 1.35,
          roughness: 0.65,
          metalness: 0.1,
          label: `Pillar_${++bIdx}`,
        });
      }
      // Horizontal stone lintel spanning the pillars
      bridge.createDynamicActor({
        type: 'box',
        dims: [0.54, 0.34, tier.beamLen],
        pos: [cx + xOff, tier.baseY + tier.pillarH + 0.175, 0],
        color: tier.colorB,
        density: 1.35,
        roughness: 0.62,
        metalness: 0.12,
        label: `Beam_${++bIdx}`,
      });
    }
  }

  // Each cap spans both lintels. A narrow cap would drop between them.
  for (let i = -2; i <= 2; i++) {
    bridge.createDynamicActor({
      type: 'box',
      dims: [1.46, 0.52, 0.42],
      pos: [cx, 5.66, i * 0.52],
      color: zinc,
      density: 1.2,
      label: `Parapet_${++bIdx}`,
    });
  }

  camera.position.set(5.2, 8.9, 15.8);
  controls.target.set(-1.97, 4.05, 0);
  controls.update();

  return {
    id: 'wrecking',
    signal: {
      key: 'wrecking_ball_x_m', label: ['摆球位置', 'Ball X'], unit: 'm',
      value: () => ballEntry.mesh.position.x,
    },
    reSwing() {
      const m = ballEntry.actor.getMass();
      ballEntry.actor.addForce(bridge.scratchVec(-5 * m, 0, 0), P.PxForceModeEnum.eIMPULSE, true);
    },
    setWreckMass(newMass) {
      P.PxRigidBodyExt.prototype.setMassAndUpdateInertia(ballEntry.actor, newMass);
      ballEntry.actor.wakeUp();
    },
  };
}

// ---------------------------------------------------------------------------
// 4. Newton's Cradle (5 High-Restitution Chrome Spheres + Planar Revolute Joints)
// ---------------------------------------------------------------------------
function buildNewtonsCradleScene(bridge, camera, controls, options) {
  const P = bridge.PhysX;
  const dropCount = options.cradleDrop ?? 1;
  const ballCount = 5;
  const radius = 0.46;
  // Separate contacts by a little more than the distance traveled in a
  // 60 Hz step at the default release speed (~5.4 m/s).
  const spacing = radius * 2 + 0.1;
  const pivotY = 5.8;
  const wireLen = 3.8;
  const liftAngle = 0.92; // ~53 deg

  // Sleek metallic frame (two arched side pillars + top twin rails)
  bridge.createStaticBox([6.4, 0.24, 2.4], [0, 0.12, 0], [0, 0, 0], 0x1e293b, { metalness: 0.55, roughness: 0.4 });
  for (const xSide of [-2.9, 2.9]) {
    for (const zSide of [-0.95, 0.95]) {
      bridge.createStaticBox([0.16, 5.5, 0.16], [xSide, 2.98, zSide], [0, 0, 0], zinc, { metalness: 0.54, roughness: 0.3 });
      trim(bridge.simGroup, [0.28, 0.18, 0.28], [xSide, 0.33, zSide], steel);
      trim(bridge.simGroup, [0.24, 0.06, 0.24], [xSide, 5.63, zSide], teal);
    }
    bridge.createStaticBox([0.18, 0.18, 2.08], [xSide, pivotY, 0], [0, 0, 0], 0x475569, { metalness: 0.75, roughness: 0.28 });
  }
  trim(bridge.simGroup, [6.42, 0.045, 2.42], [0, 0.14, 0], teal);
  const topBar = bridge.createStaticBox([6.0, 0.18, 0.2], [0, pivotY, 0], [0, 0, 0], 0x475569, { metalness: 0.8, roughness: 0.25 });

  // Quaternion rotating joint local X-axis to world Z-axis so spheres swing cleanly in XY plane
  const zAxisQuat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 2);

  const balls = [];
  for (let i = 0; i < ballCount; i++) {
    const xPivot = (i - (ballCount - 1) / 2) * spacing;
    const isLifted = i < dropCount;
    const theta = isLifted ? liftAngle : 0;

    const bx = xPivot - wireLen * Math.sin(theta);
    const by = pivotY - wireLen * Math.cos(theta);
    const ballQuat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -theta);

    const entry = bridge.createDynamicActor({
      type: 'sphere',
      dims: [radius],
      pos: [bx, by, 0],
      quat: [ballQuat.x, ballQuat.y, ballQuat.z, ballQuat.w],
      color: isLifted ? amber : 0xdbe7f3,
      mass: 2.0,
      material: bridge.cradleMaterial,
      roughness: 0.155,
      metalness: 0.69,
      linearDamping: 0.002,
      angularDamping: 0.002,
      label: `SteelBall_${i + 1}`,
    });
    bridge.setIterationFloor(entry, 20, 6);
    balls.push({ entry, xPivot });
    // The ball's local Y axis points toward the hinge. Attach both cables
    // to their actual axle ends so the pendulum carries its own visuals.
    detail(bridge.simGroup, new THREE.CylinderGeometry(0.045, 0.045, 1.82, 12), [xPivot, pivotY, 0], zinc).rotation.x = Math.PI / 2;
    for (const side of [-0.85, 0.85]) {
      detail(bridge.simGroup, new THREE.SphereGeometry(0.08, 12, 8), [xPivot, pivotY, side], teal);
      const wire = detail(entry.mesh, new THREE.CylinderGeometry(0.012, 0.012, Math.hypot(wireLen, side), 8),
        [0, wireLen / 2, side / 2], zinc);
      wire.rotation.x = Math.atan2(side, wireLen);
    }

    // Local frame 0 on topBar: pivot point (xPivot, 0, 0), rotation zAxisQuat
    bridge.tmpLocalPose0.set_p(bridge.scratchVec(xPivot, 0, 0));
    bridge.tmpLocalPose0.set_q(bridge.scratchQuat(zAxisQuat.x, zAxisQuat.y, zAxisQuat.z, zAxisQuat.w));
    // Local frame 1 on ball: point (0, +wireLen, 0) in ball space -> coincides with pivot!
    bridge.tmpLocalPose1.set_p(bridge.scratchVec(0, wireLen, 0));
    bridge.tmpLocalPose1.set_q(bridge.scratchQuat(zAxisQuat.x, zAxisQuat.y, zAxisQuat.z, zAxisQuat.w));

    const revJoint = P.RevoluteJointCreate(
      bridge.physics,
      topBar,
      bridge.tmpLocalPose0,
      entry.actor,
      bridge.tmpLocalPose1
    );
    bridge.sceneJoints.push(revJoint);
  }

  camera.position.set(-2.3, 5.32, 11.4);
  controls.target.set(0, 2.82, 0);
  controls.update();

  return {
    id: 'cradle',
    signal: {
      key: 'right_bob_vx_m_s', label: ['右端球速度', 'Right bob Vx'], unit: 'm/s',
      value: () => balls.at(-1).entry.actor.getLinearVelocity().get_x(),
    },
    readout() {
      return [balls[0], balls.at(-1)].map(({ entry, xPivot }, i) => {
        const p = entry.mesh.position;
        const angle = Math.atan2(p.x - xPivot, pivotY - p.y);
        return { label: i ? ['右端摆角', 'Right bob'] : ['左端摆角', 'Left bob'],
          value: `${THREE.MathUtils.radToDeg(angle).toFixed(1)}°` };
      });
    },
  };
}

// ---------------------------------------------------------------------------
// 5. Kinematic Spinners & Mixed-Shape Pachinko Chute (65 mixed bodies)
// ---------------------------------------------------------------------------
function buildKinematicPachinkoScene(bridge, camera, controls, { spin = 2.1 }) {
  // Keep the throat open and allow a complete paddle revolution without
  // penetrating either the floor or the tip of an inclined chute.
  for (const side of [-1, 1]) {
    bridge.createStaticBox([5.36, 0.26, 5.1], [side * 4.7, 4.55, 0], [0, 0, side * 0.6], steel);
    trim(bridge.simGroup, [5.35, 0.086, 5.12], [side * 4.7, 4.55, 0], teal).rotation.z = side * 0.6;
    bridge.createStaticBox([0.32, 2.14, 5.64], [side * 7.05, 1.07, 0], [0, 0, 0], graphite);
    bridge.createStaticBox([5.06, 0.16, 5.24], [side * 4.48, 0.82, 0], [0, 0, side * 0.32], steel);
    bridge.createStaticBox([0.34, 6.58, 0.36], [side * 6.86, 3.29, -2.72], [0, 0, 0], zinc);
    trim(bridge.simGroup, [0.4, 0.14, 0.4], [side * 6.86, 6.55, -2.72], amber);
  }
  bridge.createStaticBox([13.8, 2.26, 0.2], [0, 1.13, -2.72], [0, 0, 0], graphite);
  bridge.createStaticBox([13.8, 0.68, 0.2], [0, 0.34, 2.72], [0, 0, 0], graphite);
  trim(bridge.simGroup, [13.8, 0.07, 0.22], [0, 0.56, 2.72], zinc);
  // Shallow clear shields keep the paddles from spraying objects through
  // the front of the basin. Leave pointer rays free to inspect the contents.
  for (const side of [-1, 1]) {
    const panel = bridge.createStaticBox([13.8, 3.4, 0.055], [0, 2.35, side * 2.685], [0, 0, 0], 0x89c9ef,
      { opacity: 0.11, castShadow: false });
    const shape = bridge.PhysX.SupportFunctions.prototype.PxActor_getShape(panel, 0);
    shape.setFlag(bridge.PhysX.PxShapeFlagEnum.eSCENE_QUERY_SHAPE, false);
    trim(bridge.simGroup, [13.8, 0.044, 0.065], [0, 4.05, side * 2.685], steel);
  }

  // Staggered pachinko pegs above the center basin
  for (let row = 0; row < 2; row++) {
    for (let col = -2; col <= 2; col++) {
      const px = col * 1.65 + (row === 1 ? 0.41 : -0.41);
      const py = 5.35 + row * 1.36;
      bridge.createStaticCylinderPeg(0.17, 5.1, [px, py, 0], [0, Math.PI / 2, 0], zinc);
      detail(bridge.simGroup, new THREE.CylinderGeometry(0.18, 0.18, 0.2, 18), [px, py, 2.645], amber).rotation.x = Math.PI / 2;
    }
    bridge.createStaticBox([13.4, 0.22, 0.23], [0, 5.35 + row * 1.36, -2.72], [0, 0, 0], graphite);
  }

  // Twin counter-rotating Kinematic Motor Paddles at basin bottom
  const makePaddle = (xPos, dirSign, colorHex) => {
    const paddle = bridge.createKinematicBox([1.68, 0.22, 4.8], [xPos, 1.62, 0], colorHex, (t, actor) => {
      const halfAngle = t * spin * dirSign / 2;
      actor.setKinematicTarget(bridge.scratchPose(xPos, 1.62, 0, 0, 0, Math.sin(halfAngle), Math.cos(halfAngle)));
    });
    detail(paddle.mesh, new THREE.CylinderGeometry(0.17, 0.17, 4.98, 16), [0, 0, 0], graphite).rotation.x = Math.PI / 2;
    trim(paddle.mesh, [0.23, 0.084, 0.028], [0, 0, 2.49], zinc);
  };
  makePaddle(-1.24, 1, teal);
  makePaddle(1.24, -1, amber);

  // 65 mixed Box / Sphere / Capsule bodies tumbling through pegs & paddles
  const types = ['box', 'sphere', 'capsule'];
  const batch = [];
  for (let i = 0; i < 65; i++) {
    const shapeType = types[i % 3];
    const x = (i % 9 - 4) * 1.31;
    const y = 7.76 + Math.floor(i / 36) * 1.21;
    const z = (Math.floor(i / 9) % 4 - 1.5) * 1.17;
    const dims =
      shapeType === 'box' ? [0.62, 0.62, 0.62] :
      shapeType === 'sphere' ? [0.35] :
      [0.22, 0.34];

    batch.push(bridge.createDynamicActor({
      type: shapeType,
      dims,
      pos: [x, y, z],
      rotEuler: [i * 0.4, i * 0.7, i * 0.25],
      color: PALETTE[i % PALETTE.length],
      density: 1.9,
      roughness: 0.28,
      metalness: 0.25,
      label: `${shapeType}_${i + 1}`,
    }));
  }

  camera.position.set(2.4, 7.42, 18.9);
  controls.target.set(0, 4.6, 0);
  controls.update();

  return {
    id: 'pachinko',
    signal: {
      key: 'first_body_y_m', label: ['首个刚体高度', 'Body 1 height'], unit: 'm',
      value: () => batch[0].mesh.position.y,
    },
    readout() {
      let speed = 0, inBasin = 0;
      for (const { actor, mesh } of batch) {
        const v = actor.getLinearVelocity();
        speed += Math.hypot(v.get_x(), v.get_y(), v.get_z());
        const { x, y, z } = mesh.position;
        if (y < 3 && y > 0 && Math.abs(x) < 6.9 && Math.abs(z) < 2.62) inBasin++;
      }
      return [
        { label: ['平均速率', 'Mean speed'], value: `${(speed / batch.length).toFixed(2)} m/s` },
        { label: ['槽内刚体', 'In basin'], value: `${inBasin} / ${batch.length}` },
      ];
    },
  };
}

// ---------------------------------------------------------------------------
// 6. Zero-G Orbital Gravity Well (Microgravity + Central Attractor Force)
// ---------------------------------------------------------------------------
function buildOrbitalWellScene(bridge, camera, controls, options) {
  const P = bridge.PhysX;
  const center = new THREE.Vector3(0, 5.2, 0);
  let gm = options.orbitalGM ?? 52;
  // Local repeatable LCG. Injection continues the scene's own random stream.
  let seed = options.seed ?? 37;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  // Visual glowing core + reference orbital rings (no PhysX collider at exact center except solid core)
  const coreGeom = new P.PxSphereGeometry(0.92);
  const coreShape = bridge.physics.createShape(coreGeom, bridge.cradleMaterial, true, bridge.sharedShapeFlags);
  coreShape.setSimulationFilterData(bridge.sharedFilterData);
  const coreActor = bridge.physics.createRigidStatic(bridge.scratchPose(center.x, center.y, center.z));
  coreActor.attachShape(coreShape);
  bridge.pxScene.addActor(coreActor);
  coreShape.release();
  P.destroy(coreGeom);
  bridge.staticSceneActors.push(coreActor);

  const coreMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.92, 32, 24),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.25,
      roughness: 0.15,
      metalness: 0.6,
    })
  );
  coreMesh.position.copy(center);
  bridge.simGroup.add(coreMesh);
  for (const sign of [-1, 1]) {
    const rim = detail(coreMesh, new THREE.TorusGeometry(1.22, 0.026, 8, 64), [0, 0, 0], teal);
    rim.rotation.x = Math.PI / 2 + sign * 0.41;
    rim.rotation.y = 0.28;
  }

  for (const r of [3.5, 6.2, 9.0]) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(r - 0.025, r + 0.025, 80),
      new THREE.MeshBasicMaterial({ color: r === 6.2 ? teal : 0x38bdf8, transparent: true, opacity: 0.48, side: THREE.DoubleSide })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.copy(center);
    bridge.simGroup.add(ring);
  }

  let asteroidCount = 0;
  function spawnOrbitingBodies(n) {
    const types = ['sphere', 'box', 'capsule'];
    for (let i = 0; i < n; i++) {
      // Reject overlaps so the first kick comes from gravity, not depenetration.
      let angle, radius;
      const pos = new THREE.Vector3();
      for (let attempt = 0; attempt < 64; attempt++) {
        angle = random() * Math.PI * 2;
        radius = 2.6 + random() * 6.8;
        pos.set(Math.cos(angle) * radius, (random() - 0.5) * 1.9, Math.sin(angle) * radius).add(center);
        if (bridge.dynamicEntries.every(e => e.mesh.position.distanceToSquared(pos) > (Math.max(e.radius, 0.46) + 0.52) ** 2)) break;
      }
      const shapeType = types[asteroidCount % 3];
      const dims =
        shapeType === 'sphere' ? [0.22 + random() * 0.24] :
        shapeType === 'box' ? [0.42, 0.42, 0.42] :
        [0.18, 0.26];

      const entry = bridge.createDynamicActor({
        type: shapeType,
        dims,
        pos: pos.toArray(),
        rotEuler: [random() * 3, random() * 3, random() * 3],
        color: PALETTE[asteroidCount % PALETTE.length],
        density: 1.8,
        material: bridge.cradleMaterial,
        linearDamping: 0.005,
        angularDamping: 0.02,
        roughness: 0.25,
        metalness: 0.45,
        label: `Orbit_${++asteroidCount}`,
      });

      // Tangential circular orbital velocity v = sqrt(GM / r)
      const speed = Math.sqrt(Math.max(0, gm) / pos.distanceTo(center)) * (0.9 + random() * 0.2);
      const tx = -Math.sin(angle) * speed;
      const tz = Math.cos(angle) * speed;
      const ty = (random() - 0.5) * 0.6;
      entry.actor.setLinearVelocity(bridge.scratchVec(tx, ty, tz), true);
    }
  }

  spawnOrbitingBodies(55);

  camera.position.set(12.1, 13.8, 14.9);
  controls.target.copy(center);
  controls.update();

  return {
    id: 'orbital',
    signal: {
      key: 'first_orbit_radius_m', label: ['首颗轨道半径', 'Body 1 radius'], unit: 'm',
      value: () => bridge.dynamicEntries[0].mesh.position.distanceTo(center),
    },
    preferredGravityY: 0,
    setOrbitalGM(val) {
      gm = val;
    },
    injectAsteroids() {
      spawnOrbitingBodies(5);
    },
    onBeforeStep() {
      for (const entry of bridge.dynamicEntries) {
        const p = entry.actor.getGlobalPose().get_p();
        const dx = center.x - p.get_x();
        const dy = center.y - p.get_y();
        const dz = center.z - p.get_z();
        const r2 = dx * dx + dy * dy + dz * dz;
        const r = Math.sqrt(r2);
        if (r < 0.05) continue;
        const softR2 = Math.max(r2, 2.2);
        const forceMag = (gm * entry.actor.getMass()) / softR2;
        entry.actor.addForce(
          bridge.scratchVec((dx / r) * forceMag, (dy / r) * forceMag, (dz / r) * forceMag),
          P.PxForceModeEnum.eFORCE,
          true
        );
      }
    },
  };
}
