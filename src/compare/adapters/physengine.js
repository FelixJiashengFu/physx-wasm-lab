export default function init(P) {
  const scale = 100;
  return ({ bodies, dt, gravity, friction, restitution }) => {
    const world = P.createWorld({ gravity: { x: 0, y: gravity * scale } });
    const actors = bodies.map(({ x, y, vx, vy, hx, hy, mass, density, ball }) => {
      const config = {
        type: mass ? P.BodyType.DYNAMIC : P.BodyType.STATIC,
        position: { x: x * scale, y: y * scale }, velocity: { x: vx * scale, y: vy * scale },
        material: { friction, restitution, density: (density || 1) / scale ** 2 },
      };
      const actor = ball ? P.createCircle({ ...config, radius: hx * scale })
        : P.createRectangle({ ...config, width: hx * scale * 2, height: hy * scale * 2 });
      P.addBody(world, actor);
      return actor;
    });
    return {
      step: () => P.step(world, dt),
      read(i) {
        const { position: p, rotation } = actors[i];
        return [p.x / scale, p.y / scale, rotation];
      },
    };
  };
}
