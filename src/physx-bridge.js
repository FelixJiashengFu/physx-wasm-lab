import * as THREE from 'three';
import PhysXModule from 'physx-js-webidl';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

function disposeTree(object) {
  object.traverse(node => {
    if (node.isInstancedMesh) node.dispose();
    node.geometry?.dispose();
    if (Array.isArray(node.material)) node.material.forEach(m => m.dispose());
    else node.material?.dispose();
  });
}

export class PhysXBridge {
  constructor(threeScene, simGroup) {
    this.threeScene = threeScene;
    this.simGroup = simGroup;

    this.PhysX = null;
    this.versionString = '';
    this.foundation = null;
    this.physics = null;
    this.pxScene = null;
    this.tolerances = null;

    this.solverType = 'TGS'; // 'TGS' | 'PGS'
    this.solverPosIters = 10;
    this.solverVelIters = 3;

    this.defaultMaterial = null;
    this.heavyMaterial = null;
    this.cradleMaterial = null;
    this.sharedShapeFlags = null;
    this.sharedFilterData = null;

    this.groundActor = null;

    // Tracked entities for current scene
    this.dynamicEntries = [];     // { actor, ptr, mesh, baseColor, sleepColor, label, isProjectile, isKinematic, radius }
    this.kinematicEntries = [];   // { actor, mesh, update(timeSec) }
    this.staticSceneActors = [];  // PxRigidStatic[]
    this.sceneJoints = [];        // PxJoint[]
    this.sceneArticulations = []; // { art, links: [{ link, mesh, ptr, label }], joints: [...] }
    this.projectiles = [];
    this.actorByPtr = new Map();  // ptr -> { actor, mesh, label, isArticulationLink, entry }

    // Scratch reusable WASM objects
    this.tmpVec = null;
    this.tmpVec2 = null;
    this.tmpQuat = null;
    this.tmpPose = null;
    this.tmpLocalPose0 = null;
    this.tmpLocalPose1 = null;
    this.rayOrigin = null;
    this.rayDir = null;
    this.rayBuffer = null;
    this.rayHitFlags = null;
    this.rayFilterData = null;

    // Debug render buffer mesh
    this.MAX_DEBUG_LINES = 26000;
    this.debugPositions = new Float32Array(this.MAX_DEBUG_LINES * 6);
    this.debugColors = new Float32Array(this.MAX_DEBUG_LINES * 6);
    this.debugGeo = new THREE.BufferGeometry();
    this.debugGeo.setAttribute('position', new THREE.BufferAttribute(this.debugPositions, 3));
    this.debugGeo.setAttribute('color', new THREE.BufferAttribute(this.debugColors, 3));
    this.debugGeo.setDrawRange(0, 0);
    this.debugLineSegments = new THREE.LineSegments(
      this.debugGeo,
      new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9 })
    );
    this.debugLineSegments.frustumCulled = false;
    this.debugLineSegments.visible = false;
    this.threeScene.add(this.debugLineSegments);

    this.debugColorsMap = {};
    this.debugEnabled = false;
    this.gravityY = -9.81;
  }

  async init() {
    this.PhysX = await PhysXModule();
    const P = this.PhysX;

    const version = P.PHYSICS_VERSION;
    const major = (version >> 24) & 0xff;
    const minor = (version >> 16) & 0xff;
    const patch = (version >> 8) & 0xff;
    this.versionString = `${major}.${minor}.${patch}`;

    const allocator = new P.PxDefaultAllocator();
    const errorCb = new P.PxDefaultErrorCallback();
    this.foundation = P.CreateFoundation(version, allocator, errorCb);
    this.tolerances = new P.PxTolerancesScale();
    this.physics = P.CreatePhysics(version, this.foundation, this.tolerances);
    P.InitExtensions(this.physics);

    this.defaultMaterial = this.physics.createMaterial(0.55, 0.55 * 0.85, 0.35);
    this.heavyMaterial = this.physics.createMaterial(0.42, 0.38, 0.25);
    this.cradleMaterial = this.physics.createMaterial(0.008, 0.008, 0.988);

    this.sharedShapeFlags = new P.PxShapeFlags(
      P.PxShapeFlagEnum.eSCENE_QUERY_SHAPE |
      P.PxShapeFlagEnum.eSIMULATION_SHAPE |
      P.PxShapeFlagEnum.eVISUALIZATION
    );
    this.sharedFilterData = new P.PxFilterData(1, 1, 0, 0);

    // Scratch WASM structs
    this.tmpVec = new P.PxVec3(0, 0, 0);
    this.tmpVec2 = new P.PxVec3(0, 0, 0);
    this.tmpQuat = new P.PxQuat(0, 0, 0, 1);
    this.tmpPose = new P.PxTransform(P.PxIDENTITYEnum.PxIdentity);
    this.tmpLocalPose0 = new P.PxTransform(P.PxIDENTITYEnum.PxIdentity);
    this.tmpLocalPose1 = new P.PxTransform(P.PxIDENTITYEnum.PxIdentity);
    this.rayOrigin = new P.PxVec3(0, 0, 0);
    this.rayDir = new P.PxVec3(0, 0, -1);
    this.rayBuffer = new P.PxRaycastResult();
    this.rayHitFlags = new P.PxHitFlags(P.PxHitFlagEnum.eDEFAULT);
    const qFlags = new P.PxQueryFlags(P.PxQueryFlagEnum.eDYNAMIC | P.PxQueryFlagEnum.eSTATIC);
    this.rayFilterData = new P.PxQueryFilterData(qFlags);
    P.destroy(qFlags);

    this.debugColorsMap = {
      [P.PxDebugColorEnum.eARGB_BLACK]:     [0.15, 0.18, 0.22],
      [P.PxDebugColorEnum.eARGB_RED]:       [0.98, 0.35, 0.42],
      [P.PxDebugColorEnum.eARGB_GREEN]:     [0.46, 0.85, 0.15],
      [P.PxDebugColorEnum.eARGB_BLUE]:      [0.22, 0.68, 0.98],
      [P.PxDebugColorEnum.eARGB_YELLOW]:    [0.98, 0.78, 0.18],
      [P.PxDebugColorEnum.eARGB_MAGENTA]:   [0.86, 0.38, 0.96],
      [P.PxDebugColorEnum.eARGB_CYAN]:      [0.18, 0.86, 0.92],
      [P.PxDebugColorEnum.eARGB_WHITE]:     [0.92, 0.95, 0.98],
      [P.PxDebugColorEnum.eARGB_GREY]:      [0.52, 0.58, 0.65],
      [P.PxDebugColorEnum.eARGB_DARKRED]:   [0.65, 0.2,  0.25],
      [P.PxDebugColorEnum.eARGB_DARKGREEN]: [0.25, 0.55, 0.15],
      [P.PxDebugColorEnum.eARGB_DARKBLUE]:  [0.18, 0.35, 0.65],
    };

    this._createPxScene();
  }

  _createPxScene() {
    const P = this.PhysX;
    if (this.pxScene) {
      if (this.groundActor) {
        this.pxScene.removeActor(this.groundActor);
        this.groundActor.release();
        this.groundActor = null;
      }
      this.pxScene.release();
      this.pxScene = null;
    }

    const desc = new P.PxSceneDesc(this.tolerances);
    this.tmpVec.set_x(0);
    this.tmpVec.set_y(this.gravityY);
    this.tmpVec.set_z(0);
    desc.set_gravity(this.tmpVec);
    this.dispatcher ??= P.DefaultCpuDispatcherCreate(0);
    desc.set_cpuDispatcher(this.dispatcher);
    desc.set_filterShader(P.DefaultFilterShader());
    desc.set_solverType(
      this.solverType === 'PGS' ? P.PxSolverTypeEnum.ePGS : P.PxSolverTypeEnum.eTGS
    );
    this.pxScene = this.physics.createScene(desc);
    P.destroy(desc);

    // Permanent ground slab
    const gGeom = new P.PxBoxGeometry(36, 0.5, 36);
    const gShape = this.physics.createShape(gGeom, this.defaultMaterial, true, this.sharedShapeFlags);
    gShape.setSimulationFilterData(this.sharedFilterData);
    this.groundActor = this.physics.createRigidStatic(this.scratchPose(0, -0.5, 0));
    this.groundActor.attachShape(gShape);
    this.pxScene.addActor(this.groundActor);
    gShape.release();
    P.destroy(gGeom);

    this.setDebugVisualization(this.debugEnabled);
  }

  rebuildWithSolver(solverType) {
    this.solverType = solverType === 'PGS' ? 'PGS' : 'TGS';
    this.clearScene();
    this._createPxScene();
  }

  setGravityY(g) {
    this.gravityY = g;
    this.tmpVec.set_x(0);
    this.tmpVec.set_y(g);
    this.tmpVec.set_z(0);
    this.pxScene.setGravity(this.tmpVec);
    for (const e of this.dynamicEntries) {
      if (!e.isKinematic) e.actor.wakeUp();
    }
  }

  setMaterialParams({ restitution, friction }) {
    if (restitution !== undefined) {
      this.defaultMaterial.setRestitution(restitution);
    }
    if (friction !== undefined) {
      this.defaultMaterial.setStaticFriction(friction);
      this.defaultMaterial.setDynamicFriction(friction * 0.85);
    }
  }

  // Stiff chains and the cradle need minimum iterations even after a live edit.
  setIterationFloor(entry, pos, vel) {
    entry.minimum = { pos, vel };
    entry.actor.setSolverIterationCounts(Math.max(pos, this.solverPosIters), Math.max(vel, this.solverVelIters));
  }

  setSolverIterations(posIters, velIters = 2) {
    this.solverPosIters = posIters;
    this.solverVelIters = velIters;
    for (const e of this.dynamicEntries) {
      const { pos, vel } = e.minimum || { pos: 0, vel: 0 };
      e.actor.setSolverIterationCounts(Math.max(pos, posIters), Math.max(vel, velIters));
    }
    for (const a of this.sceneArticulations) {
      a.art.setSolverIterationCounts(Math.max(16, posIters), Math.max(4, velIters));
    }
  }

  setDebugVisualization(enabled) {
    this.debugEnabled = enabled;
    const P = this.PhysX;
    const s = enabled ? 1 : 0;
    this.pxScene.setVisualizationParameter(P.PxVisualizationParameterEnum.eSCALE, s);
    this.pxScene.setVisualizationParameter(P.PxVisualizationParameterEnum.eCOLLISION_SHAPES, s);
    this.pxScene.setVisualizationParameter(P.PxVisualizationParameterEnum.eCONTACT_NORMAL, s);
    this.pxScene.setVisualizationParameter(P.PxVisualizationParameterEnum.eBODY_LIN_VELOCITY, enabled ? 0.35 : 0);
    this.pxScene.setVisualizationParameter(P.PxVisualizationParameterEnum.eACTOR_AXES, enabled ? 0.5 : 0);
    this.debugLineSegments.visible = enabled;
  }

  scratchVec(x, y, z) {
    this.tmpVec.set_x(x);
    this.tmpVec.set_y(y);
    this.tmpVec.set_z(z);
    return this.tmpVec;
  }

  scratchQuat(x, y, z, w) {
    this.tmpQuat.set_x(x);
    this.tmpQuat.set_y(y);
    this.tmpQuat.set_z(z);
    this.tmpQuat.set_w(w);
    return this.tmpQuat;
  }

  scratchPose(x, y, z, qx = 0, qy = 0, qz = 0, qw = 1) {
    this.tmpVec.set_x(x);
    this.tmpVec.set_y(y);
    this.tmpVec.set_z(z);
    this.tmpQuat.set_x(qx);
    this.tmpQuat.set_y(qy);
    this.tmpQuat.set_z(qz);
    this.tmpQuat.set_w(qw);
    this.tmpPose.set_p(this.tmpVec);
    this.tmpPose.set_q(this.tmpQuat);
    return this.tmpPose;
  }

  eulerToQuatArray(rx, ry, rz) {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz));
    return [q.x, q.y, q.z, q.w];
  }

  createStaticBox(size, pos, rotEuler = [0, 0, 0], colorHex = 0x223040, opts = {}) {
    const P = this.PhysX;
    const [qx, qy, qz, qw] = this.eulerToQuatArray(...rotEuler);
    const geom = new P.PxBoxGeometry(size[0] / 2, size[1] / 2, size[2] / 2);
    const shape = this.physics.createShape(geom, opts.material || this.defaultMaterial, true, this.sharedShapeFlags);
    shape.setSimulationFilterData(this.sharedFilterData);
    const actor = this.physics.createRigidStatic(this.scratchPose(pos[0], pos[1], pos[2], qx, qy, qz, qw));
    actor.attachShape(shape);
    this.pxScene.addActor(actor);
    shape.release();
    P.destroy(geom);

    if (!opts.invisible) {
      const mat = new THREE.MeshStandardMaterial({
        color: colorHex,
        roughness: opts.roughness ?? 0.65,
        metalness: opts.metalness ?? 0.25,
        transparent: opts.opacity !== undefined && opts.opacity < 1,
        opacity: opts.opacity ?? 1,
      });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(size[0], size[1], size[2]), mat);
      mesh.position.set(pos[0], pos[1], pos[2]);
      mesh.quaternion.set(qx, qy, qz, qw);
      mesh.castShadow = opts.castShadow ?? true;
      mesh.receiveShadow = true;
      this.simGroup.add(mesh);
    }

    this.staticSceneActors.push(actor);
    return actor;
  }

  createStaticCylinderPeg(radius, length, pos, rotEuler = [Math.PI / 2, 0, 0], colorHex = 0x3b4d63) {
    const P = this.PhysX;
    // Approximate cylinder peg cleanly with capsule aligned on local X, then rotated
    const [qx, qy, qz, qw] = this.eulerToQuatArray(...rotEuler);
    const geom = new P.PxCapsuleGeometry(radius, length * 0.5);
    const shape = this.physics.createShape(geom, this.defaultMaterial, true, this.sharedShapeFlags);
    shape.setSimulationFilterData(this.sharedFilterData);
    const actor = this.physics.createRigidStatic(this.scratchPose(pos[0], pos[1], pos[2], qx, qy, qz, qw));
    actor.attachShape(shape);
    this.pxScene.addActor(actor);
    shape.release();
    P.destroy(geom);

    const meshGeo = new THREE.CapsuleGeometry(radius, length, 8, 16);
    meshGeo.rotateZ(Math.PI / 2);
    const mesh = new THREE.Mesh(
      meshGeo,
      new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.38, metalness: 0.65 })
    );
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.quaternion.set(qx, qy, qz, qw);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.simGroup.add(mesh);
    this.staticSceneActors.push(actor);
    return actor;
  }

  createKinematicBox(size, pos, colorHex = 0x76b900, updateFn) {
    const P = this.PhysX;
    const geom = new P.PxBoxGeometry(size[0] / 2, size[1] / 2, size[2] / 2);
    const shape = this.physics.createShape(geom, this.defaultMaterial, true, this.sharedShapeFlags);
    shape.setSimulationFilterData(this.sharedFilterData);
    const actor = this.physics.createRigidDynamic(this.scratchPose(pos[0], pos[1], pos[2]));
    actor.setRigidBodyFlag(P.PxRigidBodyFlagEnum.eKINEMATIC, true);
    actor.attachShape(shape);
    P.PxRigidBodyExt.prototype.updateMassAndInertia(actor, 5.0);
    this.pxScene.addActor(actor);
    shape.release();
    P.destroy(geom);

    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(size[0], size[1], size[2]),
      new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.28, metalness: 0.6 })
    );
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.simGroup.add(mesh);

    const kEntry = { actor, mesh, update: updateFn, basePos: [...pos] };
    this.kinematicEntries.push(kEntry);
    return kEntry;
  }

  createDynamicActor({
    type = 'box',
    dims = [0.7, 0.7, 0.7],
    pos = [0, 2, 0],
    rotEuler = [0, 0, 0],
    quat = null,
    color = 0x76b900,
    density = 2.0,
    mass = null,
    material = null,
    label = 'Body',
    isProjectile = false,
    roughness = 0.32,
    metalness = 0.22,
    linearDamping = null,
    angularDamping = null,
  }) {
    const P = this.PhysX;
    const [qx, qy, qz, qw] = quat || this.eulerToQuatArray(...rotEuler);
    let pxGeom;
    let threeGeom;
    let radius = 0.5;

    if (type === 'box') {
      pxGeom = new P.PxBoxGeometry(dims[0] / 2, dims[1] / 2, dims[2] / 2);
      threeGeom = new RoundedBoxGeometry(...dims, 1, Math.min(0.034, Math.min(...dims) * 0.08));
      radius = Math.max(dims[0], dims[1], dims[2]) * 0.5;
    } else if (type === 'sphere') {
      pxGeom = new P.PxSphereGeometry(dims[0]);
      threeGeom = new THREE.SphereGeometry(dims[0], 26, 20);
      radius = dims[0];
    } else if (type === 'capsule') {
      const r = dims[0];
      const hh = dims[1];
      pxGeom = new P.PxCapsuleGeometry(r, hh);
      threeGeom = new THREE.CapsuleGeometry(r, hh * 2, 10, 18);
      threeGeom.rotateZ(Math.PI / 2); // Align Three.js Y-capsule to PhysX X-capsule
      radius = r + hh;
    } else {
      throw new Error(`Unsupported geometry type: ${type}`);
    }

    const shape = this.physics.createShape(pxGeom, material || this.defaultMaterial, true, this.sharedShapeFlags);
    shape.setSimulationFilterData(this.sharedFilterData);
    const actor = this.physics.createRigidDynamic(this.scratchPose(pos[0], pos[1], pos[2], qx, qy, qz, qw));
    actor.attachShape(shape);
    actor.setSolverIterationCounts(this.solverPosIters, this.solverVelIters);

    if (mass !== null) {
      P.PxRigidBodyExt.prototype.setMassAndUpdateInertia(actor, mass);
    } else {
      P.PxRigidBodyExt.prototype.updateMassAndInertia(actor, density);
    }

    if (linearDamping !== null) actor.setLinearDamping(linearDamping);
    if (angularDamping !== null) actor.setAngularDamping(angularDamping);

    this.pxScene.addActor(actor);
    shape.release();
    P.destroy(pxGeom);

    const mat = new THREE.MeshStandardMaterial({ color, roughness, metalness });
    const mesh = new THREE.Mesh(threeGeom, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.quaternion.set(qx, qy, qz, qw);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.simGroup.add(mesh);

    const entry = {
      actor,
      ptr: actor.ptr,
      mesh,
      baseColor: new THREE.Color(color),
      sleepColor: new THREE.Color(0x475569),
      label,
      isProjectile,
      isKinematic: false,
      radius,
    };
    this.dynamicEntries.push(entry);
    this.actorByPtr.set(actor.ptr, {
      actor,
      mesh,
      label,
      isArticulationLink: false,
      entry,
    });
    return entry;
  }

  removeDynamicEntry(entry) {
    this.actorByPtr.delete(entry.ptr);
    this.pxScene.removeActor(entry.actor);
    entry.actor.release();
    this.simGroup.remove(entry.mesh);
    disposeTree(entry.mesh);
  }

  clearScene() {
    for (const j of this.sceneJoints) j.release();
    this.sceneJoints = [];

    for (const artEntry of this.sceneArticulations) {
      this.pxScene.removeArticulation(artEntry.art);
      artEntry.art.release();
    }
    this.sceneArticulations = [];

    for (const e of this.dynamicEntries) this.removeDynamicEntry(e);
    this.dynamicEntries = [];
    this.projectiles = [];

    for (const k of this.kinematicEntries) {
      this.pxScene.removeActor(k.actor);
      k.actor.release();
    }
    this.kinematicEntries = [];

    for (const s of this.staticSceneActors) {
      this.pxScene.removeActor(s);
      s.release();
    }
    this.staticSceneActors = [];
    this.actorByPtr.clear();

    while (this.simGroup.children.length > 0) {
      const obj = this.simGroup.children[0];
      this.simGroup.remove(obj);
      disposeTree(obj);
    }
    this.debugGeo.setDrawRange(0, 0);
  }

  raycast(originVec3, dirVec3, maxDistance = 120.0) {
    this.rayOrigin.set_x(originVec3.x);
    this.rayOrigin.set_y(originVec3.y);
    this.rayOrigin.set_z(originVec3.z);
    this.rayDir.set_x(dirVec3.x);
    this.rayDir.set_y(dirVec3.y);
    this.rayDir.set_z(dirVec3.z);

    this.rayBuffer.clear();
    const hit = this.pxScene.raycast(
      this.rayOrigin,
      this.rayDir,
      maxDistance,
      this.rayBuffer,
      this.rayHitFlags,
      this.rayFilterData
    );
    // Queries may return only touches, in traversal order. Include occluders
    // and pick the nearest hit instead of discarding rays without a block.
    const count = this.rayBuffer.getNbAnyHits();
    if (!hit || count === 0) return null;
    let nearest = 0, distance = Infinity;
    for (let i = 0; i < count; i++) {
      const d = this.rayBuffer.getAnyHit(i).get_distance();
      if (d < distance) { nearest = i; distance = d; }
    }
    const block = this.rayBuffer.getAnyHit(nearest);
    const hp = block.get_position();
    const hn = block.get_normal();
    const actor = block.get_actor();
    return {
      position: new THREE.Vector3(hp.get_x(), hp.get_y(), hp.get_z()),
      normal: new THREE.Vector3(hn.get_x(), hn.get_y(), hn.get_z()),
      distance: block.get_distance(),
      actorPtr: actor ? actor.ptr : 0,
      record: actor ? this.actorByPtr.get(actor.ptr) || null : null,
    };
  }

  applyPointBlast(center, radius = 9.0, peakImpulse = 34.0) {
    const P = this.PhysX;
    for (const entry of this.dynamicEntries) {
      const p = entry.actor.getGlobalPose().get_p();
      const dx = p.get_x() - center.x;
      const dy = p.get_y() - center.y;
      const dz = p.get_z() - center.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist > radius) continue;
      const falloff = Math.pow(1 - dist / radius, 1.4);
      const invD = dist > 0.15 ? 1 / dist : 0;
      const mass = entry.actor.getMass();
      const mag = peakImpulse * falloff * mass;
      this.tmpVec.set_x(dx * invD * mag);
      this.tmpVec.set_y((dy * invD + 0.55) * mag);
      this.tmpVec.set_z(dz * invD * mag);
      entry.actor.addForce(this.tmpVec, P.PxForceModeEnum.eIMPULSE, true);
    }
  }

  syncMeshes(sleepColoring) {
    for (const entry of this.dynamicEntries) {
      const pose = entry.actor.getGlobalPose();
      const p = pose.get_p();
      const q = pose.get_q();
      entry.mesh.position.set(p.get_x(), p.get_y(), p.get_z());
      entry.mesh.quaternion.set(q.get_x(), q.get_y(), q.get_z(), q.get_w());

      if (sleepColoring) {
        entry.mesh.material.color.copy(entry.actor.isSleeping() ? entry.sleepColor : entry.baseColor);
      } else {
        entry.mesh.material.color.copy(entry.baseColor);
      }
    }

    for (const k of this.kinematicEntries) {
      const pose = k.actor.getGlobalPose();
      const p = pose.get_p();
      const q = pose.get_q();
      k.mesh.position.set(p.get_x(), p.get_y(), p.get_z());
      k.mesh.quaternion.set(q.get_x(), q.get_y(), q.get_z(), q.get_w());
    }

    for (const artEntry of this.sceneArticulations) {
      for (const l of artEntry.links) {
        const pose = l.link.getGlobalPose();
        const p = pose.get_p();
        const q = pose.get_q();
        l.mesh.position.set(p.get_x(), p.get_y(), p.get_z());
        l.mesh.quaternion.set(q.get_x(), q.get_y(), q.get_z(), q.get_w());
      }
    }
  }

  updateDebugLines() {
    if (!this.debugEnabled) {
      this.debugLineSegments.visible = false;
      return;
    }
    this.debugLineSegments.visible = true;
    const P = this.PhysX;
    const rb = this.pxScene.getRenderBuffer();
    const total = Math.min(rb.getNbLines(), this.MAX_DEBUG_LINES);
    const linesPtr = rb.getLines();

    for (let i = 0; i < total; i++) {
      const line = P.getDebugLineAt(linesPtr, i);
      const p0 = line.pos0;
      const p1 = line.pos1;
      const c = this.debugColorsMap[line.get_color0()] || [0.46, 0.85, 0.15];
      const base = i * 6;

      this.debugPositions[base] = p0.get_x();
      this.debugPositions[base + 1] = p0.get_y();
      this.debugPositions[base + 2] = p0.get_z();
      this.debugPositions[base + 3] = p1.get_x();
      this.debugPositions[base + 4] = p1.get_y();
      this.debugPositions[base + 5] = p1.get_z();

      this.debugColors[base] = c[0];
      this.debugColors[base + 1] = c[1];
      this.debugColors[base + 2] = c[2];
      this.debugColors[base + 3] = c[0];
      this.debugColors[base + 4] = c[1];
      this.debugColors[base + 5] = c[2];
    }

    this.debugGeo.setDrawRange(0, total * 2);
    this.debugGeo.attributes.position.needsUpdate = true;
    this.debugGeo.attributes.color.needsUpdate = true;
  }
}
