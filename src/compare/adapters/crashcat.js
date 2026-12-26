export default function init(C) {
  C.registerAll();
  return ({ bodies, dt, gravity, friction, restitution }) => {
    const settings = C.createWorldSettings();
    const moving = C.addObjectLayer(settings, C.addBroadphaseLayer(settings));
    const fixed = C.addObjectLayer(settings, C.addBroadphaseLayer(settings));
    C.enableCollision(settings, moving, fixed);
    C.enableCollision(settings, moving, moving);
    settings.gravity = [0, gravity, 0];
    const world = C.createWorld(settings);
    const actors = bodies.map(({ x, y, z, vx, vy, hx, hy, hz, mass, ball }) => {
      const actor = C.rigidBody.create(world, {
        motionType: mass ? C.MotionType.DYNAMIC : C.MotionType.STATIC,
        shape: ball ? C.sphere.create({ radius: hx }) : C.box.create({ halfExtents: [hx, hy, hz] }),
        objectLayer: mass ? moving : fixed, position: [x, y, z],
        linearDamping: 0, angularDamping: 0, allowSleeping: false, mass: mass || undefined, friction, restitution,
      });
      if (mass) C.rigidBody.setLinearVelocity(world, actor, [vx, vy, 0]);
      return actor;
    });
    return {
      step: () => C.updateWorld(world, undefined, dt),
      read: i => [...actors[i].position, ...actors[i].quaternion],
    };
  };
}
