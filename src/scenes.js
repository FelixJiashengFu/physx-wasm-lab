import * as THREE from 'three';
import { micro } from './scales/micro.js';
import { bench } from './scales/bench.js';
import { engineering } from './scales/engineering.js';
import { celestial } from './scales/celestial.js';
import { profileFor } from './scales/profiles.js';

import { sharedTrials, buildTrial } from './measurement-link.js';
import { buildShips } from './large/ships.js';
import { buildSluice } from './large/sluice.js';
import { buildSuspension } from './large/bridge.js';
import { buildRover } from './large/rover.js';
import { buildFabric } from './large/fabric.js';
import { buildSpectrometer } from './large/spectrometer.js';
import { buildDiffraction } from './large/diffraction.js';
import { buildCompression } from './large/compression.js';
import { buildGyroscopes } from './large/gyroscopes.js';
import { buildParachutes } from './large/parachutes.js';
import { buildDomains } from './large/domains.js';
import { buildStackScene } from './tower.js';
import { buildExperiment } from './experiments.js';

const scaleBuilders = { ...micro, ...bench, ...engineering, ...celestial };

export const PALETTE = [0x1c60ff, 0xff7815, 0x49b7ff, 0xdae9ff, 0x7847ec, 0x0abfaf];

/**
 * Builds one of the PhysX 5.12.0 interactive scenes.
 * Returns a scene context object with optional hooks:
 *   onBeforeStep(dt, simTime), onAfterSync(), setArticulationPD(k, d),
 *   reSwing(), setWreckMass(m), releaseCradle(n), injectAsteroids()
 */
export function buildScene(sceneId, bridge, camera, controls, options = {}) {
  bridge.clearScene();
  const profile = profileFor(sceneId);
  bridge.enableFloor(profile?.mode !== 'celestial');
  if (profile) {
    const ctx = scaleBuilders[sceneId](bridge, camera, controls, options);
    ctx.profile = profile;
    return ctx;
  }


  if (sceneId === 'spectrometer') return buildSpectrometer(bridge, camera, controls, options);
  if (sceneId === 'diffraction') return buildDiffraction(bridge, camera, controls, options);
  if (sceneId === 'compression') return buildCompression(bridge, camera, controls, options);
  if (sceneId === 'gyroscopes') return buildGyroscopes(bridge, camera, controls, options);
  if (sceneId === 'parachutes') return buildParachutes(bridge, camera, controls, options);
  if (sceneId === 'domains') return buildDomains(bridge, camera, controls, options);
  if (sharedTrials.includes(sceneId)) return buildTrial(sceneId, bridge, camera, controls, options.trial);
  if (sceneId === 'ships') return buildShips(bridge, camera, controls, options);
  if (sceneId === 'suspension') return buildSuspension(bridge, camera, controls, options);
  if (sceneId === 'sluice') return buildSluice(bridge, camera, controls, options);
  if (sceneId === 'fabric') return buildFabric(bridge, camera, controls, options);
  if (sceneId === 'rover') return buildRover(bridge, camera, controls, options);
  if (sceneId === 'stack') return buildStackScene(bridge, camera, controls, options);
  if (sceneId === 'articulation') return buildArticulationScene(bridge, camera, controls, options);
  if (sceneId === 'wrecking') return buildWreckingCitadelScene(bridge, camera, controls, options);
  if (sceneId === 'cradle') return buildNewtonsCradleScene(bridge, camera, controls, options);
  if (sceneId === 'pachinko') return buildKinematicPachinkoScene(bridge, camera, controls);
  if (sceneId === 'orbital') return buildOrbitalWellScene(bridge, camera, controls, options);

  return buildExperiment(sceneId, bridge, camera, controls, options);
}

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
        new THREE.BoxGeometry(1.7, 0.7, 1.7),
        new THREE.MeshStandardMaterial({ color: 0x283546, roughness: 0.45, metalness: 0.55 }),
      ),
      'Arm_Base',
    );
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
        new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.35, metalness: 0.65 }),
      ),
      'Arm_Turret',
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
      new THREE.BoxGeometry(0.48, 2.2, 0.48),
      new THREE.MeshStandardMaterial({ color: 0x195aff, roughness: 0.28, metalness: 0.48 }),
    );
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 0.6, 20),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.7 }),
    );
    hub.rotation.x = Math.PI / 2;
    hub.position.y = -1.05;
    mesh.add(hub);
    registerLink(upperLink, mesh, 'Arm_Upper');
  }
  const j2 = upperLink.getInboundJoint();
  j2.setParentPose(bridge.scratchPose(0, 0.35, 0));
  j2.setChildPose(bridge.scratchPose(0, -1.05, 0));
  j2.setJointType(P.PxArticulationJointTypeEnum.eREVOLUTE);
  j2.setMotion(P.PxArticulationAxisEnum.eSWING2, P.PxArticulationMotionEnum.eLIMITED);

  // Link 3: Forearm (J3 Pitch around Z)
  const foreLink = art.createLink(upperLink, bridge.scratchPose(0, 4.45, 0));
  {
    const g = new P.PxBoxGeometry(0.2, 0.95, 0.2);
    const s = bridge.physics.createShape(g, bridge.defaultMaterial, true, bridge.sharedShapeFlags);
    s.setSimulationFilterData(bridge.sharedFilterData);
    foreLink.attachShape(s);
    P.PxRigidBodyExt.prototype.updateMassAndInertia(foreLink, 3.2);
    s.release();
    P.destroy(g);
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.4, 1.9, 0.4),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.28, metalness: 0.52 }),
    );
    const elbow = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.28, 0.54, 20),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.7 }),
    );
    elbow.rotation.x = Math.PI / 2;
    elbow.position.y = -0.9;
    mesh.add(elbow);
    registerLink(foreLink, mesh, 'Arm_Forearm');
  }
  const j3 = foreLink.getInboundJoint();
  j3.setParentPose(bridge.scratchPose(0, 1.05, 0));
  j3.setChildPose(bridge.scratchPose(0, -0.9, 0));
  j3.setJointType(P.PxArticulationJointTypeEnum.eREVOLUTE);
  j3.setMotion(P.PxArticulationAxisEnum.eSWING2, P.PxArticulationMotionEnum.eLIMITED);

  // Link 4: Wrist + Twin-Prong End Effector (J4 Pitch around Z)
  const wristLink = art.createLink(foreLink, bridge.scratchPose(0, 5.75, 0));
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
      new THREE.BoxGeometry(0.36, 0.56, 0.72),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25, metalness: 0.72 }),
    );
    for (const zOff of [-0.24, 0.24]) {
      const prongMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.68, 0.2),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.22, metalness: 0.85 }),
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
    {
      joint: j1,
      axis: P.PxArticulationAxisEnum.eSWING1,
      name: 'J1 Yaw',
      low: -Math.PI,
      high: Math.PI,
      maxEff: 2800,
      scale: 1.0,
      targetRad: 0,
    },
    {
      joint: j2,
      axis: P.PxArticulationAxisEnum.eSWING2,
      name: 'J2 Shoulder',
      low: -1.25,
      high: 1.25,
      maxEff: 3200,
      scale: 1.15,
      targetRad: -0.45,
    },
    {
      joint: j3,
      axis: P.PxArticulationAxisEnum.eSWING2,
      name: 'J3 Elbow',
      low: -2.1,
      high: 2.1,
      maxEff: 2400,
      scale: 0.9,
      targetRad: 0.95,
    },
    {
      joint: j4,
      axis: P.PxArticulationAxisEnum.eSWING2,
      name: 'J4 Wrist',
      low: -1.8,
      high: 1.8,
      maxEff: 1400,
      scale: 0.65,
      targetRad: 0.35,
    },
  ];

  function applyJointParams(stiffness, damping) {
    for (const jm of joints) {
      const lim = new P.PxArticulationLimit(jm.low, jm.high);
      const env = new P.PxPerformanceEnvelope(jm.maxEff, 20, 0, 0);
      const drv = new P.PxArticulationDrive(
        stiffness * jm.scale,
        damping * jm.scale,
        env,
        P.PxArticulationDriveTypeEnum.eFORCE,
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

  camera.position.set(7.2, 6.4, 10.1);
  controls.target.set(0, 2.3, 0);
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
  const anchorPos = [-2.0, 8.8, 0];

  // Steel crane frame
  bridge.createStaticBox([1.5, 0.45, 1.5], anchorPos, [0, 0, 0], 0x334155, { metalness: 0.65 });
  bridge.createStaticBox([0.42, 8.8, 0.42], [-5.4, 4.4, -1.5], [0, 0, 0], 0x243140, { metalness: 0.55 });
  bridge.createStaticBox([4.4, 0.36, 0.36], [-3.4, 8.8, -1.5], [0, 0, 0], 0x243140, { metalness: 0.55 });

  bridge.createStaticBox([0.36, 0.36, 1.65], [-2, 8.8, -0.8], [0, 0, 0], 0x243140);

  // Static suspension anchor
  const aGeom = new P.PxSphereGeometry(0.24);
  const aShape = bridge.physics.createShape(aGeom, bridge.defaultMaterial, true, bridge.sharedShapeFlags);
  aShape.setSimulationFilterData(bridge.sharedFilterData);
  const anchorActor = bridge.physics.createRigidStatic(bridge.scratchPose(anchorPos[0], anchorPos[1] - 0.28, 0));
  anchorActor.attachShape(aShape);
  bridge.pxScene.addActor(anchorActor);
  aShape.release();
  P.destroy(aGeom);
  bridge.staticSceneActors.push(anchorActor);

  // 6-Link spherical chain raised back at -56°
  const chainCount = 6;
  const segLen = 0.96;
  const angle = -0.98;
  const dirX = Math.sin(angle);
  const dirY = -Math.cos(angle);
  let prevActor = anchorActor;
  let prevLocal = [dirX * 0.24, dirY * 0.24, 0];

  for (let i = 0; i < chainCount; i++) {
    const d = 0.24 + (i + 0.5) * segLen;
    const px = anchorPos[0] + dirX * d;
    const py = anchorPos[1] - 0.28 + dirY * d;
    const rotZ = Math.atan2(dirY, dirX);
    const link = bridge.createDynamicActor({
      type: 'capsule',
      dims: [0.11, segLen * 0.44],
      pos: [px, py, 0],
      rotEuler: [0, 0, rotZ],
      color: 0x94a3b8,
      mass: 4.0, // keep the mass ratio tractable for the PGS chain
      metalness: 0.82,
      roughness: 0.25,
      label: `Chain_${i + 1}`,
    });
    bridge.setIterationFloor(link, 16, 4);

    bridge.tmpLocalPose0.set_p(bridge.scratchVec(prevLocal[0], prevLocal[1], prevLocal[2]));
    // The first cone is centered on world down, subsequent cones follow the previous link.
    bridge.tmpLocalPose0.set_q(
      i === 0 ? bridge.scratchQuat(0, 0, -Math.SQRT1_2, Math.SQRT1_2) : bridge.scratchQuat(0, 0, 0, 1),
    );
    bridge.tmpLocalPose1.set_p(bridge.scratchVec(-segLen * 0.5, 0, 0));
    bridge.tmpLocalPose1.set_q(bridge.scratchQuat(0, 0, 0, 1));
    const joint = P.SphericalJointCreate(
      bridge.physics,
      prevActor,
      bridge.tmpLocalPose0,
      link.actor,
      bridge.tmpLocalPose1,
    );
    const cone = new P.PxJointLimitCone(Math.PI * 0.42, Math.PI * 0.42);
    joint.setLimitCone(cone);
    joint.setSphericalJointFlag(P.PxSphericalJointFlagEnum.eLIMIT_ENABLED, true);
    P.destroy(cone);
    bridge.sceneJoints.push(joint);

    prevActor = link.actor;
    prevLocal = [segLen * 0.5, 0, 0];
  }

  // Heavy steel wrecking sphere
  const ballDist = 0.24 + chainCount * segLen + 1.02;
  const ballEntry = bridge.createDynamicActor({
    type: 'sphere',
    dims: [1.02],
    pos: [anchorPos[0] + dirX * ballDist, anchorPos[1] - 0.28 + dirY * ballDist, 0],
    color: 0xf59e0b,
    rotEuler: [0, 0, Math.atan2(dirY, dirX)],
    mass: ballMass,
    material: bridge.heavyMaterial,
    metalness: 0.88,
    roughness: 0.18,
    label: 'WreckingBall',
  });
  bridge.setIterationFloor(ballEntry, 16, 4);

  bridge.tmpLocalPose0.set_p(bridge.scratchVec(prevLocal[0], prevLocal[1], prevLocal[2]));
  bridge.tmpLocalPose0.set_q(bridge.scratchQuat(0, 0, 0, 1));
  bridge.tmpLocalPose1.set_p(bridge.scratchVec(-1.02, 0, 0));
  bridge.tmpLocalPose1.set_q(bridge.scratchQuat(0, 0, 0, 1));
  bridge.sceneJoints.push(
    P.SphericalJointCreate(
      bridge.physics,
      prevActor,
      bridge.tmpLocalPose0,
      ballEntry.actor,
      bridge.tmpLocalPose1,
    ),
  );

  // 3-Tier Pillared Masonry Citadel at X = +1.3
  const cx = 1.3;
  let bIdx = 0;
  const tiers = [
    { baseY: 0.0, pillarH: 1.55, cols: [-2.1, -0.7, 0.7, 2.1], beamLen: 5.1, colorP: 0x5e94ff, colorB: 0x244ec8 },
    { baseY: 1.9, pillarH: 1.45, cols: [-1.4, 0.0, 1.4], beamLen: 3.7, colorP: 0xdfeaff, colorB: 0x5e94ff },
    { baseY: 3.7, pillarH: 1.35, cols: [-0.7, 0.7], beamLen: 2.3, colorP: 0xf59e0b, colorB: 0xdfeaff },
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

  // Crown parapet blocks on top
  for (let i = -2; i <= 2; i++) {
    bridge.createDynamicActor({
      type: 'box',
      dims: [1.52, 0.52, 0.42],
      pos: [cx, 5.66, i * 0.52],
      color: 0xfbbf24,
      density: 1.2,
      label: `Parapet_${++bIdx}`,
    });
  }

  camera.position.set(6.1, 7.6, 19.1);
  controls.target.set(-1.6, 4.0, 0);
  controls.update();

  return {
    id: 'wrecking',
    reSwing() {
      const m = ballEntry.actor.getMass();
      ballEntry.actor.addForce(bridge.scratchVec(-17 * m, 11 * m, 0), P.PxForceModeEnum.eIMPULSE, true);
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
  const spacing = radius * 2 + 0.004;
  const pivotY = 5.8;
  const wireLen = 3.8;
  const liftAngle = 0.92; // ~53 deg

  // Sleek metallic frame (two arched side pillars + top twin rails)
  bridge.createStaticBox([6.4, 0.24, 2.4], [0, 0.12, 0], [0, 0, 0], 0x1e293b, {
    metalness: 0.55,
    roughness: 0.4,
  });
  for (const xSide of [-2.9, 2.9]) {
    for (const zSide of [-0.95, 0.95]) {
      bridge.createStaticBox([0.16, 5.8, 0.16], [xSide, 2.95, zSide], [0, 0, 0], 0x334155, {
        metalness: 0.72,
        roughness: 0.3,
      });
    }
    bridge.createStaticBox([0.18, 0.18, 2.08], [xSide, pivotY, 0], [0, 0, 0], 0x475569, {
      metalness: 0.75,
      roughness: 0.28,
    });
  }
  for (const z of [-0.85, 0.85]) {
    bridge.createStaticBox([6.0, 0.13, 0.13], [0, pivotY, z], [0, 0, 0], 0x536482);
  }
  const topBar = bridge.createStaticBox([6.0, 0.18, 0.2], [0, pivotY, 0], [0, 0, 0], 0x475569, {
    metalness: 0.8,
    roughness: 0.25,
  });

  // Quaternion rotating joint local X-axis to world Z-axis so spheres swing cleanly in XY plane
  const zAxisQuat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 2);

  // Visual twin V-wires updated each frame
  const wireLineGeo = new THREE.BufferGeometry();
  const wirePositions = new Float32Array(ballCount * 2 * 2 * 3); // 2 wires/ball * 2 verts * 3 floats
  wireLineGeo.setAttribute('position', new THREE.BufferAttribute(wirePositions, 3));
  const wireMesh = new THREE.LineSegments(
    wireLineGeo,
    new THREE.LineBasicMaterial({ color: 0x294575, transparent: true, opacity: 0.91 }),
  );
  wireMesh.frustumCulled = false;
  bridge.simGroup.add(wireMesh);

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
      color: isLifted ? 0xff780a : 0xdbe7f3,
      mass: 2.0,
      material: bridge.cradleMaterial,
      roughness: 0.08,
      metalness: 0.96,
      linearDamping: 0.002,
      angularDamping: 0.002,
      label: `SteelBall_${i + 1}`,
    });
    bridge.setIterationFloor(entry, 20, 6);
    balls.push({ entry, xPivot });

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
      bridge.tmpLocalPose1,
    );
    bridge.sceneJoints.push(revJoint);
  }

  function updateWires() {
    for (let i = 0; i < balls.length; i++) {
      const { entry, xPivot } = balls[i];
      const pos = entry.mesh.position;
      const base = i * 12;
      // Wire A: front rail -> ball top
      wirePositions[base] = xPivot;
      wirePositions[base + 1] = pivotY;
      wirePositions[base + 2] = 0.85;
      wirePositions[base + 3] = pos.x;
      wirePositions[base + 4] = pos.y + radius * 0.72;
      wirePositions[base + 5] = pos.z;
      // Wire B: back rail -> ball top
      wirePositions[base + 6] = xPivot;
      wirePositions[base + 7] = pivotY;
      wirePositions[base + 8] = -0.85;
      wirePositions[base + 9] = pos.x;
      wirePositions[base + 10] = pos.y + radius * 0.72;
      wirePositions[base + 11] = pos.z;
    }
    wireLineGeo.attributes.position.needsUpdate = true;
  }

  updateWires();
  camera.position.set(3.9, 5.4, 13.5);
  controls.target.set(0, 2.9, 0);
  controls.update();

  return {
    id: 'cradle',
    onAfterSync: updateWires,
    onReplay: updateWires,
  };
}

// ---------------------------------------------------------------------------
// 5. Kinematic Spinners & Mixed-Shape Pachinko Chute (65 mixed bodies)
// ---------------------------------------------------------------------------
function buildKinematicPachinkoScene(bridge, camera, controls) {
  // Leave the center open for mixed bodies to fall through to the paddles.
  bridge.createStaticBox([6.6, 0.34, 5.6], [-5.15, 4.45, 0], [0, 0, -0.36], 0x223244);
  bridge.createStaticBox([6.6, 0.34, 5.6], [5.15, 4.45, 0], [0, 0, 0.36], 0x223244);
  bridge.createStaticBox([17.0, 1.7, 0.35], [0, 0.85, -3.2], [0, 0, 0], 0x1a2634);
  bridge.createStaticBox([17.0, 1.7, 0.35], [0, 0.85, 3.2], [0, 0, 0], 0x7389ab, { opacity: 0.22 });
  bridge.createStaticBox([0.35, 1.7, 6.6], [-8.4, 0.85, 0], [0, 0, 0], 0x1a2634);
  bridge.createStaticBox([0.35, 1.7, 6.6], [8.4, 0.85, 0], [0, 0, 0], 0x1a2634);

  // Staggered pachinko pegs above the center basin
  for (let row = 0; row < 2; row++) {
    for (let col = -2; col <= 2; col++) {
      const px = col * 1.65 + (row % 2 === 1 ? 0.82 : 0);
      const py = 5.4 + row * 1.45;
      bridge.createStaticCylinderPeg(0.18, 4.8, [px, py, 0], [0, Math.PI / 2, 0], 0x475569);
    }
  }

  // Twin counter-rotating Kinematic Motor Paddles at basin bottom
  let speed = 2.1,
    phase = 0;
  const makePaddle = (xPos, dirSign, colorHex) => {
    bridge.createKinematicBox([2.8, 0.32, 4.4], [xPos, 1.55, 0], colorHex, (t, actor) => {
      const angle = phase * dirSign;
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), angle);
      actor.setKinematicTarget(bridge.scratchPose(xPos, 1.55, 0, q.x, q.y, q.z, q.w));
    });
  };
  makePaddle(-1.68, 1, 0x195aff);
  makePaddle(1.68, -1, 0x38bdf8);

  // 65 mixed Box / Sphere / Capsule bodies tumbling through pegs & paddles
  const types = ['box', 'sphere', 'capsule'];
  for (let i = 0; i < 65; i++) {
    const shapeType = types[i % 3];
    const x = ((i * 1.37) % 10.4) - 5.2;
    const y = 7.6 + Math.floor(i / 6) * 0.86;
    const z = ((i % 5) - 2) * 0.9;
    const dims = shapeType === 'box' ? [0.62, 0.62, 0.62] : shapeType === 'sphere' ? [0.35] : [0.22, 0.34];

    bridge.createDynamicActor({
      type: shapeType,
      dims,
      pos: [x, y, z],
      rotEuler: [i * 0.4, i * 0.7, i * 0.25],
      color: PALETTE[i % PALETTE.length],
      density: 1.9,
      roughness: 0.28,
      metalness: 0.25,
      label: `${shapeType}_${i + 1}`,
    });
  }

  camera.position.set(4.7, 12.8, 28.5);
  controls.target.set(0, 7.6, 0);
  controls.update();

  return {
    id: 'pachinko',
    onBeforeStep(dt) {
      phase += speed * dt;
    },
    controls: [
      {
        label: ['拨片转速', 'Paddle speed'],
        min: -6,
        max: 6,
        step: 0.1,
        value: speed,
        unit: ' rad/s',
        onInput(value) {
          speed = value;
        },
      },
    ],
  };
}

// ---------------------------------------------------------------------------
// 6. Zero-G Orbital Gravity Well (Microgravity + Central Attractor Force)
// ---------------------------------------------------------------------------
function buildOrbitalWellScene(bridge, camera, controls, options) {
  const P = bridge.PhysX;
  const center = new THREE.Vector3(0, 5.2, 0);
  let gm = options.orbitalGM ?? 52;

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
    }),
  );
  coreMesh.position.copy(center);
  bridge.simGroup.add(coreMesh);

  for (const r of [3.5, 6.2, 9.0]) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(r - 0.025, r + 0.025, 80),
      new THREE.MeshBasicMaterial({ color: 0x2863fc, transparent: true, opacity: 0.5, side: THREE.DoubleSide }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.copy(center);
    bridge.simGroup.add(ring);
  }

  const random = options.random ?? Math.random;
  let asteroidCount = 0;
  function spawnOrbitingBodies(n) {
    const types = ['sphere', 'box', 'capsule'];
    for (let i = 0; i < n; i++) {
      const angle = random() * Math.PI * 2;
      const radius = 2.6 + random() * 6.8;
      const incl = (random() - 0.5) * 1.9;
      const px = center.x + Math.cos(angle) * radius;
      const py = center.y + incl;
      const pz = center.z + Math.sin(angle) * radius;
      const shapeType = types[asteroidCount % 3];
      const dims =
        shapeType === 'sphere'
          ? [0.22 + random() * 0.24]
          : shapeType === 'box'
            ? [0.42, 0.42, 0.42]
            : [0.18, 0.26];

      const entry = bridge.createDynamicActor({
        type: shapeType,
        dims,
        pos: [px, py, pz],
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
      const speed = Math.sqrt(Math.max(5, gm) / radius) * (0.9 + random() * 0.2);
      const tx = -Math.sin(angle) * speed;
      const tz = Math.cos(angle) * speed;
      const ty = (random() - 0.5) * 0.6;
      entry.actor.setLinearVelocity(bridge.scratchVec(tx, ty, tz), true);
    }
  }

  spawnOrbitingBodies(55);

  camera.position.set(15.4, 14.1, 18.3);
  controls.target.copy(center);
  controls.update();

  return {
    id: 'orbital',
    preferredGravityY: 0,
    potentialPerKg({ x, y, z }) {
      const r = Math.hypot(x - center.x, y - center.y, z - center.z);
      const r0 = Math.sqrt(2.2);
      return r >= r0 ? -gm / r : (gm * (r - 2 * r0)) / (r0 * r0);
    },
    setOrbitalGM(val) {
      gm = val;
    },
    injectAsteroids() {
      if (bridge.dynamicEntries.length <= 295) spawnOrbitingBodies(5);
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
          true,
        );
      }
    },
  };
}
