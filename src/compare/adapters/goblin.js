export default function init({ default: G }) {
  return ({ bodies, dt, gravity, friction, restitution }) => {
    const world = new G.World(new G.SAPBroadphase(), new G.NarrowPhase(), new G.IterativeSolver());
    world.gravity.set(0, gravity, 0);
    const actors = bodies.map(({ x, y, z, vx, vy, hx, hy, hz, mass, ball }) => {
      const shape = ball ? new G.SphereShape(hx) : new G.BoxShape(hx, hy, hz);
      const actor = new G.RigidBody(shape, mass || Infinity);
      actor.position.set(x, y, z);
      actor.linear_velocity.set(vx, vy, 0);
      actor.friction = friction;
      actor.restitution = restitution;
      world.addRigidBody(actor);
      return actor;
    });
    return {
      step: () => world.step(dt),
      read(i) {
        const { position: p, rotation: q } = actors[i];
        return [p.x, p.y, p.z, q.x, q.y, q.z, q.w];
      },
    };
  };
}
