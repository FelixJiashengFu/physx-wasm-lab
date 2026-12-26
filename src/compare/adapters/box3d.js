export default async function init({ default: load }, wasm) {
  const B = await load(wasm);
  return ({ bodies, dt, gravity, friction, restitution }) => {
    const world = new B.World({ gravity: { x: 0, y: gravity, z: 0 }, enableSleep: false });
    const actors = bodies.map(({ x, y, z, vx, vy, hx, hy, hz, mass, density, ball }) => {
      const actor = world.createBody({
        type: mass ? 'dynamic' : 'static', position: { x, y, z },
        linearVelocity: { x: vx, y: vy, z: 0 }, linearDamping: 0, angularDamping: 0,
      });
      const material = { density, friction, restitution };
      const shape = ball ? actor.createSphere({ radius: hx, ...material })
        : actor.createBox({ halfExtents: { x: hx, y: hy, z: hz }, ...material });
      shape.delete();
      return actor;
    });
    return {
      step: () => world.step(dt, 4),
      read(i) {
        const p = actors[i].getPosition(), q = actors[i].getRotation();
        return [p.x, p.y, p.z, q.x, q.y, q.z, q.w];
      },
      dispose() {
        for (const actor of actors) actor.delete();
        world.destroy();
        world.delete();
      },
    };
  };
}
