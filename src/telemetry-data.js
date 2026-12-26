import { Quaternion, Vector3 } from 'three';

const DEG = 180 / Math.PI;
const vec = (v, out) => out.set(v.get_x(), v.get_y(), v.get_z());
const quat = (q, out) => out.set(q.get_x(), q.get_y(), q.get_z(), q.get_w());

// Copy PhysX getters immediately. WebIDL can reuse a return buffer on the next
// call (in particular, linear and angular velocity must be read separately).
const position = new Vector3(),
  orientation = new Quaternion();
const center = new Vector3(),
  principal = new Quaternion();
const velocity = new Vector3(),
  omega = new Vector3(),
  inertia = new Vector3();

export function computeMechanicalEnergy(bridge, sceneCtx) {
  let linear = 0,
    rotational = 0,
    pe = 0;
  for (const { actor, pointVisual, radius } of bridge.dynamicEntries) {
    const mass = actor.getMass();
    if (pointVisual) {
      // Uniform, centered sphere. Its inertia is 2mr²/5 in every direction.
      const y = actor.getGlobalPose().get_p().get_y();
      pe -= mass * bridge.gravityY * y;
      linear += 0.5 * mass * vec(actor.getLinearVelocity(), velocity).lengthSq();
      rotational += 0.2 * mass * radius * radius * vec(actor.getAngularVelocity(), omega).lengthSq();
      continue;
    }
    const world = actor.getGlobalPose();
    vec(world.get_p(), position);
    quat(world.get_q(), orientation);
    const local = actor.getCMassLocalPose();
    vec(local.get_p(), center).applyQuaternion(orientation).add(position);
    quat(local.get_q(), principal).premultiply(orientation);

    // PhysX velocities are in world space, the inertia diagonal in mass space.
    linear += 0.5 * mass * vec(actor.getLinearVelocity(), velocity).lengthSq();
    vec(actor.getAngularVelocity(), omega).applyQuaternion(principal.invert());
    vec(actor.getMassSpaceInertiaTensor(), inertia);
    rotational += 0.5 * omega.multiply(omega).dot(inertia);
    pe += mass * (-bridge.gravityY * center.y + (sceneCtx?.potentialPerKg?.(center) ?? 0));
  }
  return { linear, rotational, ke: linear + rotational, pe, total: linear + rotational + pe };
}

function readJoints(joints) {
  return joints.map(({ name, targetRad, joint, axis }) => ({
    name,
    targetRad,
    positionRad: joint.getJointPosition(axis),
    velocityRadPerSec: joint.getJointVelocity(axis),
  }));
}

function bodyState(actor, label) {
  const pose = actor.getGlobalPose();
  return {
    label,
    mass: actor.getMass(),
    position: vec(pose.get_p(), position).toArray(),
    quaternion: quat(pose.get_q(), orientation).toArray(),
    linearVelocity: vec(actor.getLinearVelocity(), velocity).toArray(),
    angularVelocity: vec(actor.getAngularVelocity(), omega).toArray(),
  };
}

export function sceneSnapshot(bridge, sceneCtx, sceneId, simTime) {
  return {
    engine: `NVIDIA PhysX ${bridge.versionString} (WASM)`,
    solver: bridge.solverType,
    solverIterations: { pos: bridge.solverPosIters, vel: bridge.solverVelIters },
    scene: sceneId,
    ...(sceneCtx?.metrics ? { measurements: sceneCtx.metrics() } : {}),
    simTimeSec: simTime,
    gravity: [0, bridge.gravityY, 0],
    rigidBodies: bridge.dynamicEntries.map(({ actor, label, type, dims }) => ({
      ...bodyState(actor, label),
      type,
      dims: [...dims],
      sleeping: actor.isSleeping(),
    })),
    kinematicBodies: bridge.kinematicEntries.map(({ actor, label }, i) =>
      bodyState(actor, label ?? `Kinematic_${i + 1}`),
    ),
    articulationLinks: bridge.sceneArticulations.flatMap(({ links }) =>
      links.map(({ link, label }) => bodyState(link, label)),
    ),
    articulationJoints: readJoints(sceneCtx?.joints ?? []),
  };
}

// One minute at 60 Hz, including both endpoints. Simulated time, rather than
// render cadence or wall time, drives the graph and the CSV time column.
export class SampleHistory {
  constructor(capacity = 3601) {
    this.capacity = capacity;
    this.reset('rigid');
  }

  reset(mode) {
    this.mode = mode;
    this.rows = new Array(this.capacity);
    this.start = this.length = 0;
  }

  at(index) {
    return this.rows[(this.start + index) % this.capacity];
  }

  pushSample(bridge, sceneCtx, stepMs, simTime) {
    const prev = this.length && this.at(this.length - 1);
    const time = simTime ?? (prev ? prev.time + 1 / 60 : 0);
    if (prev && time < prev.time) this.reset(this.mode);
    const sample = { time, stepMs, gravity: bridge.gravityY, count: bridge.dynamicEntries.length };
    if (sceneCtx?.metrics) sample.metrics = sceneCtx.metrics();
    if (this.mode === 'articulation') {
      sample.joints = readJoints(sceneCtx.joints);
      const [, shoulder, elbow] = sample.joints;
      sample.values = [shoulder.targetRad * DEG, shoulder.positionRad * DEG, elbow.positionRad * DEG];
    } else {
      sample.energy = computeMechanicalEnergy(bridge, sceneCtx);
      sample.values = [sample.energy.ke, sample.energy.pe, stepMs];
    }

    if (prev && time === prev.time) this.length--;
    this.rows[(this.start + this.length) % this.capacity] = sample;
    if (this.length < this.capacity) this.length++;
    else this.start = (this.start + 1) % this.capacity;
  }

  recent(seconds, throughTime = Infinity) {
    if (!this.length) return [];
    let last = this.length - 1;
    while (last && this.at(last).time > throughTime + 1e-8) last--;
    const cutoff = this.at(last).time - seconds - 1e-8;
    let first = last;
    while (first && this.at(first - 1).time >= cutoff) first--;
    return Array.from({ length: last - first + 1 }, (_, i) => this.at(first + i));
  }

  toCsv() {
    if (!this.length) return '';
    const joints = this.at(0).joints;
    const columns = joints
      ? joints.flatMap((_, i) => [`j${i + 1}_cmd_rad`, `j${i + 1}_q_rad`, `j${i + 1}_velocity_rad_s`])
      : ['linear_ke_J', 'rotational_ke_J', 'ke_J', 'pe_J', 'total_J'];
    const extra = Object.keys(this.at(0).metrics ?? {});
    const lines = [['sim_time_s', 'step_ms', 'gravity_y_m_s2', 'dynamic_bodies', ...columns, ...extra].join(',')];
    for (let i = 0; i < this.length; i++) {
      const { time, stepMs, gravity, count, joints, energy } = this.at(i);
      const values = joints
        ? joints.flatMap((j) => [j.targetRad, j.positionRad, j.velocityRadPerSec])
        : [energy.linear, energy.rotational, energy.ke, energy.pe, energy.total];
      const metrics = this.at(i).metrics;
      lines.push([time.toFixed(6), stepMs, gravity, count, ...values, ...extra.map(key => metrics[key])].join(','));
    }
    return lines.join('\r\n') + '\r\n';
  }
}
