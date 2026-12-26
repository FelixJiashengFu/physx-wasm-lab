export default async function init({ default: load }, wasm) {
  const B = await load(wasm);
  return ({ bodies, dt, gravity, friction, restitution }) => {
    const config = B.b2DefaultWorldDef();
    config.gravity.y = gravity;
    config.enableSleep = false;
    const world = B.b2CreateWorld(config);
    config.delete();
    const actors = bodies.map(({ x, y, vx, vy, hx, hy, mass, density, ball }) => {
      const def = B.b2DefaultBodyDef();
      def.type = mass ? B.b2BodyType.b2_dynamicBody : B.b2BodyType.b2_staticBody;
      def.position.x = x;
      def.position.y = y;
      def.linearVelocity.x = vx;
      def.linearVelocity.y = vy;
      const actor = B.b2CreateBody(world, def);
      const material = B.b2DefaultShapeDef();
      material.density = density;
      material.material.friction = friction;
      material.material.restitution = restitution;
      const shape = ball ? new B.b2Circle() : B.b2MakeBox(hx, hy);
      if (ball) {
        shape.center.x = shape.center.y = 0;
        shape.radius = hx;
        B.b2CreateCircleShape(actor, material, shape);
      } else B.b2CreatePolygonShape(actor, material, shape);
      for (const temp of [def, material, shape]) temp.delete();
      return actor;
    });
    return {
      step: () => B.b2World_Step(world, dt, 4),
      read(i) {
        const p = B.b2Body_GetPosition(actors[i]), q = B.b2Body_GetRotation(actors[i]);
        const pose = [p.x, p.y, Math.atan2(q.s, q.c)];
        p.delete(); q.delete();
        return pose;
      },
      dispose: () => B.b2DestroyWorld(world),
    };
  };
}
