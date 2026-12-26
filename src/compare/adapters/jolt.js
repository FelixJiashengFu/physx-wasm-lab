export default async function init({ default: load }, wasm) {
  const J = await load(wasm);
  return ({ bodies, dt, gravity, friction, restitution }) => {
    const cfg = new J.JoltSettings();
    cfg.mMaxWorkerThreads = 0;
    const pairs = new J.ObjectLayerPairFilterTable(2);
    pairs.EnableCollision(0, 1);
    pairs.EnableCollision(1, 1);
    const layers = new J.BroadPhaseLayerInterfaceTable(2, 2);
    for (const i of [0, 1]) {
      const layer = new J.BroadPhaseLayer(i);
      layers.MapObjectToBroadPhaseLayer(i, layer);
      J.destroy(layer);
    }
    cfg.mObjectLayerPairFilter = pairs;
    cfg.mBroadPhaseLayerInterface = layers;
    cfg.mObjectVsBroadPhaseLayerFilter = new J.ObjectVsBroadPhaseLayerFilterTable(layers, 2, pairs, 2);
    const world = new J.JoltInterface(cfg);
    J.destroy(cfg);
    const system = world.GetPhysicsSystem(), api = system.GetBodyInterface();
    const g = new J.Vec3(0, gravity, 0);
    system.SetGravity(g);
    J.destroy(g);
    const actors = bodies.map(({ x, y, z, vx, vy, hx, hy, hz, mass, ball }) => {
      const half = new J.Vec3(hx, hy, hz);
      const shape = ball ? new J.SphereShape(hx) : new J.BoxShape(half, 0);
      const p = new J.RVec3(x, y, z), q = new J.Quat(0, 0, 0, 1);
      const desc = new J.BodyCreationSettings(shape, p, q, mass ? J.EMotionType_Dynamic : J.EMotionType_Static, mass ? 1 : 0);
      desc.mFriction = friction;
      desc.mRestitution = restitution;
      desc.mAllowSleeping = false;
      desc.mLinearDamping = desc.mAngularDamping = 0;
      if (mass) {
        desc.mOverrideMassProperties = J.EOverrideMassProperties_CalculateInertia;
        desc.mMassPropertiesOverride.mMass = mass;
        desc.mLinearVelocity.Set(vx, vy, 0);
      }
      const actor = api.CreateBody(desc);
      api.AddBody(actor.GetID(), mass ? J.EActivation_Activate : J.EActivation_DontActivate);
      // The shape is ref-counted by both the settings and the body.
      for (const temp of [desc, half, p, q]) J.destroy(temp);
      return actor;
    });
    return {
      step: () => world.Step(dt, 1),
      read(i) {
        const p = actors[i].GetPosition(), q = actors[i].GetRotation();
        return [p.GetX(), p.GetY(), p.GetZ(), q.GetX(), q.GetY(), q.GetZ(), q.GetW()];
      },
      dispose() {
        for (const actor of actors) {
          const id = actor.GetID();
          api.RemoveBody(id);
          api.DestroyBody(id);
        }
        J.destroy(world);
      },
    };
  };
}
