// The Box2D v2 and LiquidFun bindings expose the same rigid-body API.
export default async function init({ default: load }, wasm) {
  const B = await load(wasm);
  return ({ bodies, dt, gravity, friction, restitution }) => {
    const v = new B.b2Vec2(0, gravity);
    const world = new B.b2World(v);
    world.SetAllowSleeping(false);
    const actors = bodies.map(({ x, y, vx, vy, hx, hy, mass, density, ball }) => {
      const def = new B.b2BodyDef();
      def.set_type(mass ? B.b2_dynamicBody : B.b2_staticBody);
      v.Set(x, y);
      def.set_position(v);
      v.Set(vx, vy);
      def.set_linearVelocity(v);
      const actor = world.CreateBody(def);
      const shape = ball ? new B.b2CircleShape() : new B.b2PolygonShape();
      if (ball) shape.set_m_radius(hx);
      else shape.SetAsBox(hx, hy);
      const fixture = actor.CreateFixture(shape, density);
      fixture.SetFriction(friction);
      fixture.SetRestitution(restitution);
      B.destroy(shape);
      B.destroy(def);
      return actor;
    });
    B.destroy(v);
    return {
      step: () => world.Step(dt, 8, 3),
      read(i) {
        const p = actors[i].GetPosition();
        return [p.get_x(), p.get_y(), actors[i].GetAngle()];
      },
      dispose() { B.destroy(world); },
    };
  };
}
