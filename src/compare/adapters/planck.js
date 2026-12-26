export default function init(P) {
  return ({ bodies, dt, gravity, friction, restitution }) => {
    const world = new P.World({ gravity: new P.Vec2(0, gravity), allowSleep: false });
    const actors = bodies.map(({ x, y, vx, vy, hx, hy, mass, density, ball }) => {
      const actor = world.createBody({
        type: mass ? 'dynamic' : 'static', position: new P.Vec2(x, y), linearVelocity: new P.Vec2(vx, vy),
      });
      actor.createFixture(ball ? new P.Circle(hx) : new P.Box(hx, hy), { density, friction, restitution });
      return actor;
    });
    return {
      step: () => world.step(dt, 8, 3),
      read(i) {
        const p = actors[i].getPosition();
        return [p.x, p.y, actors[i].getAngle()];
      },
    };
  };
}
