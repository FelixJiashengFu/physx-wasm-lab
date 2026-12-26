# Browser measurements · 浏览器实测

[Protocol](README.md) · [实验方法](README.zh-CN.md) · [CSV / JSON](data/)

AMD Ryzen 9 9950X3D 16-Core Processor · win32 10.0.26300 x64 · Chromium 159.0.8154.113 (headless) · 2026-12-26

![48 boxes at 60 Hz, median and middle 50% of nine trials](timings.svg)

Each timing column shows the median **ms per step** for that many boxes. The other columns use the 48-box run at the indicated rate. Select a name to rerun that profile. The two dimensions have different layouts.

各箱数列为九轮平均步耗时的中位数，单位为 **毫秒/步**。其余列取自同频率下的 48 箱测试。点击配置名可复测。二维和三维的布局不同。

† Displaced stack / 堆高偏离 · ‡ Escaped bodies / 箱体越界 · \* Still moving / 仍在移动 · — Unsupported / 不支持

Δr = endpoint error at 1 s / 抛体末端位置误差 · e₁ = rebound estimate / 首次反弹估计 · e₂ = collision speed ratio / 碰撞相对速率比 · ȳ = final mean centre height / 末帧平均中心高度

## 3D · 60 Hz

| Profile / 配置 | Version | 24 | 48 | 96 | 192 | Δr mm | e₁ | e₂ | ȳ m | Out / 越界 |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| [PhysX · TGS](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=3&a=physx&hz=60&trials=9) | 5.12.0 | 0.046 | 0.069 | 0.131 | 0.389 | 8.172 | 0.700 | 0.800 | 2.999 | 0 |
| [PhysX · PGS](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=3&a=physx-pgs&hz=60&trials=9) | 5.12.0 | 0.037 | 0.055 | 0.141 | 0.277 | 81.750 | 0.714 | 0.800 | 2.997 | 0 |
| [Rapier 3D](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=3&a=rapier3d&hz=60&trials=9) | 0.21.0 | 0.069 | 0.146 | 0.237 | 0.536 | 20.434 | 0.692 | 0.800 | 2.995 | 0 |
| [Jolt](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=3&a=jolt&hz=60&trials=9) | 1.1.2 | 0.239 | 0.491 | 0.912 | 1.978 | 81.750 | 0.702 | 0.800 | 2.926 | 0 |
| [Bullet · Ammo.js](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=3&a=ammo&hz=60&trials=9) | c8779e6 | 0.056 | 0.115 | 0.278 | 0.463 | 81.750 | 0.708 | 0.800 | 2.998 | 0 |
| [Bullet · Bullet TS](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=3&a=bullet&hz=60&trials=9) | 0.2.1 | 0.048 | 0.113 | 0.233 | 0.507 | 81.750 | 0.708 | 0.800 | 2.998 | 0 |
| [MuJoCo](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=3&a=mujoco&hz=60&trials=9) | 4.2.0 | 0.109 | 0.248 | 0.415 | 0.979 | 81.750 | 0.061 | 0.316 | 2.999 | 0 |
| [Box3D](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=3&a=box3d&hz=60&trials=9) | 0.2.0 | 0.038 | 0.058 | 0.138 | 0.226 | 20.434 | 0.694 | 0.800 | 2.995 | 0 |
| [ODE.js](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=3&a=ode&hz=60&trials=9) | 1.1.0 | 0.436 | 0.762 | 1.633 | 3.122 | 81.750 | 0.701 | 0.799 | 2.998 | 0 |
| [Cannon-es](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=3&a=cannon&hz=60&trials=9) | 0.20.0 | 0.242 | 0.521 | 1.064 | 2.240 | 81.750 | 0.581 | 0.969 | 2.991 | 0 |
| [OimoPhysics](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=3&a=oimophysics&hz=60&trials=9) | 1.2.2 | 0.073 | 0.119 | 0.322 | 0.705 | 81.750 | 0.714 | 0.800 | 2.993 | 0 |
| [Oimo.js](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=3&a=oimo&hz=60&trials=9) | 1.0.9 | 0.061 | 0.087 | 0.241 | 0.496 | 81.750 | 0.714 | 0.800 | 2.982 | 0 |
| [Crashcat](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=3&a=crashcat&hz=60&trials=9) | 0.0.6 | 0.093 | 0.174 | 0.352 | 0.670 | 81.750 | 0.702 | 0.800 | 2.926 | 0 |
| [Goblin Physics](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=3&a=goblin&hz=60&trials=9) | 0.9.2 | 0.454\* | 0.944 | 2.231 | 5.051 | 81.750 | 0.702 | 0.800 | 2.992 | 0 |
| [Bearing 3D](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=3&a=bearing3d&hz=60&trials=9) | 1.5.2 | 0.122 | 0.259 | 0.420 | 0.916 | 10.219 | 0.698 | 0.800 | 2.998 | 0 |
| [Triforge](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=3&a=triforge&hz=60&trials=9) | 0.1.2 | 0.023‡ | 0.067‡ | 0.309‡ | 0.953‡ | 20.438 | 0.694 | 0.800 | -32.370 | 48 |

## 2D · 60 Hz

| Profile / 配置 | Version | 24 | 48 | 96 | 192 | Δr mm | e₁ | e₂ | ȳ m | Out / 越界 |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| [Rapier 2D](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=2&a=rapier2d&hz=60&trials=9) | 0.21.0 | 0.042 | 0.049 | 0.099 | 0.255 | 20.434 | 0.692 | 0.800 | 2.994 | 0 |
| [Box2D v3](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=2&a=box2d3&hz=60&trials=9) | 7.0.1 | 0.024 | 0.038 | 0.064 | 0.081 | 20.434 | 0.692 | 0.800 | 2.994 | 0 |
| [Box2D v2](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=2&a=box2d&hz=60&trials=9) | 7.0.0 | 0.019 | 0.037 | 0.087 | 0.136 | 81.750 | 0.716 | 0.800 | 3.044 | 0 |
| [LiquidFun](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=2&a=liquidfun&hz=60&trials=9) | 7.0.0 | 0.020 | 0.042 | 0.087 | 0.171 | 81.750 | 0.716 | 0.800 | 3.044 | 0 |
| [Box2D.ts](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=2&a=box2dts&hz=60&trials=9) | 0.11.0 | 0.062 | 0.186 | 0.339 | 0.715 | 81.750 | 0.716 | 0.800 | 3.042 | 0 |
| [Planck.js](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=2&a=planck&hz=60&trials=9) | 1.5.1 | 0.069 | 0.144 | 0.307 | 0.678 | 81.750 | 0.716 | 0.800 | 3.042 | 0 |
| [Matter.js](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=2&a=matter&hz=60&trials=9) | 0.20.0 | 0.021 | 0.042 | 0.090 | 0.173 | 81.750 | 0.679 | 0.796 | 2.978 | 0 |
| [p2-es](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=2&a=p2&hz=60&trials=9) | 1.2.3 | 0.064 | 0.109 | 0.244 | 0.541 | 81.750 | 0.701 | 0.799 | 2.971 | 0 |
| [Chipmunk.js](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=2&a=chipmunk&hz=60&trials=9) | 6.1.2 | 0.033 | 0.073 | 0.148 | 0.347 | 81.750 | 0.702 | 0.800 | 2.995 | 0 |
| [Nape.js](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=2&a=nape&hz=60&trials=9) | 3.43.5 | 0.034 | 0.077 | 0.162 | 0.359 | 81.750 | 0.702 | 0.800 | 2.993 | 0 |
| [PhysicsJS](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=2&a=physicsjs&hz=60&trials=9) | 0.7.0 | 0.557† | 1.253† | 2.836† | 5.786† | 81.750 | 0.685 | 0.800 | 1.545 | 0 |
| [Bearing 2D](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=2&a=bearing2d&hz=60&trials=9) | 1.5.2 | 0.048 | 0.078 | 0.191 | 0.371 | 10.219 | 0.693 | 0.800 | 2.998 | 0 |
| [Nexus2D](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=2&a=nexus&hz=60&trials=9) | 1.0.1 | 0.042‡ | 0.124‡ | 0.381‡ | 1.832‡ | 20.437 | 0.698 | 0.800 | 24.637 | 42 |
| [PhysEngine](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=2&a=physengine&hz=60&trials=9) | 0.4.0 | 0.062 | 0.113 | 0.244 | 0.515 | 81.750 | 0.702 | 0.800 | 2.998 | 0 |
| [BumpR](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=2&a=bumpr&hz=60&trials=9) | 1.3.0 | 0.017† | 0.068† | 0.248† | 0.979† | 81.750 | 0.686 | 0.800 | 2.519 | 0 |
| [Flare](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=2&a=flare&hz=60&trials=9) | 0.5.1 | 0.015 | 0.033 | 0.070 | 0.149 | — | — | — | 2.967 | 0 |

24 × 60 Hz [CSV](data/engines-24-60.csv) / [JSON](data/engines-24-60.json) · 48 × 60 Hz [CSV](data/engines-48-60.csv) / [JSON](data/engines-48-60.json) · 96 × 60 Hz [CSV](data/engines-96-60.csv) / [JSON](data/engines-96-60.json) · 192 × 60 Hz [CSV](data/engines-192-60.csv) / [JSON](data/engines-192-60.json)

## 3D · 120 Hz

| Profile / 配置 | Version | 24 | 48 | 96 | 192 | Δr mm | e₁ | e₂ | ȳ m | Out / 越界 |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| [PhysX · TGS](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=3&a=physx&hz=120&trials=9) | 5.12.0 | 0.046 | 0.083 | 0.147 | 0.280 | 4.071 | 0.698 | 0.800 | 3.000 | 0 |
| [PhysX · PGS](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=3&a=physx-pgs&hz=120&trials=9) | 5.12.0 | 0.036 | 0.055 | 0.092 | 0.202 | 40.875 | 0.710 | 0.800 | 2.999 | 0 |
| [Rapier 3D](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=3&a=rapier3d&hz=120&trials=9) | 0.21.0 | 0.080 | 0.127 | 0.220 | 0.412 | 10.224 | 0.697 | 0.800 | 2.995 | 0 |
| [Jolt](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=3&a=jolt&hz=120&trials=9) | 1.1.2 | 0.061 | 0.128 | 0.245 | 0.446 | 40.875 | 0.698 | 0.800 | 2.991 | 0 |
| [Bullet · Ammo.js](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=3&a=ammo&hz=120&trials=9) | c8779e6 | 0.060 | 0.109 | 0.231 | 0.432 | 40.875 | 0.703 | 1.000 | 2.999 | 0 |
| [Bullet · Bullet TS](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=3&a=bullet&hz=120&trials=9) | 0.2.1 | 0.048 | 0.097 | 0.206 | 0.385 | 40.875 | 0.699 | 1.000 | 2.999 | 0 |
| [MuJoCo](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=3&a=mujoco&hz=120&trials=9) | 4.2.0 | 0.082 | 0.145 | 0.282 | 0.433 | 40.875 | 0.051 | 0.179 | 3.000 | 0 |
| [Box3D](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=3&a=box3d&hz=120&trials=9) | 0.2.0 | 0.036 | 0.069 | 0.104 | 0.208 | 10.223 | 0.697 | 0.800 | 2.995 | 0 |
| [ODE.js](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=3&a=ode&hz=120&trials=9) | 1.1.0 | 0.412 | 0.779 | 1.404 | 2.838 | 40.875 | 0.696 | 0.799 | 2.999 | 0 |
| [Cannon-es](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=3&a=cannon&hz=120&trials=9) | 0.20.0 | 0.238 | 0.432 | 1.063 | 2.119 | 40.875 | 0.739 | 0.969 | 2.998 | 0 |
| [OimoPhysics](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=3&a=oimophysics&hz=120&trials=9) | 1.2.2 | 0.059 | 0.122 | 0.287 | 0.628 | 40.875 | 0.704 | 0.800 | 2.992 | 0 |
| [Oimo.js](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=3&a=oimo&hz=120&trials=9) | 1.0.9 | 0.046 | 0.090 | 0.191 | 0.444 | 40.875 | 0.704 | 0.800 | 2.988 | 0 |
| [Crashcat](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=3&a=crashcat&hz=120&trials=9) | 0.0.6 | 0.048 | 0.107 | 0.214 | 0.442 | 40.875 | 0.698 | 0.800 | 2.991 | 0 |
| [Goblin Physics](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=3&a=goblin&hz=120&trials=9) | 0.9.2 | 0.336 | 0.571 | 1.611 | 3.566 | 40.875 | 0.698 | 0.800 | 3.029 | 0 |
| [Bearing 3D](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=3&a=bearing3d&hz=120&trials=9) | 1.5.2 | 0.102 | 0.197 | 0.399 | 0.805 | 5.109 | 0.699 | 0.800 | 3.000 | 0 |
| [Triforge](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=3&a=triforge&hz=120&trials=9) | 0.1.2 | 0.015‡ | 0.050‡ | 0.189‡ | 1.077‡ | 10.219 | 0.697 | 0.800 | -32.011 | 48 |

## 2D · 120 Hz

| Profile / 配置 | Version | 24 | 48 | 96 | 192 | Δr mm | e₁ | e₂ | ȳ m | Out / 越界 |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| [Rapier 2D](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=2&a=rapier2d&hz=120&trials=9) | 0.21.0 | 0.043 | 0.068 | 0.102 | 0.223 | 10.224 | 0.697 | 0.800 | 2.994 | 0 |
| [Box2D v3](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=2&a=box2d3&hz=120&trials=9) | 7.0.1 | 0.021 | 0.024 | 0.061 | 0.097 | 10.223 | 0.697 | 0.800 | 2.994 | 0 |
| [Box2D v2](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=2&a=box2d&hz=120&trials=9) | 7.0.0 | 0.018 | 0.040 | 0.060 | 0.128 | 40.875 | 0.701 | 0.800 | 3.049 | 0 |
| [LiquidFun](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=2&a=liquidfun&hz=120&trials=9) | 7.0.0 | 0.018 | 0.037 | 0.060 | 0.141 | 40.875 | 0.701 | 0.800 | 3.049 | 0 |
| [Box2D.ts](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=2&a=box2dts&hz=120&trials=9) | 0.11.0 | 0.074 | 0.110 | 0.215 | 0.438 | 40.875 | 0.701 | 0.800 | 3.049 | 0 |
| [Planck.js](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=2&a=planck&hz=120&trials=9) | 1.5.1 | 0.063 | 0.127 | 0.231 | 0.458 | 40.875 | 0.701 | 0.800 | 3.049 | 0 |
| [Matter.js](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=2&a=matter&hz=120&trials=9) | 0.20.0 | 0.016 | 0.036 | 0.051 | 0.127 | 40.875 | 0.689 | 0.796 | 2.994 | 0 |
| [p2-es](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=2&a=p2&hz=120&trials=9) | 1.2.3 | 0.045 | 0.103 | 0.151 | 0.340 | 40.875 | 0.692 | 0.797 | 2.979 | 0 |
| [Chipmunk.js](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=2&a=chipmunk&hz=120&trials=9) | 6.1.2 | 0.024 | 0.039 | 0.116 | 0.213 | 40.875 | 0.698 | 0.800 | 2.997 | 0 |
| [Nape.js](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=2&a=nape&hz=120&trials=9) | 3.43.5 | 0.030 | 0.045 | 0.091 | 0.211 | 40.875 | 0.696 | 0.800 | 2.994 | 0 |
| [PhysicsJS](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=2&a=physicsjs&hz=120&trials=9) | 0.7.0 | 0.363† | 0.550† | 1.058† | 2.674† | 40.875 | 0.689 | 0.800 | 2.258 | 0 |
| [Bearing 2D](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=2&a=bearing2d&hz=120&trials=9) | 1.5.2 | 0.043 | 0.063 | 0.155 | 0.269 | 5.109 | 0.694 | 0.800 | 3.000 | 0 |
| [Nexus2D](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=2&a=nexus&hz=120&trials=9) | 1.0.1 | 0.036‡ | 0.089‡ | 0.344‡ | 1.489‡ | 10.219 | 0.699 | 0.800 | 21.367 | 35 |
| [PhysEngine](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=2&a=physengine&hz=120&trials=9) | 0.4.0 | 0.056 | 0.077 | 0.183 | 0.481 | 40.875 | 0.698 | 0.800 | 3.000 | 0 |
| [BumpR](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=2&a=bumpr&hz=120&trials=9) | 1.3.0 | 0.025 | 0.078 | 0.205 | 0.771 | 40.875 | 0.696 | 0.800 | 2.880 | 0 |
| [Flare](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?dim=2&a=flare&hz=120&trials=9) | 0.5.1 | 0.013 | 0.029 | 0.063 | 0.116 | — | — | — | 2.979 | 0 |

24 × 120 Hz [CSV](data/engines-24-120.csv) / [JSON](data/engines-24-120.json) · 48 × 120 Hz [CSV](data/engines-48-120.csv) / [JSON](data/engines-48-120.json) · 96 × 120 Hz [CSV](data/engines-96-120.csv) / [JSON](data/engines-96-120.json) · 192 × 120 Hz [CSV](data/engines-192-120.csv) / [JSON](data/engines-192-120.json)
