// Profiles are runnable configurations. A port, a dimension or a second solver
// is not counted as a new underlying engine. All resources are first-party URLs.
function profile(id, name, dimension, version, type, pkg, source, adapter = id, library = id) {
  return { id, name, dimension, version, type, pkg, source, adapter, library };
}

export const profiles = [
  profile('physx', 'PhysX · TGS', 3, '5.12.0', 'WASM', 'physx-js-webidl', 'fabmax/physx-js-webidl'),
  profile('physx-pgs', 'PhysX · PGS', 3, '5.12.0', 'WASM', 'physx-js-webidl', 'fabmax/physx-js-webidl', 'physx', 'physx'),
  profile('warp', 'NVIDIA Warp · Lab', 3, '1.20.1', 'WASM', null, 'NVIDIA/warp'),
  profile('rapier3d', 'Rapier 3D', 3, '0.21.0', 'WASM', '@dimforge/rapier3d-compat', 'dimforge/rapier.js', 'rapier'),
  profile('jolt', 'Jolt', 3, '1.1.2', 'WASM', 'jolt-physics', 'jrouwe/JoltPhysics.js'),
  profile('ammo', 'Bullet · Ammo.js', 3, 'c8779e6', 'WASM', null, 'kripken/ammo.js'),
  profile('bullet', 'Bullet · Bullet TS', 3, '0.2.1', 'WASM', 'bullet-ts', 'bhirbec/bullet-ts', 'ammo'),
  profile('mujoco', 'MuJoCo', 3, '4.2.0', 'WASM', '@mujoco/mujoco', 'google-deepmind/mujoco'),
  profile('box3d', 'Box3D', 3, '0.2.0', 'WASM', 'box3d-wasm', 'monteslu/box3d-wasm'),
  profile('ode', 'ODE.js', 3, '1.1.0', 'WASM', 'odejs', 'Ricku34/ODE.js'),
  profile('cannon', 'Cannon-es', 3, '0.20.0', 'JS', 'cannon-es', 'pmndrs/cannon-es'),
  profile('oimophysics', 'OimoPhysics', 3, '1.2.2', 'JS', 'oimophysics', 'saharan/OimoPhysics'),
  profile('oimo', 'Oimo.js', 3, '1.0.9', 'JS', 'oimo', 'lo-th/Oimo.js'),
  profile('crashcat', 'Crashcat', 3, '0.0.6', 'JS', 'crashcat', 'isaac-mason/crashcat'),
  profile('goblin', 'Goblin Physics', 3, '0.9.2', 'JS', 'goblinphysics', 'chandlerprall/GoblinPhysics'),
  profile('bearing3d', 'Bearing 3D', 3, '1.5.2', 'JS', 'bearing-physics', 'getlowarc/bearing', 'bearing'),
  profile('triforge', 'Triforge', 3, '0.1.2', 'JS', '@triforge/physics-core', 'AftabIbrahimKazi/triforge'),
  profile('rapier2d', 'Rapier 2D', 2, '0.21.0', 'WASM', '@dimforge/rapier2d-compat', 'dimforge/rapier.js', 'rapier'),
  profile('box2d3', 'Box2D v3', 2, '7.0.1', 'WASM', 'box2d3-wasm', 'Birch-san/box2d3-wasm'),
  profile('box2d', 'Box2D v2', 2, '7.0.0', 'WASM', 'box2d-wasm', 'Birch-san/box2d-wasm'),
  profile('liquidfun', 'LiquidFun', 2, '7.0.0', 'WASM', 'liquidfun-wasm', 'google/liquidfun', 'box2d'),
  profile('box2dts', 'Box2D.ts', 2, '0.11.0', 'JS', '@box2d/core', 'lusito/box2d.ts'),
  profile('planck', 'Planck.js', 2, '1.5.1', 'JS', 'planck', 'piqnt/planck.js'),
  profile('matter', 'Matter.js', 2, '0.20.0', 'JS', 'matter-js', 'liabru/matter-js'),
  profile('p2', 'p2-es', 2, '1.2.3', 'JS', 'p2-es', 'pmndrs/p2-es'),
  profile('chipmunk', 'Chipmunk.js', 2, '6.1.2', 'JS', 'chipmunk', 'josephg/Chipmunk-js'),
  profile('nape', 'Nape.js', 2, '3.43.5', 'JS', '@newkrok/nape-js', 'NewKrok/nape-js'),
  profile('physicsjs', 'PhysicsJS', 2, '0.7.0', 'JS', 'physicsjs', 'wellcaffeinated/PhysicsJS'),
  profile('bearing2d', 'Bearing 2D', 2, '1.5.2', 'JS', 'bearing-physics', 'getlowarc/bearing', 'bearing'),
  profile('nexus', 'Nexus2D', 2, '1.0.1', 'JS', 'nexus-physics', null),
  profile('physengine', 'PhysEngine', 2, '0.4.0', 'JS', '@xavifabregat/physengine', 'XavierFabregat/PhysEngine'),
  profile('bumpr', 'BumpR', 2, '1.3.0', 'JS', '@1pizzateam/bumpr', '1pizzateam/BumpR.js'),
  { ...profile('flare', 'Flare', 2, '0.5.1', 'JS', '@flare-engine/dynamics', 'grzott/flare-engine'), stackOnly: true },
];

export function resources({ library }) {
  if (library === 'warp') return { module: 'src/warp/runtime.js', wasm: 'vendor/engines/warp.wasm' };
  const root = library === 'physx' ? 'vendor/physx/physx-js-webidl' : 'vendor/engines/' + library;
  const externalWasm = ['physx', 'ammo', 'bullet', 'jolt', 'mujoco', 'box3d', 'box2d', 'box2d3', 'liquidfun'];
  return { module: root + '.mjs', wasm: externalWasm.includes(library) ? root + '.wasm' : null };
}
