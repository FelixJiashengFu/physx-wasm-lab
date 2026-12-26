export default function init(P) {
  return ({ bodies, dt, gravity, friction, restitution }) => {
    const world = new P.World({ gravity: [0, gravity] });
    Object.assign(world.defaultContactMaterial, { friction, restitution });
    const actors = bodies.map(({ x, y, vx, vy, hx, hy, mass, ball }) => {
      const actor = new P.Body({ position: [x, y], velocity: [vx, vy], mass, damping: 0, angularDamping: 0, allowSleep: false });
      actor.addShape(ball ? new P.Circle({ radius: hx }) : new P.Box({ width: hx * 2, height: hy * 2 }));
      world.addBody(actor);
      return actor;
    });
    return {
      step: () => world.step(dt),
      read: i => [...actors[i].position, actors[i].angle],
    };
  };
}
