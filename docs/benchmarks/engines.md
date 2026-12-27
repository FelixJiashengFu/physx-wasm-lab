# Engine coverage · 引擎范围

[Live lab](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html) · [Results / 实测](results.md) · [Catalog / 配置](../../src/compare/catalog.js) · [Adapters / 适配器](../../src/compare/adapters/) · [Vendor files / 引擎文件](../../vendor/engines/)

This is a dated inventory of open-source rigid-body implementations that were made runnable in this static browser lab. The search covered the [Three.js physics guide](https://threejs.org/manual/pages/physics.html), GitHub projects and npm packages for JavaScript, TypeScript and WebAssembly. A profile must work in a dedicated browser worker, support a fixed outer timestep, and simulate dynamic boxes in contact with each other and the ground. The two groups count configurations, including bindings and ports, rather than distinct codebases.

本表记录本次实际集成并运行的开源刚体实现。检索范围包括 Three.js 物理引擎指南、GitHub 项目和 npm 中的 JS、TS、WASM 实现。对比页要求在静态网页的独立 Worker 内按固定外层步长运行，能计算动态箱体之间及箱体与地面的接触。求解器、前端绑定和移植版分别列项。下表版本一般是浏览器包版本，底层原生引擎版本另行标注。

## 3D

| Profile / 配置 | Pinned code / 固定版本 | Contact and solver settings / 接触与求解设置 |
| --- | --- | --- |
| [PhysX · TGS](https://github.com/NVIDIA-Omniverse/PhysX) | [physx-js-webidl 2.9.1](https://github.com/fabmax/physx-js-webidl) · 5.12.0 | Temporal Gauss–Seidel, 10 position / 3 velocity iterations, sleep threshold 0. |
| [PhysX · PGS](https://github.com/NVIDIA-Omniverse/PhysX) | Same runtime / 相同运行库 | Projected Gauss–Seidel, same iteration counts and materials. |
| [NVIDIA Warp · Lab](https://github.com/NVIDIA/warp) | [warp-lang 1.20.1](../../examples/warp_lab/kernels.py) · [WASM build](../warp.md) | Lab-authored CPU kernels, translation only, two substeps and 16 Jacobi passes for boxes, two passes for spheres. [Paired trials](data/warp.json) / 项目自编的浏览器 CPU 求解器，箱体轴对齐，无转动。计时不含 CUDA。 |
| [Rapier 3D](https://github.com/dimforge/rapier.js) | @dimforge/rapier3d-compat 0.21.0 | Embedded WASM, engine integration defaults, sleeping off. |
| [Jolt](https://github.com/jrouwe/JoltPhysics.js) | jolt-physics 1.1.2 | One collision step, two object layers, no helper threads. |
| [Bullet · Ammo.js](https://github.com/kripken/ammo.js/tree/c8779e60159d428f11ff1eb553dc9b6b6e2d317a) | c8779e6 | DBVT and sequential impulses, one explicit step. Square-root material coefficients account for product mixing. |
| [Bullet · Bullet TS](https://github.com/bhirbec/bullet-ts) | bullet-ts 0.2.1 · Bullet 3.25 | Same adapter as Ammo, different Bullet build and bindings / 共用适配器，底层构建不同。 |
| [MuJoCo](https://github.com/google-deepmind/mujoco/tree/4.2.0/wasm) | @mujoco/mujoco 4.2.0 | Free joints, MJCF, default compliant contacts. No direct restitution target / 柔性接触，没有直接对应的恢复系数。 |
| [Box3D](https://github.com/monteslu/box3d-wasm) | box3d-wasm 0.2.0 | Standard single-thread SIMD build, four internal substeps. |
| [Open Dynamics Engine](https://github.com/Ricku34/ODE.js) | odejs 1.1.0 · ODE 0.7 | Hash space, up to four contacts per pair, QuickStep. One joint group per worker, emptied each step. |
| [Cannon-es](https://github.com/pmndrs/cannon-es) | cannon-es 0.20.0 | Default contact material, zero linear and angular damping. |
| [OimoPhysics](https://github.com/saharan/OimoPhysics) | oimophysics 1.2.2 | Haxe-generated JavaScript, auto sleep off. Legacy npm release. |
| [Oimo.js](https://github.com/lo-th/Oimo.js) | oimo 1.0.9 | Earlier JavaScript port, scale 1, constraint reordering disabled. |
| [Crashcat](https://github.com/isaac-mason/crashcat) | crashcat 0.0.6 | Moving and fixed layers, unit mass, no sleep or damping. |
| [Goblin Physics](https://github.com/chandlerprall/GoblinPhysics) | goblinphysics 0.9.2 | Sweep and prune, iterative solver, one explicit step. |
| [Bearing 3D](https://github.com/getlowarc/bearing) | bearing-physics 1.5.2 | Default eight substeps. No additional workers or sleeping. |
| [Triforge](https://github.com/AftabIbrahimKazi/triforge/tree/5634dad92bdade9f47e55e4e1e2c608e36cef8e1/st-physics-core) | @triforge/physics-core 0.1.2 | Axis-aligned box approximation, default four substeps, no public box friction control. Check escapes / 箱体接触近似，注意越界。 |

## 2D

| Profile / 配置 | Pinned code / 固定版本 | Contact and solver settings / 接触与求解设置 |
| --- | --- | --- |
| [Rapier 2D](https://github.com/dimforge/rapier.js) | @dimforge/rapier2d-compat 0.21.0 | Native planar solver, embedded WASM. |
| [Box2D v3](https://github.com/Birch-san/box2d3-wasm) | box2d3-wasm 7.0.1 | Single-precision compat build, four substeps. Package version differs from the Box2D core version. |
| [Box2D v2](https://github.com/Birch-san/box2d-wasm) | box2d-wasm 7.0.0 | WebIDL, 8 velocity / 3 position iterations. |
| [LiquidFun](https://github.com/google/liquidfun) | liquidfun-wasm 7.0.0 | Same rigid-body protocol as Box2D v2, no particles / 仅测刚体，未启用粒子系统。 |
| [Box2D.ts](https://github.com/lusito/box2d.ts) | @box2d/core 0.11.0 | TypeScript port, 8 velocity / 3 position iterations. |
| [Planck.js](https://github.com/piqnt/planck.js) | planck 1.5.1 | JavaScript Box2D rewrite, 8 velocity / 3 position iterations. |
| [Matter.js](https://github.com/liabru/matter-js) | matter-js 0.20.0 | 100 px/m, ms time base, per-60-Hz velocity convention. Circles are polygons / 以多边形近似圆。 |
| [p2-es](https://github.com/pmndrs/p2-es) | p2-es 1.2.3 | Default contact material, damping and sleeping disabled. |
| [Chipmunk.js](https://github.com/josephg/Chipmunk-js) | chipmunk 6.1.2 | 100 px/m, product mixing. See compatibility notes below. |
| [Nape.js](https://github.com/NewKrok/nape-js) | @newkrok/nape-js 3.43.5 | 100 px/m. Density per 1,000 square units. The adapter checks every dynamic mass. |
| [PhysicsJS](https://github.com/wellcaffeinated/PhysicsJS) | physicsjs 0.7.0 | 100 px/m, ms, Verlet, sweep and prune, impulse response. Check stack displacement / 注意堆高偏移。 |
| [Bearing 2D](https://github.com/getlowarc/bearing) | bearing-physics 1.5.2 | 2D entry, 100 px/m, sleeping disabled. |
| [Nexus2D](https://www.npmjs.com/package/nexus-physics/v/1.0.1) | nexus-physics 1.0.1 | 100 px/m, four substeps. Boxes escaped after inter-layer contact / 多层接触后出现越界。 |
| [PhysEngine](https://github.com/XavierFabregat/PhysEngine/tree/v0.4.0) | @xavifabregat/physengine 0.4.0 | 100 px/m, per-shape materials and density. |
| [BumpR](https://github.com/1pizzateam/BumpR.js) | @1pizzateam/bumpr 1.3.0 | 100 px/m. Axis-aligned rectangles have no rotational degrees of freedom / 矩形无转动自由度。 |
| [Flare](https://github.com/grzott/flare-engine) | @flare-engine/dynamics 0.5.1 | Oriented boxes only. No ball results or proxy shapes / 只测箱体，球体实验留空。 |

## Coverage limits · 收录边界

No finite search establishes that every open-source project has been found. This snapshot favours redistributable browser implementations that work from the repository and standalone HTML. Extra wrappers around the same runtime, renderers, game engines without a standalone solver, pure intersection libraries and particle-only systems do not receive their own times.

下列是筛选时遇到的典型边界，未计入实测数目。没有为这些项目虚构浏览器跑分。

- [Newton Dynamics](https://github.com/MADEAPPS/newton-dynamics), [Project Chrono](https://github.com/projectchrono/chrono), [Avian](https://github.com/Jondolf/avian) and [Godot Physics](https://github.com/godotengine/godot) would require additional native or game-engine build work. No matching standalone browser binding was integrated here / 本次没有接入可独立发布的浏览器绑定。
- [NeDO Web Sim](https://github.com/scottstts/NeDO-Web-Sim) and [Force GPU](https://github.com/rock-biter/force) require a separate GPU protocol. CPU submission time alone would omit GPU completion / GPU 需要单独同步计时。
- [Aether 0.2.0](https://www.npmjs.com/package/aether-physics/v/0.2.0), [Pinertia](https://github.com/XIDA/pinertia), [2D Physics Engine](https://github.com/danyalready/2d-physics-engine) and [Verly.js](https://github.com/anuraghazra/Verly.js) target particles, pinball or other models without the required general box stack in the evaluated builds / 已检查的版本不符合通用箱体堆叠要求。
- Havok's web binary and packages with noncommercial-only usage terms were excluded from the open-source comparison / 未将闭源二进制或限非商业用途的包计入开源配置。

## Distribution and compatibility · 分发与兼容

- [Lockfile](../../package-lock.json) · [Browser build recipe](../../scripts/engines.mjs) · [Third-party notices](../../vendor/engines/) · [PhysX notices](../../vendor/physx/). The repository's MIT license applies to project code. Upstream files keep their own terms. The standalone edition embeds the notices as text.
- The [pinned Ammo build](https://github.com/kripken/ammo.js/tree/c8779e60159d428f11ff1eb553dc9b6b6e2d317a/builds) uses the upstream WASM and classic loader with an appended ESM default export. The original SHA-256 digests are `8481c5250507d3f2c0cecff7cc55a34727f52f96590a2304556a43ca4cf4e0b3` for the JS and `de36b300b25d244a79ae56ef0e7fee5efe2a3281f346a134945eef0b2fbaa5d8` for the WASM. These files and separately sourced license notices are retained across `npm run vendor`.
- [ODE.js sources and build files](https://github.com/Ricku34/ODE.js/tree/9c99bb0d8da9b127da2b0e9c8838a04e89fb1cbb) · [ODE BSD notice](../../vendor/engines/ode-LICENSE-BSD) · [LGPL 2.1](../../vendor/engines/ode-LICENSE). The loader adds an ESM export. The lab uses an empty reusable contact group because the 1.1.0 group destructor calls the single-joint destructor.
- Chipmunk's legacy npm engine field refers to Node 0.6.5. Only its browser library is bundled. The build removes an extra argument to the empty-static-tree callback that breaks no-floor trials. Bearing 3D omits resolution of an unused nested worker URL for file origins. The adapter sets zero helper threads.
- OimoPhysics and PhysicsJS are deprecated npm releases. The adapters run as dedicated workers and use local copies. No CDN, download-on-demand service, elevated browser permission or cross-origin isolation is required.
