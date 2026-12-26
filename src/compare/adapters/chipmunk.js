export default function init({ default: C }) {
  const scale = 100;
  return ({ bodies, dt, gravity, friction, restitution }) => {
    const world = new C.Space();
    world.gravity = C.v(0, gravity * scale);
    const actors = bodies.map(({ x, y, vx, vy, hx, hy, mass, ball }) => {
      const w = hx * 2 * scale, h = hy * 2 * scale;
      const inertia = ball ? C.momentForCircle(mass, 0, w / 2, C.v(0, 0)) : C.momentForBox(mass, w, h);
      const actor = mass ? world.addBody(new C.Body(mass, inertia)) : world.staticBody;
      actor.setPos(C.v(x * scale, y * scale));
      if (mass) actor.setVel(C.v(vx * scale, vy * scale));
      const shape = ball ? new C.CircleShape(actor, w / 2, C.v(0, 0)) : new C.BoxShape(actor, w, h);
      shape.setFriction(Math.sqrt(friction));
      shape.setElasticity(Math.sqrt(restitution));
      world.addShape(shape);
      return actor;
    });
    return {
      step: () => world.step(dt),
      read(i) {
        const { p, a } = actors[i];
        return [p.x / scale, p.y / scale, a];
      },
    };
  };
}
