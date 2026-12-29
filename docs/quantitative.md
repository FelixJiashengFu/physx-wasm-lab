# Measurements you can reproduce · 定量实验与复算

[English guide](../README.md) · [中文指南](../README.zh-CN.md) · [Offline HTML](https://github.com/FelixJiashengFu/physx-wasm-lab/releases/latest/download/PhysX-Lab.html)

These examples use the released browser kernels. A simulation, an ideal prediction and the difference between two runs answer different questions. The examples below record the inputs as well as the results.

以下数据来自浏览器可运行的仿真内核。三种读数分别回答不同的问题。测量值描述模型运行结果，理论值描述理想化条件，改变求解器或步长得到的差值反映结果对设置的敏感度。

## 1. Tilt and tidal tails · 倾角与潮汐尾

[Compare 25° and 155°](https://felixjiashengfu.github.io/physx-wasm-lab/warp.html?lang=en&tilt=25&vs=155&frame=600&paused=1) · [打开中文同帧对照](https://felixjiashengfu.github.io/physx-wasm-lab/warp.html?lang=zh&tilt=25&vs=155&frame=600&paused=1) · [Paired CSV](../examples/warp-pair.csv)

Each run has two disks. Blue always denotes the original primary population A, orange the original companion population B. The labels above each sky give the tilt and the fraction of B farther than 15 kpc from its original centre. Both runs use identical initial random draws at the same count. Their position and velocity buffers are independent. Rotate or zoom once to move both cameras together.

每组实验各有两个星盘。蓝色始终代表原属主星系 A 的粒子，橙色代表原属伴星系 B 的粒子。两组独立计算位置和速度，共用时间、视角和比例尺。图例显示 B 中距原中心超过 15 kpc 的比例。这个距离判据不能判断粒子是否逃逸或被俘获。

![Two runs at identical scale and time](gallery/warp-en.png)

At a closest approach of 14 kpc and B/A mass ratio of 0.8, frame 600 is **94.30 Myr after closest passage**. With 32,768 tracers and one step per frame, 25° gives 37.6343% and 155° gives 11.2549%. Their difference is **26.3794 percentage points**. A remains at 33.99% in both runs. Click **Run 15 tilts** for a time map, then use **Compare extremes** to open the highest and lowest measured rows at the chosen time.

近心距 14 kpc，质量比 0.8。点击「扫描 15 个倾角」，再把取样时刻移到第 600 帧。此时网格中的最高值为 0° 的 39.30%，最低值为 135° 的 8.44%。180° 时又回升到 15.73%。横向是相对最近点的时间，每行是一次独立模拟。倾角间距不完全相等，极值只在所列角度中选取。

![15 tilts and 161 times, with the frame 600 column selected](gallery/tilt-map-zh.png)

**Does the contrast survive a smaller integration step?** The [180 runs](../examples/warp-refinement.csv) cover 15 tilts, four tracer counts and three integration settings. Each entry below is the 25° minus 155° companion fraction at frame 600, in percentage points. All settings produced the same sign. The minimum among these 15 angles occurred at 135° in all 12 grids.

**细化步长后的结果。** 下表为第 600 帧 25° 减去 155° 的占比差，单位为百分点。每个外帧约 0.393 Myr。子步数增加时，同一帧的物理时刻不变。每次子步都重新计算星系中心的解析位置。

| Tracers per run / 每组粒子 | 1 step | 2 steps | 4 steps |
| ---: | ---: | ---: | ---: |
| 4,096 | 26.807 | 26.855 | 26.855 |
| 16,384 | 27.539 | 27.539 | 27.539 |
| 32,768 | 26.379 | 26.373 | 26.367 |
| 65,536 | 26.474 | 26.474 | 26.474 |

The largest absolute difference between one and four steps at fixed count and tilt over all 161 sampled times was 0.0977 percentage points. Four steps is a finer numerical comparison. The experiment uses deterministic tracers, and different counts change the sampled populations. It supplies no statistical confidence interval. See the [restricted model](warp.md) for the assumptions about gravity, gas and orbital back-reaction.

固定倾角和粒子数，逐一比较 161 个采样时刻，单步与四子步的 B 占比最大绝对差约 0.0977 个百分点。四子步仍有数值误差。改变粒子数也会改变抽样粒子，表格不代表置信区间。模型不含星盘自引力或气体动力学。查看[完整热图数据](../examples/warp-tilts.csv)和[模型说明](warp.md)。

## 2. When do the solvers diverge? · 从哪一帧开始分开？

[Inspect frame 46](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=en&dim=3&a=physx&b=warp&case=stack&count=48&hz=60&trials=9&chart=gap&frame=46) · [打开第 46 帧](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=zh&dim=3&a=physx&b=warp&case=stack&count=48&hz=60&trials=9&chart=gap&frame=46) · [181 frames](../examples/physx-warp-stack.csv)

For each frame and each matched body, take the Euclidean distance between the two recorded centres. The chart uses the square root of the mean of their squared distances. The second curve is the largest individual distance. Matching uses creation order, never nearest neighbours. Body IDs start at 1. Rotation and the static floor do not enter these distances.

同一帧按创建顺序配对，逐个计算中心距离，取均方根（RMS）和最大值。静态地面与姿态角不参与计算。点击「首次超限」跳到 RMS 严格大于指定阈值的第一帧，点击「RMS 峰值」跳到最早的最大值。圆圈标出该帧差异最大的物体，编号从 1 开始。

| 48 boxes / 60 Hz | Frame / 帧 | Time / 时间 | RMS | Max / 最大 | Body / 编号 |
| --- | ---: | ---: | ---: | ---: | ---: |
| First above 1 mm / 首次超过 1 mm | 8 | 0.133 s | 1.09 mm | 1.09 mm | 1 |
| Peak RMS / 峰值 | 46 | 0.767 s | 23.18 mm | 54.41 mm | 42 |
| End / 结束 | 180 | 3.000 s | 12.05 mm | 25.73 mm | 46 |

At frame 46 the mean heights differ by only 1.98 mm. At frame 180 both round to 2.999 m. A scalar mean can hide large individual motions. The Warp profile keeps boxes axis-aligned, while PhysX also integrates rotation. This gap cannot determine which motion is closer to a physical experiment.

第 46 帧两组平均高度仅差 1.98 mm。第 180 帧，平均高度保留三位小数均为 2.999 m。Warp 箱体只平移，PhysX 还会求解转动。两者的差异不能单独判定物理准确性。耗时仍只统计独立的箱体步进试验，回放和诊断不计入。

If you stop a rerun, any restored rows are marked **Previous**. Interactive CSV and JSON include a completion timestamp (`recordedAt`) and a `retained` flag. Changing the workload or rate clears old rows.

中止批量重测时，恢复的旧数据会标为「旧记录」。交互式导出的 CSV 和 JSON 含记录完成时间 `recordedAt` 和保留标记 `retained`。更改负载或步频会清空旧记录。

**Ideal error** compares each engine with the ballistic solution, repeated instantaneous rebounds at fixed restitution or a one-dimensional impulse between two balls. The stack has no analytical trace here. The diagnostic CSV leaves the corresponding columns empty. A failed or unsupported pair does not produce a comparison curve.

「理想解误差」分别将每个引擎与无阻力抛体、固定恢复系数的瞬时反弹、一维双球碰撞对照。箱体堆叠不提供解析解，导出时相关列留空。如果任一侧缺少当前实验的轨迹，页面只显示可用读数。

## 3. Step-size sensitivity · 步频敏感度

[Open a two-rate sweep](https://felixjiashengfu.github.io/physx-wasm-lab/measure.html?scene=wave&lang=en&paused=1&sweep=length&sweepRate=both&sweepCount=9) · [打开双步频扫参](https://felixjiashengfu.github.io/physx-wasm-lab/measure.html?scene=wave&lang=zh&paused=1&sweep=length&sweepRate=both&sweepCount=9)

Choose **Run sweep**. For each value, TGS and PGS start from fresh worlds at 60 and 120 Hz. Changing the rate preserves the duration in seconds. The step-difference tab subtracts the 60 Hz reading from 120 Hz for the same parameter and solver. The residual tab subtracts the ideal prediction from each measurement. The 120 Hz rows carry the paired difference in CSV. Missing readings stay blank. The ideal model can predict a result beyond the simulation time limit.

点击「运行实验」。每个参数点均让 TGS 和 PGS 在两档步频下从初始状态重算，仿真时长不变。「120 Hz − 60 Hz」只比较同一求解器、同一参数点，CSV 将差值写在 120 Hz 行。「测量值 − 理论值」保留差值方向。超时未测得的数值与对应差值留空，理论预测可以超出仿真时间窗口。

![Two solver settings at 60 and 120 Hz](gallery/sweep-en.png)

| Trials / 试验 | Variable / 参数 | Duration | Readings / 有读数 | Reference / 理论模型 |
| --- | --- | ---: | ---: | --- |
| [Bridge / 桥梁](../examples/step-rates/bridge.csv) | 2–50 kg | 6 s | 36/36 | — |
| [Tower / 振动塔](../examples/step-rates/quake.csv) | 4–12 floors | 8 s | 36/36 | — |
| [Pendulum / 摆波](../examples/step-rates/wave.csv) | 3.2–4.8 m | 10 s | 36/36 | Finite amplitude / 有限摆角 |
| [Projectile / 斜抛](../examples/step-rates/projectile.csv) | 15–75° | 8 s | 36/36 | Ballistic / 无阻力 |
| [Incline / 斜面](../examples/step-rates/incline.csv) | μ = 0–1 | 8 s | 20/36 | Coulomb friction / 库仑摩擦 |
| [Carts / 碰撞](../examples/step-rates/collision.csv) | e = 0–1 | 4 s | 36/36 | Momentum and restitution / 动量与恢复系数 |

Nine slider settings per experiment yield **216 simulations and 200 readings**. Sled A stayed short of the finish for all 16 trials at μ = 0.63, 0.75, 0.88 and 1.00. At 50 kg, PGS bridge sag changed from 24.3265 to 22.7160 cm. Contact resolution, constraint iterations and the sampling of peaks can all affect these differences. These are teaching models only.

每项取 9 个滑块刻度，共 216 次仿真。斜面上 μ 为 0.63、0.75、0.88 和 1.00 的 16 次试验未完成 8 m 滑行。桥梁在 50 kg 下的 PGS 峰值下挠从 24.3265 cm 变为 22.7160 cm。接触处理、约束迭代与峰值采样都会影响结果，不能据此评定实际工程承载能力。

The [reference code](../src/references.js) accounts for the solid sphere's inertia with effective length L + 2r²/(5L), r = 0.327 m. It evaluates the [finite-amplitude period](https://dlmf.nist.gov/22.19.i) using the [arithmetic-geometric mean](https://dlmf.nist.gov/19.8.E5). A separate quadrature test integrates the complete elliptic integral. The incline assumes a constant friction coefficient, the projectile starts at the given bottom clearance, and cart B starts at rest.

摆波采用实心球的有效摆长，利用[有限摆角周期](https://dlmf.nist.gov/22.19.i)与[算术几何平均算法](https://dlmf.nist.gov/19.8.E5)计算理论值，并用独立数值积分核对。斜面使用恒定摩擦系数，斜抛高度取球底离地距离，碰撞前 B 车静止。

## 4. Freeze an interval · 截取数据区间

Open [Coupled carts](https://felixjiashengfu.github.io/physx-wasm-lab/#beats). Let it run for five seconds. Expand the scope, choose **Interval** and set A and B to 1 s and 3.5 s. This captures 151 samples including both endpoints. The simulation can keep running while the snapshot stays fixed. Click **Refresh samples** to replace it. During playback the snapshot stops at the displayed frame.

进入[耦合振子](https://felixjiashengfu.github.io/physx-wasm-lab/#beats)，运行五秒。放大示波器，打开「区间分析」，选择「动能」，拖动图表或分别调整 A 和 B。区间 1–3.5 s 含两个端点，共 151 个样本。点击「区间 CSV」会导出区间内的所有原始通道。

![Interval analysis of kinetic energy](gallery/interval-zh.png)

The history covers at most 60 timeline seconds. The chart uses physical seconds. Each finite sample has equal weight. Missing endpoints leave the change undefined. When a large offset would hide small changes, the vertical ticks show deviations from the first finite reading. Statistics and CSV stay absolute. Joint channels here use radians. The live scope shows degrees.

记录最多保留 60 个时间轴秒，区间图使用物理秒。均值只统计有效样本，若任一端点缺测则变化量留空。若绝对值很大会导致纵轴刻度相同，图中会写明基准值，统计和导出仍用绝对量。区间关节通道使用弧度，实时图使用度。机械能变化还可能来自外力、耗散或未记录的储能。

## Reproduce · 复算

From a clean checkout with Node.js 22+ and Chromium, run the commands below. The two archive checks rerun the simulations. They can take several minutes. Use the output variants with fresh directories to inspect platform differences. The original 2,304 timing trials and the 144 Warp comparison trials remain separate from these studies.

在源码目录使用 Node.js 22 或以上版本和 Chromium。两项存档检查会重新运行仿真，可能需要几分钟。不同平台的浮点结果可能略有出入。若要保留本机输出，可使用最后两条命令，目标目录应为新目录。

```sh
npm ci
npx playwright install chromium
npm test
npm run check:warp-study
npm run check:step-rates
node scripts/warp-study.mjs --out output-tilts
node scripts/record-sweeps.mjs --out output-rates
```

The supplied sweeps used headless Chromium 159.0.8154.113 on Windows x64. Reference values are calculated separately from PhysX. See the [Warp guide](warp.md) for native CPU and CUDA checks, and the [benchmark protocol](benchmarks/README.md) for timing limits.
