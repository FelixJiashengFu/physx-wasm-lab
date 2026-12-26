// Use the lab's existing WebIDL runtime directly. This benchmark has no meshes.
export default async function init({ default: load }, wasm, { id }) {
  const P = await load(wasm);
  const version = P.PHYSICS_VERSION;
  const foundation = P.CreateFoundation(version, new P.PxDefaultAllocator(), new P.PxDefaultErrorCallback());
  const scale = new P.PxTolerancesScale();
  const physics = P.CreatePhysics(version, foundation, scale);
  P.InitExtensions(physics);
  const dispatcher = P.DefaultCpuDispatcherCreate(0);
  const flags = new P.PxShapeFlags(P.PxShapeFlagEnum.eSIMULATION_SHAPE | P.PxShapeFlagEnum.eSCENE_QUERY_SHAPE);
  const filter = new P.PxFilterData(1, 1, 0, 0);
  const pose = new P.PxTransform(P.PxIDENTITYEnum.PxIdentity);
  const v = new P.PxVec3(0, 0, 0);
  function vector(x, y, z) {
    v.set_x(x); v.set_y(y); v.set_z(z);
    return v;
  }
  return ({ bodies, dt, gravity, friction, restitution }) => {
    const desc = new P.PxSceneDesc(scale);
    desc.set_gravity(vector(0, gravity, 0));
    desc.set_cpuDispatcher(dispatcher);
    desc.set_filterShader(P.DefaultFilterShader());
    desc.set_solverType(id === 'physx-pgs' ? P.PxSolverTypeEnum.ePGS : P.PxSolverTypeEnum.eTGS);
    const world = physics.createScene(desc);
    P.destroy(desc);
    const material = physics.createMaterial(friction, friction, restitution);
    const actors = bodies.map(({ x, y, z, vx, vy, hx, hy, hz, ball, mass }) => {
      const geom = ball ? new P.PxSphereGeometry(hx) : new P.PxBoxGeometry(hx, hy, hz);
      const shape = physics.createShape(geom, material, true, flags);
      shape.setSimulationFilterData(filter);
      pose.set_p(vector(x, y, z));
      const actor = mass ? physics.createRigidDynamic(pose) : physics.createRigidStatic(pose);
      actor.attachShape(shape);
      shape.release();
      P.destroy(geom);
      if (mass) {
        P.PxRigidBodyExt.prototype.setMassAndUpdateInertia(actor, mass);
        actor.setLinearDamping(0);
        actor.setAngularDamping(0);
        actor.setSleepThreshold(0);
        actor.setSolverIterationCounts(10, 3);
        actor.setLinearVelocity(vector(vx, vy, 0), false);
      }
      world.addActor(actor);
      return actor;
    });
    return {
      step() { world.simulate(dt); world.fetchResults(true); },
      read(i) {
        const pose = actors[i].getGlobalPose();
        const p = pose.get_p(), q = pose.get_q();
        return [p.get_x(), p.get_y(), p.get_z(), q.get_x(), q.get_y(), q.get_z(), q.get_w()];
      },
      dispose() {
        for (const actor of actors) actor.release();
        material.release();
        world.release();
      },
    };
  };
}
