// Triforge approximates box contacts with axis-aligned bounds. The public
// rigid body options expose restitution and damping, but no friction setting.
export default function init({ RigidBodyWorld }) {
  return ({ bodies, dt, gravity, restitution }) => {
    const world = new RigidBodyWorld({ gravity: [0, gravity, 0] });
    const actors = bodies.map(({ x, y, z, vx, vy, mass, hx, hy, hz, ball }) =>
      world.createBody({
        shape: ball ? 'sphere' : 'box', size: ball ? hx : [hx, hy, hz],
        position: [x, y, z], velocity: [vx, vy, 0], mass, restitution, linearDamping: 0, angularDamping: 0,
      }));
    return {
      step: () => world.step(dt),
      read(i) {
        const { position: p, orientation: q } = actors[i];
        return [p.x, p.y, p.z, q.x, q.y, q.z, q.w];
      },
    };
  };
}
