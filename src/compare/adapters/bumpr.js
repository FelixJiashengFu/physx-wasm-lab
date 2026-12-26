// BumpR rectangles are axis aligned. No rotational degrees of freedom.
export default function init({ Scene, Physics, Vec2 }) {
  const scale = 100;
  return ({ bodies, dt, gravity, friction, restitution }) => {
    const world = new Scene();
    world.setGravity(new Vec2(0, gravity * scale));
    world.setFixedDeltaTime(dt);
    const actors = bodies.map(({ x, y, vx, vy, mass, hx, hy, ball }) => {
      const actor = new Physics(
        new Vec2(x * scale, y * scale), new Vec2(vx * scale, vy * scale),
        new Vec2(hx * 2 * scale, hy * 2 * scale), mass, 1, restitution, ball ? 'circle' : 'rectangle', friction,
      );
      actor.canSleep = false;
      world.addBody(actor);
      return actor;
    });
    return {
      step: () => world.step(dt),
      read(i) {
        const p = actors[i].position;
        return [p.x / scale, p.y / scale, 0];
      },
    };
  };
}
