# NVIDIA Warp in PhysX Lab · 星系近掠与引擎对比

[Flyby](https://felixjiashengfu.github.io/physx-wasm-lab/warp.html?lang=en) · [星系近掠](https://felixjiashengfu.github.io/physx-wasm-lab/warp.html?lang=zh) · [PhysX vs Warp](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=en&dim=3&a=physx&b=warp) · [对比实验](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=zh&dim=3&a=physx&b=warp)

## What runs where · 运行方式

The lab defines five [NVIDIA Warp](https://github.com/NVIDIA/warp) kernels in [Python](../examples/warp_lab/kernels.py). The [build script](../examples/warp_lab/build_wasm.py) takes Warp 1.20.1's generated CPU C++, adds a [small interface](../examples/warp_lab/browser.cpp) and compiles the result with Clang and wasm-ld. This project maintains the browser port. The pinned build depends on Warp's internal code generator. Review its ABI before changing the version.

- **Web or standalone HTML** runs the checked-in [WebAssembly module](../vendor/engines/warp.wasm) locally on the CPU. The only imports are sine and cosine for initializing the disks. Three.js displays the particles, with Canvas 2D as a fallback. No Python, GPU service or simulation recordings are needed.
- **Native Python** uses Warp's own runtime and `wp.launch` on a CPU or CUDA device. The browser benchmark reports CPU WebAssembly times only.

项目用 Python 和 [Warp 内核接口](https://nvidia.github.io/warp/stable/user_guide/basics.html)实现五个计算内核。网页与离线 HTML 在本机 CPU 上运行项目编译的 WASM，三维显示由 Three.js 完成，无 WebGL 2 时使用 Canvas 2D。每次调整参数都会重新计算。Python 示例可在本机 CPU 或 NVIDIA CUDA 设备上运行同一份内核。网页显示的步耗时仅来自浏览器。

## Two synchronized runs · 双组对照

[Compare disk tilts](https://felixjiashengfu.github.io/physx-wasm-lab/warp.html?lang=en&tilt=25&vs=155&frame=600&paused=1) · [同一时刻查看顺行与逆行](https://felixjiashengfu.github.io/physx-wasm-lab/warp.html?lang=zh&tilt=25&vs=155&frame=600&paused=1)

Use **Compare tilts** for two independently integrated skies. They share one camera, particle count, closest approach, mass ratio and step size. The paired graph tracks companion B in each sky. CSV includes both populations, both tilts and the signed difference in B percentage points. PNG labels both views. The **Tilt sweep** worker evaluates 15 angles at 161 times. Click a row to replay one result or compare the two extremes. Stop and resume while keeping the same settings. Changing a shared physical setting clears the old sweep.

「双组对照」同步视角、时间和比例尺。曲线展示两组伴星系 B 的远距离粒子比例，相减得到百分点差。PNG 标出各自倾角，CSV 保留两组读数。「倾角扫描」在独立线程内运行，点击色带可重放对应取样时刻，也可自动对比最高与最低两组。保留共同设置时可暂停续算。查看[步长复算和适用范围](quantitative.md)。

## Tidal experiment · 潮汐实验

Open [step 600](https://felixjiashengfu.github.io/physx-wasm-lab/warp.html?lang=en&frame=600&paused=1) and compare **Prograde** (25°), **Polar** (90°) and **Retrograde** (155°). These presets change only the companion's disk inclination. Tracers keep their original colour. With the defaults, 37.63% of the orange population is farther than 15 kpc from its original centre in the prograde case, compared with 11.25% in the retrograde case. The blue fraction stays at 33.99%. The distance criterion does not establish escape or capture.

在[第 600 步](https://felixjiashengfu.github.io/physx-wasm-lab/warp.html?lang=zh&frame=600&paused=1)切换**顺行、极向和逆行**，只改变伴星系的盘面倾角。默认顺行和逆行时，距伴星系中心超过 15 kpc 的橙色粒子分别占 37.63% 和 11.25%，蓝色粒子对应比例均为 33.99%。颜色标记初始归属，距离阈值不能判定粒子是否逃逸或被俘获。拖动时间轴或点击曲线可查看某一时刻，按 P 播放或暂停，按句点前进一步，按 C 恢复视角。

- **Orbit.** Two prescribed point masses follow a parabolic relative orbit about their barycentre. The [host code](../src/warp/encounter.js) inverts [Barker's equation](https://orbital-mechanics.space/time-since-periapsis-and-keplers-equation/parabolic-trajectories) using the pericentre distance and total mass. The primary mass is 10¹¹ nominal solar masses. Length is measured in 10 kpc, with a time unit of about 47.1483 Myr from [GM☉ and the parsec](https://docs.astropy.org/en/stable/constants/).
- **Tracers.** The two disks receive equal sample counts independent of the mass ratio. Initial radii are uniform from 0.4 to 12 kpc, so the surface density increases toward the centre. Each point starts near a circular orbit in its own softened potential. Both moving centres then attract it, using Plummer softening of 1.2 kpc. Velocity Verlet uses 1, 2 or 4 substeps per frame. Each frame spans 1/120 of a time unit. The 960 frames cover −141.4 to +235.7 Myr. Closest approach occurs at step 360.
- **Limits.** This restricted encounter follows the approach of [Toomre & Toomre (1972)](https://ntrs.nasa.gov/citations/19730032576). The massless tracers have no mutual gravity or effect on the prescribed orbit. Gas, dynamical friction and stellar evolution are omitted. The model illustrates tidal tails and bridges during one passage.
- **Output.** Samples are taken every six outer frames. CSV stops at the selected frame and includes it even between regular samples. PNG saves the current camera view. Pausing writes the selected step and initial settings to the URL. Reverse seeks restore positions and velocities, then advance the same kernels.

主星系质量为 10¹¹ 个太阳质量，两中心沿预设的抛物线绕质心掠过，每个星系各占一半粒子。示踪粒子受两个运动中心的引力作用，软化长度为 1.2 kpc。每帧约 0.393 Myr，由 1、2 或 4 次速度 Verlet 积分推进。共 960 帧，第 360 帧到达最近点。示踪粒子不相互作用，模型也不包含气体、动力摩擦或星系并合。CSV 每六帧采样并额外保留所选帧，PNG 保存当前视角。暂停后可复制带有参数和步数的网址。

## Paired browser runs

[Raw totals and measurements · 原始数据](benchmarks/data/warp.json) · [Protocol · 测试协议](benchmarks/README.md) · [Original archive · 原始归档](benchmarks/results.md)

2026-12-27 UTC · Ryzen 9 9950X3D · Windows x64 · headless Chromium 159.0.8154.113. The table reports the median and interquartile range of **milliseconds per outer step** over nine fresh trials per profile and setting. The 144 trials below are separate from the earlier 2,304. The measurement interval excludes module loading, world setup, recording and rendering.

| Hz | Boxes / 箱数 | PhysX TGS | TGS Q1–Q3 | Warp · Lab | Warp Q1–Q3 |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 60 | 24 | 0.0539 | 0.0517–0.0556 | 0.0250 | 0.0250–0.0261 |
| 60 | 48 | 0.0883 | 0.0739–0.0961 | 0.0361 | 0.0356–0.0361 |
| 60 | 96 | 0.1739 | 0.1667–0.1761 | 0.1194 | 0.1161–0.1217 |
| 60 | 192 | 0.3583 | 0.3406–0.3772 | 0.2039 | 0.2022–0.2256 |
| 120 | 24 | 0.0514 | 0.0503–0.0522 | 0.0208 | 0.0175–0.0228 |
| 120 | 48 | 0.0944 | 0.0892–0.0953 | 0.0531 | 0.0456–0.0539 |
| 120 | 96 | 0.1853 | 0.1819–0.1878 | 0.1156 | 0.0917–0.1186 |
| 120 | 192 | 0.2725 | 0.2681–0.2750 | 0.2450 | 0.2142–0.2700 |

**Interpretation.** Warp is a programming framework. This lab's solver implements the four comparison cases using translation only. It integrates gravity, finds neighbouring pairs, then projects overlaps and applies normal impulses and friction. Boxes remain axis-aligned. There are two substeps and 16 parallel Jacobi passes per substep for boxes, two passes for spheres. PhysX also solves rotational dynamics. These different workloads preclude an overall engine or GPU speed ranking. All 16 recordings had zero escaped boxes.

**如何解读。** 表格为每组九轮的平均步耗时中位数及四分位区间，单位为毫秒/步。Warp 是编程框架，表中测量的是项目用 Warp 编写的简化求解器。每步分两个子步，执行重力积分、邻近对搜索、重叠修正、法向冲量与摩擦计算。箱体始终轴对齐，每个子步做 16 次 Jacobi 迭代，球体做两次。PhysX 还求解转动，两者的计算量不同。表中数据不能用于推断通用引擎性能或 CUDA 加速比。两种配置各八组回放均无箱体越界。

## Reproduce · 本机复算

Use Node.js 22+ and a browser to run the shipped build. The paired matrix writes new files into `output/`. The archived files stay unchanged. 浏览器无需 Python 环境，以下命令构建离线版、测试交互并复测两组配置。

```sh
npm ci
npm run test:warp
npm run benchmark:matrix -- physx warp
npm run check:warp-study
```

For native runs, use an isolated Python 3.12 environment with the [pinned dependencies](../examples/warp_lab/requirements.txt). Choose `--device cpu` for CPU-only machines. The example creates a new CSV and refuses to overwrite an existing file. 使用 Python 3.12 虚拟环境运行原生版本。CUDA 需要兼容的 NVIDIA 驱动。页面底部可展开查看与当前设置一致的命令。

```sh
python -m pip install -r examples/warp_lab/requirements.txt
python examples/warp_lab/native.py --device cpu --steps 600 --csv flyby-cpu.csv
python examples/warp_lab/native.py --device cuda --stars 32768 --peri 14 --ratio 0.8 --tilt 155 --steps 600 --csv flyby-retrograde.csv
python examples/warp_lab/native.py --device cpu --substeps 4 --steps 600 --csv flyby-fine.csv
python tests/warp-native.py
```

The optional [parity test](../tests/warp-native.py) checks every recorded 3D coordinate at 60 Hz with 24 boxes and three flybys with 161 samples each (one, two and four substeps) against the shipped module. It tests native CPU and the first CUDA device when available. The tolerances are 0.00002 m for coordinates and 0.05 percentage points for the outer fractions. Float rounding can vary by device. 原生核对覆盖四项实验的逐帧坐标和三档步长的 483 个星系采样时刻，允许不同平台的浮点舍入差异。

Only developers changing the kernels need to rebuild the WASM file. Run `python examples/warp_lab/build_wasm.py` with Python and Node available, then repeat the parity and browser tests. The archived snapshot records the SHA-256 of the measured binary. A changed binary requires a fresh paired snapshot. [Warp license](../vendor/engines/warp-LICENSE.txt) · [Notice](../vendor/engines/warp-NOTICE).
