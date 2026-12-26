export default function init(N) {
  const scale = 100;
  return ({ bodies, dt, gravity, friction, restitution }) => {
    const world = new N.Space(new N.Vec2(0, gravity * scale));
    world.worldLinearDrag = world.worldAngularDrag = 0;
    const actors = bodies.map(({ x, y, vx, vy, hx, hy, mass, density, ball }) => {
      const actor = new N.Body(mass ? N.BodyType.DYNAMIC : N.BodyType.STATIC, new N.Vec2(x * scale, y * scale));
      const shape = ball ? new N.Circle(hx * scale) : new N.Polygon(N.Polygon.box(2 * hx * scale, 2 * hy * scale));
      // Material.density is mass per 1,000 square units. Setting mass alone
      // would leave the computed rotational inertia off by a factor of 1,000.
      shape.material = new N.Material(restitution, friction, friction, (density || 1) * 1000 / (scale * scale), 0);
      actor.shapes.add(shape);
      if (mass) {
        if (Math.abs(actor.mass - mass) > 1e-6) throw Error('Nape mass mismatch');
        actor.velocity.setxy(vx * scale, vy * scale);
      }
      actor.space = world;
      return actor;
    });
    return {
      step: () => world.step(dt),
      read(i) {
        const { position: p, rotation } = actors[i];
        return [p.x / scale, p.y / scale, rotation];
      },
      dispose: () => world.clear(),
    };
  };
}
