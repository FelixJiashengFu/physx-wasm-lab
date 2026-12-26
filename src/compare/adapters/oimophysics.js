export default function init({ oimo }) {
  const { Vec3 } = oimo.common;
  const { RigidBody, RigidBodyConfig, RigidBodyType, Shape, ShapeConfig } = oimo.dynamics.rigidbody;
  const { BoxGeometry, SphereGeometry } = oimo.collision.geometry;
  return ({ bodies, dt, gravity, friction, restitution }) => {
    const world = new oimo.dynamics.World(2, new Vec3(0, gravity, 0));
    const actors = bodies.map(({ x, y, z, vx, vy, mass, density, hx, hy, hz, ball }) => {
      const cfg = new RigidBodyConfig();
      cfg.type = mass ? RigidBodyType.DYNAMIC : RigidBodyType.STATIC;
      cfg.position.init(x, y, z);
      const actor = new RigidBody(cfg);
      const shape = new ShapeConfig();
      shape.geometry = ball ? new SphereGeometry(hx) : new BoxGeometry(new Vec3(hx, hy, hz));
      shape.friction = friction;
      shape.restitution = restitution;
      shape.density = density || 1;
      actor.addShape(new Shape(shape));
      actor.setAutoSleep(false);
      actor.setLinearDamping(0);
      actor.setAngularDamping(0);
      actor.setLinearVelocity(new Vec3(vx, vy, 0));
      world.addRigidBody(actor);
      return actor;
    });
    return {
      step: () => world.step(dt),
      read(i) {
        const p = actors[i].getPosition(), q = actors[i].getOrientation();
        return [p.x, p.y, p.z, q.x, q.y, q.z, q.w];
      },
    };
  };
}
