export default async function init({ default: load }, wasm) {
  // The upstream classic-script factory publishes this.Ammo on completion.
  const A = await load.call(self, wasm);
  return ({ bodies, dt, gravity, friction, restitution }) => {
    const owned = [];
    function own(object) { owned.push(object); return object; }
    const vec = (...v) => own(new A.btVector3(...v));
    const config = own(new A.btDefaultCollisionConfiguration());
    const dispatcher = own(new A.btCollisionDispatcher(config));
    const broadphase = own(new A.btDbvtBroadphase());
    const solver = own(new A.btSequentialImpulseConstraintSolver());
    const world = own(new A.btDiscreteDynamicsWorld(dispatcher, broadphase, solver, config));
    world.setGravity(vec(0, gravity, 0));
    const actors = bodies.map(({ x, y, z, vx, vy, hx, hy, hz, mass, ball }) => {
      const shape = own(ball ? new A.btSphereShape(hx) : new A.btBoxShape(vec(hx, hy, hz)));
      const transform = own(new A.btTransform());
      transform.setIdentity();
      transform.setOrigin(vec(x, y, z));
      const motion = own(new A.btDefaultMotionState(transform));
      const inertia = vec(0, 0, 0);
      if (mass) shape.calculateLocalInertia(mass, inertia);
      const info = own(new A.btRigidBodyConstructionInfo(mass, motion, shape, inertia));
      const actor = own(new A.btRigidBody(info));
      // Bullet multiplies both coefficients at a contact.
      actor.setFriction(Math.sqrt(friction));
      actor.setRestitution(Math.sqrt(restitution));
      if (mass) {
        actor.setActivationState(4); // DISABLE_DEACTIVATION
        actor.setLinearVelocity(vec(vx, vy, 0));
      }
      world.addRigidBody(actor);
      return actor;
    });
    return {
      step: () => world.stepSimulation(dt, 0),
      read(i) {
        const pose = actors[i].getWorldTransform();
        const p = pose.getOrigin(), q = pose.getRotation();
        return [p.x(), p.y(), p.z(), q.x(), q.y(), q.z(), q.w()];
      },
      dispose() {
        for (const actor of actors) world.removeRigidBody(actor);
        for (const object of owned.reverse()) A.destroy(object);
      },
    };
  };
}
