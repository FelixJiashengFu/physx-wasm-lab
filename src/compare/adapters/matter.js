// Matter uses pixels and milliseconds. Its public velocity is distance per
// base tick (1/60 s), including when the engine is stepped at 120 Hz.
export default function init({ default: M }) {
  const scale = 100;
  return ({ bodies, dt, gravity, friction, restitution }) => {
    const engine = M.Engine.create({ enableSleeping: false });
    Object.assign(engine.gravity, { x: 0, y: gravity, scale: scale / 1e6 });
    const actors = bodies.map(({ x, y, vx, vy, hx, hy, mass, ball }) => {
      const options = { friction, frictionStatic: 1, restitution, frictionAir: 0 };
      const actor = ball ? M.Bodies.circle(x * scale, y * scale, hx * scale, options, 64)
        : M.Bodies.rectangle(x * scale, y * scale, 2 * hx * scale, 2 * hy * scale, options);
      if (mass) {
        M.Body.setMass(actor, mass);
        M.Body.setVelocity(actor, { x: vx * scale / 60, y: vy * scale / 60 });
      } else {
        M.Body.setStatic(actor, true);
        Object.assign(actor, { friction, restitution });
      }
      M.Composite.add(engine.world, actor);
      return actor;
    });
    return {
      step: () => M.Engine.update(engine, dt * 1000),
      read(i) {
        const { position: p, angle } = actors[i];
        return [p.x / scale, p.y / scale, angle];
      },
      dispose() { M.Engine.clear(engine); },
    };
  };
}
