export default function init({ default: P }) {
  const scale = 100;
  return ({ bodies, dt, gravity, friction, restitution }) => {
    const world = P({ timestep: dt * 1000, sleepDisabled: true });
    const acceleration = { x: 0, y: gravity * scale / 1e6 };
    const actors = bodies.map(({ x, y, vx, vy, hx, hy, mass, ball }) => {
      const actor = P.body(ball ? 'circle' : 'rectangle', {
        treatment: mass ? 'dynamic' : 'static', mass: mass || 1,
        x: x * scale, y: y * scale, vx: vx * scale / 1000, vy: vy * scale / 1000,
        radius: hx * scale, width: 2 * hx * scale, height: 2 * hy * scale,
        restitution: Math.sqrt(restitution), cof: Math.sqrt(friction),
      });
      if (mass) actor.accelerate(P.vector(0, acceleration.y));
      return actor;
    });
    world.add([
      P.behavior('constant-acceleration', { acc: acceleration }),
      P.behavior('body-impulse-response'), P.behavior('body-collision-detection'),
      P.behavior('sweep-prune'), ...actors,
    ]);
    return {
      step: () => world.iterate(dt * 1000),
      read(i) {
        const { pos: p, angular } = actors[i].state;
        return [p.x / scale, p.y / scale, angular.pos];
      },
      dispose: () => world.destroy(),
    };
  };
}
