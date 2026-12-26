export default async function init({ default: O }) {
  await O.readyPromise;
  // odejs 1.1.0 binds Group.destroy to the single-joint destructor. Reuse
  // one empty pool and let worker termination release it with the module.
  const group = new O.Joint.Group(10000);
  return ({ bodies, dt, gravity, friction, restitution }) => {
    const world = new O.World();
    const space = new O.Space.Hash();
    world.setGravity(0, gravity, 0);
    const actors = bodies.map(({ x, y, z, vx, vy, mass, density, hx, hy, hz, ball }) => {
      const geom = ball ? space.createSphere(hx) : space.createBox(2 * hx, 2 * hy, 2 * hz);
      if (!mass) {
        geom.setPosition(x, y, z);
        return null;
      }
      const actor = world.createBody();
      actor.setPosition(x, y, z);
      actor.setLinearVel(vx, vy, 0);
      const m = new O.Mass();
      if (ball) m.setSphere(density, hx);
      else m.setBox(density, 2 * hx, 2 * hy, 2 * hz);
      m.adjust(mass);
      actor.setMass(m);
      m.destroy();
      geom.setBody(actor);
      return actor;
    });
    function collide(a, b) {
      const left = a.getBody(), right = b.getBody();
      O.Geom.collide(a, b, 4, contact => {
        contact.surface.mode = O.Contact.Mode.Bounce;
        contact.surface.mu = friction;
        contact.surface.bounce = restitution;
        contact.surface.bounce_vel = 0.05;
        world.createContactJoint(group, contact).attach(left, right);
      });
    }
    return {
      step() {
        space.collide(collide);
        world.quickStep(dt);
        group.empty();
      },
      read(i) {
        const p = actors[i].getPosition(), q = actors[i].getQuaternion().getArray();
        return [p[0], p[1], p[2], q[1], q[2], q[3], q[0]];
      },
      dispose() {
        group.empty();
        space.destroy();
        world.destroy();
      },
    };
  };
}
