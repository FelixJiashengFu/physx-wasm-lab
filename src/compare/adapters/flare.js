// This engine only supports oriented boxes, so it runs the stack test alone.
export default function init(F) {
  const scale = 100;
  return ({ bodies, dt, gravity, friction, restitution }) => {
    const world = F.createWorld({ gravity: { x: 0, y: gravity * scale } });
    const actors = bodies.map(({ x, y, hx, hy, mass, ball }) => {
      if (ball) throw Error('Flare requires boxes');
      return F.addBody(world, F.createBody({
        position: { x: x * scale, y: y * scale }, half: { x: hx * scale, y: hy * scale },
        static: !mass, density: 1 / scale ** 2, friction, restitution,
      }));
    });
    return {
      step: () => F.step(world, dt),
      read(i) {
        const { position: p, angle } = actors[i];
        return [p.x / scale, p.y / scale, angle];
      },
    };
  };
}
