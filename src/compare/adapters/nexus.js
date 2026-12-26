export default function init(N) {
  const scale = 100;
  return ({ bodies, dt, gravity, friction, restitution }) => {
    const world = new N.World({ gravity: new N.Vec2(0, gravity * scale), sleepEnabled: false });
    const actors = bodies.map(({ x, y, vx, vy, hx, hy, mass, density, ball }) => {
      const shape = ball ? new N.CircleShape(hx * scale) : N.PolygonShape.box(hx * scale, hy * scale);
      const material = new N.Material({ density: (density || 1) / scale ** 2, friction, restitution, rollingFriction: 0 });
      const actor = new N.Body(shape, x * scale, y * scale, {
        type: mass ? 'dynamic' : 'static', material,
        velX: vx * scale, velY: vy * scale, linearDamping: 0, angularDamping: 0,
      });
      world.addBody(actor);
      return actor;
    });
    return {
      step: () => world.step(dt),
      read(i) {
        const { pos: p, angle } = actors[i];
        return [p.x / scale, p.y / scale, angle];
      },
    };
  };
}
