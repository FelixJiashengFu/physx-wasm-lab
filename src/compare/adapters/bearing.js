export default function init(B, _, { dimension }) {
  const is3 = dimension === 3, scale = is3 ? 1 : 100;
  return ({ bodies, dt, gravity, friction, restitution }) => {
    const world = is3 ? new B.World({ gravity: [0, gravity, 0], workers: 0, sleeping: false })
      : new B.World2D({ gravity: [0, gravity * scale], sleeping: false });
    const actors = bodies.map(({ x, y, z, vx, vy, hx, hy, hz, mass, ball }) => {
      const shape = ball ? { shape: is3 ? 'sphere' : 'circle', radius: hx * scale }
        : { size: is3 ? [hx * 2, hy * 2, hz * 2] : [hx * scale * 2, hy * scale * 2] };
      const motion = mass ? { mass, velocity: is3 ? [vx, vy, 0] : [vx * scale, vy * scale] } : { type: 'static' };
      return world.addBody({
        ...shape, ...motion, position: is3 ? [x, y, z] : [x * scale, y * scale],
        damping: 0, angularDamping: 0, friction, restitution,
      });
    });
    return {
      step: () => world.step(dt),
      read(i) {
        const a = actors[i], p = a.position;
        return is3 ? [...p, ...a.rotation] : [p[0] / scale, p[1] / scale, a.angle];
      },
    };
  };
}
