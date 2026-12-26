export default async function init({ default: R }, _, { dimension }) {
  await R.init();
  const is3 = dimension === 3;
  return ({ bodies, dt, gravity, friction, restitution }) => {
    const world = new R.World(is3 ? { x: 0, y: gravity, z: 0 } : { x: 0, y: gravity });
    world.timestep = dt;
    const actors = bodies.map(({ x, y, z, vx, vy, hx, hy, hz, mass, density, ball }) => {
      const desc = mass ? R.RigidBodyDesc.dynamic().setCanSleep(false) : R.RigidBodyDesc.fixed();
      if (is3) desc.setTranslation(x, y, z).setLinvel(vx, vy, 0);
      else desc.setTranslation(x, y).setLinvel(vx, vy);
      const actor = world.createRigidBody(desc);
      const shape = ball ? R.ColliderDesc.ball(hx) : R.ColliderDesc.cuboid(hx, hy, hz);
      shape.setFriction(friction).setRestitution(restitution).setDensity(density);
      world.createCollider(shape, actor);
      return actor;
    });
    return {
      step: () => world.step(),
      read(i) {
        const p = actors[i].translation(), q = actors[i].rotation();
        return is3 ? [p.x, p.y, p.z, q.x, q.y, q.z, q.w] : [p.x, p.y, 0, 0, 0, Math.sin(q / 2), Math.cos(q / 2)];
      },
      dispose: () => world.free(),
    };
  };
}
