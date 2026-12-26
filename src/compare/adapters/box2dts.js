export default function init({ default: B }) {
  return ({ bodies, dt, gravity, friction, restitution }) => {
    const world = B.b2World.Create({ x: 0, y: gravity });
    world.SetAllowSleeping(false);
    const actors = bodies.map(({ x, y, vx, vy, hx, hy, mass, density, ball }) => {
      const actor = world.CreateBody({
        type: mass ? B.b2BodyType.b2_dynamicBody : B.b2BodyType.b2_staticBody,
        position: { x, y }, linearVelocity: { x: vx, y: vy },
      });
      const shape = ball ? new B.b2CircleShape(hx) : new B.b2PolygonShape().SetAsBox(hx, hy);
      actor.CreateFixture({ shape, density, friction, restitution });
      return actor;
    });
    const iterations = { velocityIterations: 8, positionIterations: 3 };
    return {
      step: () => world.Step(dt, iterations),
      read(i) {
        const p = actors[i].GetPosition();
        return [p.x, p.y, actors[i].GetAngle()];
      },
    };
  };
}
