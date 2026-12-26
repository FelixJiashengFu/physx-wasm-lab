export default function init(C) {
  return ({ bodies, dt, gravity, friction, restitution }) => {
    const world = new C.World({ gravity: new C.Vec3(0, gravity, 0), allowSleep: false });
    Object.assign(world.defaultContactMaterial, { friction, restitution });
    const actors = bodies.map(({ x, y, z, vx, vy, mass, hx, hy, hz, ball }) => {
      const actor = new C.Body({
        mass, position: new C.Vec3(x, y, z), velocity: new C.Vec3(vx, vy, 0),
        shape: ball ? new C.Sphere(hx) : new C.Box(new C.Vec3(hx, hy, hz)),
        linearDamping: 0, angularDamping: 0,
      });
      world.addBody(actor);
      return actor;
    });
    return {
      step: () => world.step(dt),
      read(i) {
        const { position: p, quaternion: q } = actors[i];
        return [p.x, p.y, p.z, q.x, q.y, q.z, q.w];
      },
    };
  };
}
