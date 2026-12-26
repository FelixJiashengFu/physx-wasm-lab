export default function init(O) {
  return ({ bodies, dt, gravity, friction, restitution }) => {
    const world = new O.World({ timestep: dt, gravity: [0, gravity, 0], worldscale: 1, random: false });
    const actors = bodies.map(({ x, y, z, vx, vy, mass, density, hx, hy, hz, ball }) => {
      const actor = world.add({
        type: ball ? 'sphere' : 'box', size: ball ? [hx] : [2 * hx, 2 * hy, 2 * hz],
        pos: [x, y, z], move: !!mass, density: density || 1, friction, restitution, neverSleep: true,
      });
      actor.linearVelocity.set(vx, vy, 0);
      return actor;
    });
    return {
      step: () => world.step(),
      read(i) {
        const { position: p, orientation: q } = actors[i];
        return [p.x, p.y, p.z, q.x, q.y, q.z, q.w];
      },
      dispose: () => world.clear(),
    };
  };
}
