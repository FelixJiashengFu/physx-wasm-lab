<h1 align="center"><img src="assets/mark.svg" width="32" alt=""> PhysX Lab</h1>

<p align="center">
  用 <strong>NVIDIA Warp</strong> 同步对照星系近掠，逐帧比较 <strong>33 个物理引擎配置</strong>，在浏览器中复算实验数据。
</p>

<p align="center">
  <a href="https://felixjiashengfu.github.io/physx-wasm-lab/warp.html?lang=zh&amp;tilt=25&amp;vs=155&amp;frame=600&amp;paused=1"><img src="docs/gallery/flyby-link-zh.svg" height="38" alt="运行 Warp 星系实验"></a> &nbsp;
  <a href="https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=zh&amp;dim=3&amp;a=physx&amp;b=warp&amp;case=stack&amp;count=48&amp;hz=60&amp;trials=9&amp;chart=gap&amp;frame=46"><img src="docs/gallery/compare-link-zh.svg" height="38" alt="对比物理引擎"></a> &nbsp;
  <a href="https://github.com/FelixJiashengFu/physx-wasm-lab/releases/latest/download/PhysX-Lab.html"><img src="docs/gallery/offline-zh.svg" height="38" alt="下载离线版"></a>
</p>

<p align="center"><a href="https://github.com/FelixJiashengFu/physx-wasm-lab#start-of-content" title="打开仓库后，点击右上角的 Star"><img src=".github/star-zh.svg" width="182" height="36" alt="在 GitHub 点星 · physx-wasm-lab"></a></p>

<p align="center">
  <a href="README.md">English</a> ·
  <a href="https://github.com/FelixJiashengFu/physx-wasm-lab/releases/tag/v1.3.0">v1.3.0</a> ·
  <a href="https://felixjiashengfu.github.io/physx-wasm-lab/">36 个 PhysX 实验</a> ·
  <a href="https://felixjiashengfu.github.io/physx-wasm-lab/measure.html?scene=bridge&amp;lang=zh">12 个测量主题</a> ·
  <a href="https://github.com/FelixJiashengFu/physx-wasm-lab/releases/latest/download/PhysX-Lab-source.zip">源码 ZIP</a>
</p>

## NVIDIA Warp 星系实验

<table>
  <tr>
    <td width="50%" align="center" valign="top">
      <a href="https://felixjiashengfu.github.io/physx-wasm-lab/warp.html?lang=zh&amp;tilt=25&amp;frame=600&amp;paused=1"><img src="docs/gallery/warp-prograde.png" width="100%" alt="顺行时，橙色潮汐尾从两星系下方伸出。"></a><br>
      <a href="https://felixjiashengfu.github.io/physx-wasm-lab/warp.html?lang=zh&amp;tilt=25&amp;frame=600&amp;paused=1"><strong>顺行 · 25°</strong></a><br>
      15&nbsp;kpc 以外占 <strong>37.63%</strong>
    </td>
    <td width="50%" align="center" valign="top">
      <a href="https://felixjiashengfu.github.io/physx-wasm-lab/warp.html?lang=zh&amp;tilt=155&amp;frame=600&amp;paused=1"><img src="docs/gallery/warp-retrograde.png" width="100%" alt="逆行时，橙色星盘更紧凑，蓝色潮汐尾基本不变。"></a><br>
      <a href="https://felixjiashengfu.github.io/physx-wasm-lab/warp.html?lang=zh&amp;tilt=155&amp;frame=600&amp;paused=1"><strong>逆行 · 155°</strong></a><br>
      15&nbsp;kpc 以外占 <strong>11.25%</strong>
    </td>
  </tr>
</table>

**橙色潮汐尾去哪了？** 两幅图都定格在最近点之后 9,430 万年，使用相同的 32,768 个示踪粒子。只改变伴星系的盘面倾角，距伴星系中心超过 15 kpc 的橙色粒子占比就从 **37.63% 降至 11.25%**。打开[双组对照](https://felixjiashengfu.github.io/physx-wasm-lab/warp.html?lang=zh&tilt=25&vs=155&frame=600&paused=1)，拖动任一星图，两组会同步旋转、缩放和回放。

[星系近掠](https://felixjiashengfu.github.io/physx-wasm-lab/warp.html?lang=zh)最多支持 **65,536 个示踪粒子**。项目用 [NVIDIA Warp](https://github.com/NVIDIA/warp) 编写[仿真内核](examples/warp_lab/kernels.py)，再编译为 WebAssembly，供浏览器在本机 CPU 上运行。也可用 [Python 示例](docs/warp.md#reproduce--本机复算)在 CPU 或 CUDA 上复算。

**倾角越大，潮汐尾一定越弱吗？** 在「倾角扫描」中运行 15 组实验。第 600 帧时，已测角度中的最低占比出现在 135°（8.44%），到 180° 又回升至 15.73%。距离阈值无法判定逃逸。查看[热图](docs/gallery/tilt-map-zh.png)、[2,415 个样本](examples/warp-tilts.csv)和[180 组步长与粒子数复算](docs/quantitative.md)。

[查看操作界面与曲线](docs/gallery/warp-zh.png) · [下载 161 个采样点](https://github.com/FelixJiashengFu/physx-wasm-lab/releases/latest/download/Warp-Flyby.csv) · [模型与适用范围](docs/warp.md)

<a name="物理引擎实测对比"></a>

## 对比 33 个物理引擎配置

**[三维 · 17 个配置](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=zh&dim=3&a=physx&b=warp&case=stack&count=48&hz=60&trials=9)**　让 PhysX TGS 和 NVIDIA Warp · Lab 同时模拟 48 个箱体的堆叠过程，拖动时间轴，逐步对照两侧的接触和堆高。

**[二维 · 16 个配置](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=zh&dim=2&a=box2d3&b=matter&case=bounce&trials=9)**　在 Box2D v3 和 Matter.js 中从同一高度释放小球，观察首次反弹高度，再切换到抛体运动或双球碰撞。

[检查第 46 帧](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=zh&dim=3&a=physx&b=warp&case=stack&count=48&hz=60&trials=9&chart=gap&frame=46)。两组箱体平均高度相差约 1.98 mm，但各箱体中心距离的均方根（RMS）达到 23.18 mm，42 号箱体相差 54.41 mm。切换「引擎差异」找首次超限和峰值，或在抛体、反弹、双球碰撞中查看「理想解误差」。[逐帧 CSV](examples/physx-warp-stack.csv) 保留 181 帧读数。

选择「测本组」可测试当前维度，选择「测全部」可依次运行 33 个配置。耗时与测量值均可导出为 CSV 或 JSON。配置按绑定、移植版本和求解器分别计数，例如 PhysX TGS 与 PGS 共用同一个引擎。

<details>
<summary><strong>展开全部 33 个配置，点击名称直接运行</strong></summary>

每个链接都会打开堆叠实验，所选配置显示在 A 侧。三维默认与 PhysX TGS 对比，二维默认与 Box2D v3 对比。选择这两个基准配置时，B 侧分别使用 Warp 和 Matter.js。

**3D · 17**

- WebAssembly (10) — [PhysX · TGS](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=zh&dim=3&a=physx&b=warp&case=stack) · [PhysX · PGS](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=zh&dim=3&a=physx-pgs&b=physx&case=stack) · [NVIDIA Warp · Lab](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=zh&dim=3&a=warp&b=physx&case=stack) · [Rapier 3D](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=zh&dim=3&a=rapier3d&b=physx&case=stack) · [Jolt](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=zh&dim=3&a=jolt&b=physx&case=stack) · [Bullet · Ammo.js](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=zh&dim=3&a=ammo&b=physx&case=stack) · [Bullet · Bullet TS](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=zh&dim=3&a=bullet&b=physx&case=stack) · [MuJoCo](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=zh&dim=3&a=mujoco&b=physx&case=stack) · [Box3D](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=zh&dim=3&a=box3d&b=physx&case=stack) · [ODE.js](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=zh&dim=3&a=ode&b=physx&case=stack)

- JavaScript (7) — [Cannon-es](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=zh&dim=3&a=cannon&b=physx&case=stack) · [OimoPhysics](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=zh&dim=3&a=oimophysics&b=physx&case=stack) · [Oimo.js](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=zh&dim=3&a=oimo&b=physx&case=stack) · [Crashcat](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=zh&dim=3&a=crashcat&b=physx&case=stack) · [Goblin Physics](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=zh&dim=3&a=goblin&b=physx&case=stack) · [Bearing 3D](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=zh&dim=3&a=bearing3d&b=physx&case=stack) · [Triforge](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=zh&dim=3&a=triforge&b=physx&case=stack)

**2D · 16**

- WebAssembly (4) — [Rapier 2D](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=zh&dim=2&a=rapier2d&b=box2d3&case=stack) · [Box2D v3](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=zh&dim=2&a=box2d3&b=matter&case=stack) · [Box2D v2](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=zh&dim=2&a=box2d&b=box2d3&case=stack) · [LiquidFun](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=zh&dim=2&a=liquidfun&b=box2d3&case=stack)

- JavaScript (12) — [Box2D.ts](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=zh&dim=2&a=box2dts&b=box2d3&case=stack) · [Planck.js](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=zh&dim=2&a=planck&b=box2d3&case=stack) · [Matter.js](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=zh&dim=2&a=matter&b=box2d3&case=stack) · [p2-es](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=zh&dim=2&a=p2&b=box2d3&case=stack) · [Chipmunk.js](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=zh&dim=2&a=chipmunk&b=box2d3&case=stack) · [Nape.js](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=zh&dim=2&a=nape&b=box2d3&case=stack) · [PhysicsJS](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=zh&dim=2&a=physicsjs&b=box2d3&case=stack) · [Bearing 2D](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=zh&dim=2&a=bearing2d&b=box2d3&case=stack) · [Nexus2D](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=zh&dim=2&a=nexus&b=box2d3&case=stack) · [PhysEngine](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=zh&dim=2&a=physengine&b=box2d3&case=stack) · [BumpR](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=zh&dim=2&a=bumpr&b=box2d3&case=stack) · [Flare](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=zh&dim=2&a=flare&b=box2d3&case=stack)

[版本、求解设置与许可](docs/benchmarks/engines.md)

</details>

<a href="https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=zh&amp;dim=3&amp;a=physx&amp;b=warp&amp;case=stack&amp;count=48&amp;hz=60&amp;trials=9&amp;chart=gap&amp;frame=46"><img src="docs/gallery/compare-zh.png" width="100%" alt="第 46 帧的堆叠对照。两侧圆圈标出 42 号箱体，下方曲线显示 RMS 与最大距离。"></a>

**如何看 Warp 的耗时。** 项目自编的 Warp 求解器只计算轴对齐箱体的平移，PhysX 还计算转动。截图显示一次浏览器运行的结果。[144 轮配对测试](docs/warp.md#paired-browser-runs)列出了 60 和 120 Hz 下的中位数和四分位区间，计时均来自 CPU。

<details>
<summary><strong>原始实测 · 32 个配置，2,304 轮计时</strong></summary>

[原始实测](docs/benchmarks/README.zh-CN.md)于 2026 年 12 月 26 日完成，Warp 配对测试单独归档。测试机为 Ryzen 9 9950X3D、Windows x64、无头 Chrome 159。下表步频为 60 Hz，取九轮平均步耗时的中位数，单位为**毫秒/步**。抛体误差是 1 秒后球心与解析位置的距离。[原始 CSV 与 JSON](docs/benchmarks/data/)

<!-- benchmark-summary:start -->
| 维度 | 配置节选 | 48 箱 | 48 箱四分位区间 | 192 箱 | 抛体误差 mm |
|---|---|---:|---:|---:|---:|
| 3D | PhysX · TGS | 0.069 | 0.068–0.093 | 0.389 | 8.172 |
| 3D | PhysX · PGS | 0.055 | 0.048–0.074 | 0.277 | 81.750 |
| 3D | Box3D | 0.058 | 0.056–0.070 | 0.226 | 20.434 |
| 3D | Rapier 3D | 0.146 | 0.141–0.147 | 0.536 | 20.434 |
| 3D | Jolt | 0.491 | 0.471–0.495 | 1.978 | 81.750 |
| 3D | Bullet · Ammo.js | 0.115 | 0.105–0.136 | 0.463 | 81.750 |
| 3D | MuJoCo | 0.248 | 0.202–0.251 | 0.979 | 81.750 |
| 3D | Cannon-es | 0.521 | 0.499–0.526 | 2.240 | 81.750 |
| 2D | Box2D v3 | 0.038 | 0.037–0.038 | 0.081 | 20.434 |
| 2D | Box2D v2 | 0.037 | 0.033–0.040 | 0.136 | 81.750 |
| 2D | Matter.js | 0.042 | 0.042–0.043 | 0.173 | 81.750 |
| 2D | Rapier 2D | 0.049 | 0.048–0.058 | 0.255 | 20.434 |
<!-- benchmark-summary:end -->

**负载变化会影响结论。** 48 箱时，PhysX PGS 与 Box3D 分别为 0.055 和 0.058 毫秒/步，两者的四分位区间重叠。增加到 192 箱后，分别为 0.277 和 0.226 毫秒/步。另一个抛体实验中，PhysX TGS 的末端位置误差为 8.17 毫米，PGS 为 81.75 毫米。看耗时还要结合具体实验的误差。

**比较速度前先看堆叠状态。** 在 48 箱、60 Hz 下，Triforge 有 48 个箱心越界，Nexus2D 有 42 个。PhysicsJS 和 BumpR 的堆高偏低。[完整结果](docs/benchmarks/results.md)保留并标记了这些记录。归档共含 **2,304 轮计时**，覆盖 24 至 192 箱、60 和 120 Hz，并提供四分位区间及每轮耗时。

</details>

Flare 只支持箱体堆叠，MuJoCo 保留柔性接触模型。各配置的求解设置、绑定和适用范围见[引擎清单](docs/benchmarks/engines.md)。

<p align="center">
  <a href="#nvidia-warp-星系实验">Warp</a> ·
  <a href="#对比-33-个物理引擎配置">引擎对比</a> ·
  <a href="#四种尺度的-physx-实验">截图</a> ·
  <a href="#实验索引">目录</a> ·
  <a href="#实验台操作与数据">操作</a> ·
  <a href="#测量模式入门">测量</a> ·
  <a href="#本地运行与复测">本地运行</a>
</p>

<a name="四种尺度12-个新实验"></a>

## 四种尺度的 PhysX 实验

以下截图均来自在线实验台。点图片查看大图，点实验名直接运行。

<table>
  <tr>
    <td width="50%" valign="top">
      <strong>01 · 微观</strong><br>
      <a href="https://felixjiashengfu.github.io/physx-wasm-lab/#sieve">振动筛分</a><br>
      <a href="docs/gallery/sieve-zh.webp"><img src="docs/gallery/sieve-zh.webp" width="100%" alt="青色微珠穿过筛缝，较大的橙色微珠留在振动筛面上。"></a>
      <br>
      筛缝宽 0.55 mm。这一帧中，51 颗青珠已落下，橙珠全部留在筛上。
    </td>
    <td width="50%" valign="top">
      <strong>02 · 常规</strong><br>
      <a href="https://felixjiashengfu.github.io/physx-wasm-lab/#loop">回环轨道</a><br>
      <a href="docs/gallery/loop-zh.webp"><img src="docs/gallery/loop-zh.webp" width="100%" alt="橙色小球以 14 m/s 入环，沿轨道内侧接近最高点。"></a>
      <br>
      小球以 14 m/s 入环，接近顶点。改成 9 m/s，看看它在哪里脱轨。
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <strong>03 · 工程</strong><br>
      <a href="https://felixjiashengfu.github.io/physx-wasm-lab/#rockfall">落石拦截</a><br>
      <a href="docs/gallery/rockfall-zh.webp"><img src="docs/gallery/rockfall-zh.webp" width="100%" alt="72 个岩块沿坡面滚向公路旁的橙色挡墙。"></a>
      <br>
      72 个岩块滚向 100 m 高的挡墙。降低挡墙，比较越线数量。
    </td>
    <td width="50%" valign="top">
      <strong>04 · 天体</strong><br>
      <a href="https://felixjiashengfu.github.io/physx-wasm-lab/#transfer">霍曼变轨</a><br>
      <a href="docs/gallery/transfer-zh.webp"><img src="docs/gallery/transfer-zh.webp" width="100%" alt="探测器到达远地点并完成第二次点火，进入外侧目标轨道。"></a>
      <br>
      第二次点火后，探测器距地心约 18,000 km。将点火量降到零，再看轨迹。
    </td>
  </tr>
</table>

<details>
<summary><strong>双星共舞 · 测量公转周期</strong></summary>

<a href="https://felixjiashengfu.github.io/physx-wasm-lab/#binary?c0=0.85&amp;c1=1.1&amp;speed=2"><img src="docs/gallery/binary-orbit.webp" width="100%" alt="双星实验中橙、蓝两颗恒星环绕白色标记的共同质心公转"></a>

<p align="center">
  <a href="https://felixjiashengfu.github.io/physx-wasm-lab/#binary?c0=0.85&amp;c1=1.1&amp;speed=2">打开双星实验</a> · 双星间距 1.1 AU，伴星质量 0.85 M☉，首圈实测周期为 <strong>309.8&nbsp;天</strong>。
</p>

</details>

### 12 个尺度实验入口

点击场景库上方的尺度即可切换实验组。选「全部 36」回到完整列表。下表中每个实验都可直接打开。

| 模式 | 实验一 | 实验二 | 实验三 |
| --- | --- | --- | --- |
| [<img src="assets/sieve.webp" alt="振动筛分" width="78">](https://felixjiashengfu.github.io/physx-wasm-lab/#sieve)<br>**微观** | [振动筛分](https://felixjiashengfu.github.io/physx-wasm-lab/#sieve) | [微珠沉降](https://felixjiashengfu.github.io/physx-wasm-lab/#settling) | [带电微滴分选](https://felixjiashengfu.github.io/physx-wasm-lab/#deflector) |
| [<img src="assets/breakshot.webp" alt="台球开球" width="78">](https://felixjiashengfu.github.io/physx-wasm-lab/#breakshot)<br>**常规** | [台球开球](https://felixjiashengfu.github.io/physx-wasm-lab/#breakshot) | [耦合振子](https://felixjiashengfu.github.io/physx-wasm-lab/#beats) | [回环轨道](https://felixjiashengfu.github.io/physx-wasm-lab/#loop) |
| [<img src="assets/rockfall.webp" alt="落石拦截试验" width="78">](https://felixjiashengfu.github.io/physx-wasm-lab/#rockfall)<br>**工程** | [落石拦截试验](https://felixjiashengfu.github.io/physx-wasm-lab/#rockfall) | [摩天楼减振对照](https://felixjiashengfu.github.io/physx-wasm-lab/#damper) | [磁力滑跃发射](https://felixjiashengfu.github.io/physx-wasm-lab/#launch) |
| [<img src="assets/binary.webp" alt="双星共舞" width="78">](https://felixjiashengfu.github.io/physx-wasm-lab/#binary)<br>**天体** | [双星共舞](https://felixjiashengfu.github.io/physx-wasm-lab/#binary) | [霍曼变轨](https://felixjiashengfu.github.io/physx-wasm-lab/#transfer) | [木星引力弹弓](https://felixjiashengfu.github.io/physx-wasm-lab/#flyby) |

> **从一个对照开始。** 进入「回环轨道」，在地球重力下比较 [9 m/s](https://felixjiashengfu.github.io/physx-wasm-lab/#loop?c0=9) 与 [14 m/s](https://felixjiashengfu.github.io/physx-wasm-lab/#loop?c0=14)。再切换[木星引力弹弓](https://felixjiashengfu.github.io/physx-wasm-lab/#flyby)，把飞掠侧从 +1 改为 −1，等待探测器飞出参考圈，比较两次的日心速率变化。

<details>
<summary><strong>如何读懂物理时间、播放时间和导出单位</strong></summary>

展开「实验提示与单位」查看模型假设。标题处显示物理时间，底部时间轴以播放秒计。CSV 的 `sim_time_s` 与 JSON 的 `simTimeSec` 都是换算后的物理秒。新实验的 JSON 还提供 `scale` 和各刚体的 SI 数据，专属测量字段的单位见字段名。[实验手册](docs/experiments.zh-CN.md)列出了每组的尺度与复现实验步骤。

微观实验、台球和回环轨道每个采样间隔计算 4 个物理子步。工程实验每个长度单位代表 100 m，每个时间轴秒代表 10 个物理秒。三个天体实验采用局部参考系和二体近似，恒星或探测器外观经过放大。尺度范围用于划分实验类别，各模型有自己的几何尺寸、运动规律和单位换算。

</details>

## 实验索引

实验台和测量模式由 NVIDIA PhysX 5.12.0 WebAssembly 和 Three.js 驱动。顶栏可切换中英文。下方 24 个实验与上面的 [12 个尺度实验](#12-个尺度实验入口) 合计 **36 项**。

- **[实验台](https://felixjiashengfu.github.io/physx-wasm-lab/)** 可以直接操纵刚体、按时间轴回放最近 12 秒，导出最近 60 秒的采样。试试让重卡通过 36 米悬索桥、驾驶六轮越野车，或让 4,320 颗粒子通过闸门。[实验台操作手册](docs/experiments.zh-CN.md)介绍所有场景与模型假设。
- **[测量模式](https://felixjiashengfu.github.io/physx-wasm-lab/measure.html?scene=bridge)** 提供其中 12 个主题的测量装置，可固定曲线、对比试次、自动扫参。实验台的五轨斜面使用固定材料，测量模式的双轨斜面可以调整两条轨道的摩擦系数。多摆波在测量模式下还可以改变摆长和摆球数。

从实验台的场景库进入「测量模式」，或打开 `measure.html?scene=bridge`。旧版 `?scene=wave&count=12` 等设置链接会进入测量模式。

![磁扇形质谱仪的三束离子轨迹与探测器](docs/sector.png)

<a name="六个可调规模的大型实验"></a>

<details>
<summary><strong>六个可调规模的大型实验 · 最多 9,216 个刚体</strong></summary>

在「实验设置」里点选刚体数量即可切换规模。默认使用中档，切换后从头运行。复制实验参数链接可保留档位、滑块和求解器。高档运行较慢时可以改用低档，所有档位都按 1/60 秒的仿真步长采样。

| 实验 | 三档动态刚体数量 | 试试看 |
| --- | --- | --- |
| [磁扇形质谱仪](https://felixjiashengfu.github.io/physx-wasm-lab/#spectrometer) | 768 / 3,072 / 9,216 | 将磁场加倍，比较三束离子的平均落点。 |
| [双缝衍射波槽](https://felixjiashengfu.github.io/physx-wasm-lab/#diffraction) | 1,080 / 2,460 / 6,240 | 切换单双缝，比较探测线位移的空间均方根。 |
| [气体活塞压缩](https://felixjiashengfu.github.io/physx-wasm-lab/#compression) | 588 / 2,000 / 7,168 | 把体积减半，等热运动速率恢复后再比较压强。 |
| [陀螺进动阵列](https://felixjiashengfu.github.io/physx-wasm-lab/#gyroscopes) | 112 / 302 / 1,022 | 反转自旋，比较两台参考陀螺的方位角。 |
| [集群空投](https://felixjiashengfu.github.io/physx-wasm-lab/#parachutes) | 288 / 1,152 / 3,200 | 向最多 1,600 套伞具施加阵风，比较轻重载荷的平均首次落地时间。 |
| [磁畴翻转阵列](https://felixjiashengfu.github.io/physx-wasm-lab/#domains) | 768 / 3,072 / 6,912 | 令外场从正到零再到负，观察剩磁和磁化反转。 |

这六项的专属读数随 CSV 逐步导出，也能在 JSON 快照的 `measurements` 中查看。实验假设、变量含义和对照步骤见[实验手册](docs/experiments.zh-CN.md)。

**这六项实验如何建模**

质谱仪用缩放的独立测试电荷模拟束流，按磁场旋转速度矢量，在探测器处重新注入粒子。波槽由带边缘阻尼的标量弹簧点阵驱动。活塞根据扣除整体漂移后的速度方差估算气压，并用弱热浴调节热运动。陀螺采用环形惯量和球形碰撞包络。降落伞使用二次阻力，每组伞与载荷由一根只受拉的绳索连接。磁畴用平面转子、近邻耦合和局部易轴近似。这六项实验的能量曲线不计外场、耦合和弹簧能量。

</details>

<details>
<summary><strong>五个大型实验 · 桥梁、泄流、越野、海浪与风洞</strong></summary>

点击场景名直接运行，或给实验台网址加上首列的片段。通过「导出 → 复制实验参数链接」分享参数和求解器，打开后从初始状态运行。链接沿用所在站点的访问权限。

| 场景 | 实验操作 | 观察指标 |
| --- | --- | --- |
| [悬索桥载荷试验](https://felixjiashengfu.github.io/physx-wasm-lab/#suspension)<br><code>#suspension</code> | 在 **36 m 主跨**上安排 2–8 辆 0.5–8 吨的卡车。调整 60 根吊索的刚度，按每组 12 根切断吊索，或断开中部铰链。 | 比较切断前后 30 块桥面板的最大下挠。 |
| [千粒泄流试验](https://felixjiashengfu.github.io/physx-wasm-lab/#sluice)<br><code>#sluice</code> | 放入 **864–4,320 颗**粒子，改变闸门开度、速度与升降方向。 | 在相同仿真时刻，比较下游集料槽的粒子数。 |
| [六轮越野场](https://felixjiashengfu.github.io/physx-wasm-lab/#rover)<br><code>#rover</code> | 驾驶 **900 kg 六轮车**穿过坡道和交错路障上的 7 道门，开启自动驾驶重复绕圈。 | 记录悬架行程、车速、通过的门数和圈数。 |
| [海浪与货轮](https://felixjiashengfu.github.io/physx-wasm-lab/#ships)<br><code>#ships</code> | 装载 **84 个未固定的货箱**，改变波幅、航向或施加横摇冲量。 | 比较迎浪和横浪下的横摇角及中心已越出甲板的货箱数量。 |
| [风洞撕裂试验](https://felixjiashengfu.github.io/physx-wasm-lab/#fabric)<br><code>#fabric</code> | 改变风速与偏航角。膜面含 **540 个物理节点、1,589 条约束**，可撕开接缝，再拉回两侧。 | 回看挠度、裂口长度和打开接缝时释放的 34 条连接。 |

</details>

<details>
<summary><strong>四个对照实验 · 载荷、振动、抛体与碰撞</strong></summary>

| 场景 | 试试看 |
| --- | --- |
| [斜拉桥载荷试验](https://felixjiashengfu.github.io/physx-wasm-lab/#bridge)<br><code>#bridge</code> | 让滚珠通过 16 块铰接桥面板，比较两种载荷下的跨中下挠。 |
| [地震振动台](https://felixjiashengfu.github.io/physx-wasm-lab/#quake)<br><code>#quake</code> | 逐步增大水平振幅，比较三种塔宽的抗倾覆表现。 |
| [抛体射程](https://felixjiashengfu.github.io/physx-wasm-lab/#projectile)<br><code>#projectile</code> | 改变发射角，对照理论轨迹与第一次落地的实测位置。 |
| [一维碰撞](https://felixjiashengfu.github.io/physx-wasm-lab/#collision)<br><code>#collision</code> | 让小车沿无摩擦轨道撞向另一辆车，在两种恢复系数下比较碰后速度与动量。 |

</details>

<details>
<summary><strong>九个基础实验 · 多摆波、斜面摩擦、机械臂等</strong></summary>

| 场景 | 试试看 |
| --- | --- |
| [多摆波](https://felixjiashengfu.github.io/physx-wasm-lab/#pendulum)<br><code>#pendulum</code> | 同时释放 12 个不同长度的摆，对比两端摆的实测周期。 |
| [斜面摩擦](https://felixjiashengfu.github.io/physx-wasm-lab/#friction)<br><code>#friction</code> | 将五条轨道的坡角从 24° 增加到 45°，比较各固定摩擦系数下的滑程。 |
| [高尔顿钉板](https://felixjiashengfu.github.io/physx-wasm-lab/#galton)<br><code>#galton</code> | 移动入料口，最多让 96 颗球经过 8 排钉子，记录每颗球首次进入 9 个槽中的哪一个。 |
| [高塔与多米诺](https://felixjiashengfu.github.io/physx-wasm-lab/#stack)<br><code>#stack</code> | 调整塔高与 16 块骨牌的起始速度，再推动第一块。默认塔身有 72 块积木。 |
| [四轴机械臂](https://felixjiashengfu.github.io/physx-wasm-lab/#articulation)<br><code>#articulation</code> | 调整 PD 增益或手动驱动四轴机械臂，对照目标角和实测角度。 |
| [破拆摆球](https://felixjiashengfu.github.io/physx-wasm-lab/#wrecking)<br><code>#wrecking</code> | 改变六节链条末端的摆球质量，观察它撞击三层结构。 |
| [牛顿摆](https://felixjiashengfu.github.io/physx-wasm-lab/#cradle)<br><code>#cradle</code> | 在平面转动关节上分别释放 1、2、3 颗钢球，观察另一端的反弹。 |
| [旋转滑道](https://felixjiashengfu.github.io/physx-wasm-lab/#pachinko)<br><code>#pachinko</code> | 反转 65 个刚体下方的拨片。观察不同形状的物体穿过坡道间隙，落到拨片上。 |
| [轨道引力井](https://felixjiashengfu.github.io/physx-wasm-lab/#orbital)<br><code>#orbital</code> | 在零重力环境中调整经软化处理的中心引力，再注入更多环绕天体。 |

</details>

## 实验台操作与数据

按 <kbd>/</kbd>，输入中文、英文或场景 ID，回车打开第一项。试试搜索「耦合振子」。放大示波器，打开「区间分析」，拖选一段曲线即可查看端点、均值、极值及其发生时间。[示例截图](docs/gallery/interval-zh.png)中的 1–3.5 秒区间含 151 个样本。区间 CSV 保存所选范围内全部原始通道。回放时取样截止到当前帧。

| 操作 | 实验台功能 |
| --- | --- |
| 拖动、右键拖动、滚轮 | 旋转、平移、缩放。触屏可以拖动或双指缩放。 |
| <kbd>1</kbd> / <kbd>2</kbd> / <kbd>3</kbd> / <kbd>4</kbd> | 选择、抓取并抛出、发射球体、在射线最近命中点施加冲量。 |
| <kbd>Space</kbd> | 向视图中央发射。弹丸启用推测式连续碰撞检测。 |
| <kbd>P</kbd> / <kbd>.</kbd> / <kbd>R</kbd> / <kbd>F</kbd> | 暂停或继续、推进一个采样帧、重置实验、恢复视角。 |
| <kbd>WASD</kbd> / <kbd>B</kbd> | 在越野场中驾驶和制动。方向键也可驾驶，触屏按钮支持同时按下。 |
| 时间轴 | 按时间轴回看最近 12 秒的位姿，回放后可返回实时求解。 |
| 示波器 | 悬停、触摸或用方向键查看时间轴上最近 6 秒。放大后可看关节状态或速度最快的四个刚体。 |

<details>
<summary><strong>采样、导出与回放</strong></summary>

- 实验台按时间轴每秒采样 60 次，渲染单独计时。部分场景会在每次采样之间执行多个物理子步。设备负载高时，可减少颗粒数量或关闭调试线。
- **CSV** 保留时间轴上最近 60 秒的样本。能量包括平动能、转动能和重力势能。引力井包含软化的中心势能，天体场景计入引力势能，耦合振子和楼顶阻尼器计入弹性势能。其他弹簧能量、驱动做功、空气动力和流体能量不计入。实时曲线用度显示关节角，区间分析和导出使用弧度。
- **JSON** 保存实时刚体与关节状态，包括速度和朝向。**PNG** 只保存三维画面。分享链接从设定的初始条件重新开始，不记录之前的操作、当前位姿和驾驶进度。
- **回放只改变显示。** 拖动时间轴时求解器保留现场。更改初始条件、断开结构连接或移除旧弹丸可能缩短可回看的时长。切换 TGS 与 PGS 将重建场景，固定的随机种子有助于对比。
- 摩擦和恢复系数滑块调整通用材质。部分场景使用独立的接触材质、阻尼和求解参数。

</details>

<details>
<summary><strong>物理模型的适用范围</strong></summary>

PhysX 负责刚体、接触、约束和积分。悬索桥采用预设主缆形状、只受拉的弹簧吊索与导向牵引。越野车沿六条射线计算悬挂弹力与轮胎力。闸门演示颗粒流。膜面根据相对风速估算风压。货轮在给定波场中采样浮力和阻尼。模型用于教学，不能据此评估真实结构安全，也没有求解完整的流固耦合。

</details>

## 测量模式入门

测量模式包含 12 个实验，其中 6 项支持自动扫参。试着固定一次载荷曲线，只改变滚珠质量，再比较两次试验的桥面下挠。

[![斜拉桥载荷试验](docs/bridge.png)](https://felixjiashengfu.github.io/physx-wasm-lab/measure.html?scene=bridge)

### 桥梁载荷测试 · 18 组对照

[打开斜拉桥测量台](https://felixjiashengfu.github.io/physx-wasm-lab/measure.html?scene=bridge) · [桥梁载荷实验数据](examples/bridge-load.csv)

1. 打开「斜拉桥载荷试验」，按 <kbd>R</kbd> 重新开始。观察 24 kg 滚珠经过桥中央时的跨中下挠。这个读数取两块中央桥板的平均高度相对初始位置的下降量。
2. 点击「固定曲线」，把质量改为 48 kg。松手后新一轮实验开始，虚线保留上次的读数。按 <kbd>P</kbd> 暂停，再放大示波器，用方向键逐点检查。
3. 点击「自动扫参」，选择滚珠质量，范围设为 2 至 50 kg，取 9 点，选择 60 Hz 和「两种求解器」，点击「运行实验」。浏览器会在单独的 PhysX 实例中分别用 TGS 和 PGS 运行共 18 组实验。点 CSV 保存数据，关闭弹窗回到原来的场景。

![同一载荷下比较 TGS 和 PGS](docs/sweep.png)

> [实测示例](examples/bridge-load.csv)中，初速度为 3.5 m/s，单索刚度为 550 N/m，重力加速度为 −9.81 m/s²，默认位置迭代为 10 次。50 kg 载荷下，两种求解器给出的峰值下挠分别为 23.42 cm 和 24.33 cm。这些读数描述的是由 16 节铰接刚体和 32 根只受拉弹性索组成的教学模型，不能用于评定真实桥梁的承载能力。

## 六项自动扫参实验

[打开双步频摆波实验](https://felixjiashengfu.github.io/physx-wasm-lab/measure.html?scene=wave&lang=zh&paused=1&sweep=length&sweepRate=both&sweepCount=9)，点击「运行实验」。6 项扫参均可分别使用 60 Hz、120 Hz 或两档同步测量。步频差按同一求解器和参数点配对。摆波、斜抛、斜面和一维碰撞还可查看「测量值 − 理论值」。点击「分享扫参设置」即可复用取点范围、步频和求解器。查看[残差图](docs/gallery/sweep-zh.png)和[216 次试验](examples/step-rates/)。

| 实验 | 可改变的起始条件 | 每组记录的结果 |
| --- | --- | --- |
| [斜拉桥载荷](https://felixjiashengfu.github.io/physx-wasm-lab/measure.html?scene=bridge&lang=zh) | 滚珠质量、初速度、拉索刚度 | 6 秒内跨中下挠最大值 |
| [地震振动台](https://felixjiashengfu.github.io/physx-wasm-lab/measure.html?scene=quake&lang=zh) | 位移振幅、频率、层数 | 第 8 秒窄塔顶层质心高度 |
| [斜抛运动](https://felixjiashengfu.github.io/physx-wasm-lab/measure.html?scene=projectile&lang=zh) | 初速度、仰角、球底离地高度 | 8 秒内首次落地的估计射程 |
| [双轨斜面](https://felixjiashengfu.github.io/physx-wasm-lab/measure.html?scene=incline&lang=zh) | 坡度、滑块 A 的摩擦系数 | 8 秒内沿 A 轨滑行 8 米的用时 |
| [一维碰撞](https://felixjiashengfu.github.io/physx-wasm-lab/measure.html?scene=collision&lang=zh) | 两车质量、A 车初速度、恢复系数 | 4 秒内首次碰撞后的 B 车速度 |
| [摆波阵列](https://felixjiashengfu.github.io/physx-wasm-lab/measure.html?scene=wave&lang=zh) | 释放角、最大摆长、摆球数 | 10 秒内根据长摆同向过零时刻测得的周期 |

每个取值都从初始状态重新计算，保留当前实验的其他参数。取点遵循滑块步长，重复值只跑一次。若测量在时限内没有完成，表格显示破折号，CSV 对应字段留空。中途停止后仍能导出已完成的组别。

## 另外六个测量场景

| 实验 | 建议操作 |
| --- | --- |
| [高塔与多米诺](https://felixjiashengfu.github.io/physx-wasm-lab/measure.html?scene=stack&lang=zh) | 改变层数和第一块骨牌的初速度，比较倾斜超过 45° 的骨牌数量及位移超过 40 cm 的积木数量。 |
| [破拆摆球](https://felixjiashengfu.github.io/physx-wasm-lab/measure.html?scene=wrecking&lang=zh) | 用不同质量的摆球冲击三层结构，观察摆球的水平位置和链条的运动。 |
| [牛顿摆](https://felixjiashengfu.github.io/physx-wasm-lab/measure.html?scene=cradle&lang=zh) | 分别释放 1、2、3 个球，比较两端摆角与最右侧球的速度。 |
| [四轴机械臂](https://felixjiashengfu.github.io/physx-wasm-lab/measure.html?scene=articulation&lang=zh) | 切换扫击、正弦或手动模式，改变 PD 刚度和阻尼，对照关节目标与实际角度。 |
| [旋转分拣台](https://felixjiashengfu.github.io/physx-wasm-lab/measure.html?scene=pachinko&lang=zh) | 改变拨片转速，观察 65 个混合刚体的平均速率和进入槽内的数量。 |
| [轨道引力井](https://felixjiashengfu.github.io/physx-wasm-lab/measure.html?scene=orbital&lang=zh) | 固定种子重建同一初始星群，改变引力参数或追加小行星，观察首颗天体的轨道半径。 |

<a name="测量模式常用操作"></a>

<details>
<summary><strong>测量模式常用操作</strong></summary>

- 拖动背景旋转视角，右键拖动平移，滚轮或双指缩放。<kbd>C</kbd> 恢复视角，<kbd>F</kbd> 切换专注模式。窄屏下点左上角菜单切换实验。
- 数字键 <kbd>1–4</kbd> 分别选择探针、抓取、发射和定点爆破。探针可显示质量、位置、速率及最近约 6 秒的轨迹。还可以从状态表按名称选中刚体。点爆破工具旁的调节按钮可修改发射和爆破参数。
- <kbd>P</kbd> 暂停或继续，<kbd>.</kbd> 单步推进 1/60 秒，<kbd>R</kbd> 从初始条件重启。画布获得焦点时按空格键从中央发射。切换求解器会重启当前实验。
- 示波器每个物理步采样一次。窗口保留最近 30 秒，含两端最多 1,801 个采样点。用鼠标悬停或按左右方向键读取数值，配合 Shift 每次移动一秒。切换实验会清除参考曲线。
- 示波器的 CSV 保存当前时间窗口内的测量数据。JSON 保存当前设置、动态刚体位姿和速度及机械臂关节状态。相机按钮保存不含面板的 PNG。
- 「分享设置」在网页中生成链接，在单文件离线版中生成参数串。将它粘贴到另一份实验室的同一面板，点击「载入设置」即可从零时刻开始。设置不包含此前施加的外力、额外刚体和历史曲线。

</details>

<a name="测量模式的读数范围"></a>

<details>
<summary><strong>测量模式的读数范围</strong></summary>

能量总和只统计普通动态刚体的平动能与匀强重力势能，势能零点为 y = 0。转动能、弹性势能、中心引力势能和机械臂连杆能量不计入。引力井在中心附近限制引力大小。牛顿摆球之间留有 10 cm 间隙，以便在固定步长下区分相继碰撞。斜抛按离散样本估计首次落地，低重力时可能飞出展示范围。摆波的理论周期计入球体转动惯量，按[有限摆角公式](docs/quantitative.md)求解。

物理时间与屏幕刷新分开计算。每个渲染帧最多推进六步，较慢设备上仿真时间可能落后于实际时间。浏览器计时精度会影响单步耗时。机械臂和破拆链的最低位置、速度迭代次数为 16、4，牛顿摆为 20、6。默认材质滑块不影响独立材质。

</details>

[本地运行与复测](#本地运行与复测) · [源码导航](#源码导航) · [许可与致谢](#许可与致谢)

## 本地运行与复测

**[v1.3.0](https://github.com/FelixJiashengFu/physx-wasm-lab/releases/tag/v1.3.0) 包含 Warp 双组对照、逐帧轨迹分析、区间测量和双步频扫参。** 下载单文件版，用现代浏览器直接打开，在场景库中选择「Warp 星系实验」或「引擎对比」。离线运行无需安装 Python 或 Node.js。

| 附件 | 用途 |
| --- | --- |
| [`PhysX-Lab.html`](https://github.com/FelixJiashengFu/physx-wasm-lab/releases/latest/download/PhysX-Lab.html) | 直接打开，离线使用实验台、测量模式、Warp 星系实验和 33 个配置的引擎对比。 |
| [`PhysX-Lab-offline.zip`](https://github.com/FelixJiashengFu/physx-wasm-lab/releases/latest/download/PhysX-Lab-offline.zip) | 单文件版、静态站点、本地启动器及手册。 |
| [`PhysX-Lab-source.zip`](https://github.com/FelixJiashengFu/physx-wasm-lab/releases/latest/download/PhysX-Lab-source.zip) | 完整源码、Warp 内核、Python 示例、构建脚本及测试。 |
| [`Warp-Flyby.csv`](https://github.com/FelixJiashengFu/physx-wasm-lab/releases/latest/download/Warp-Flyby.csv) | 默认 32,768 粒子星系实验的 161 个采样点。 |
| [`Bridge-Load-18.csv`](https://github.com/FelixJiashengFu/physx-wasm-lab/releases/latest/download/Bridge-Load-18.csv) | 使用两种 PhysX 求解器分别测量九组桥梁载荷。 |
| [`Warp-Pair.csv`](https://github.com/FelixJiashengFu/physx-wasm-lab/releases/latest/download/Warp-Pair.csv) | 顺行和逆行各 161 个时刻的同步读数。 |
| [`Warp-15-Tilts.csv`](https://github.com/FelixJiashengFu/physx-wasm-lab/releases/latest/download/Warp-15-Tilts.csv) | 15 个倾角、161 个采样时刻的完整热图。 |
| [`Warp-Refinement-180.csv`](https://github.com/FelixJiashengFu/physx-wasm-lab/releases/latest/download/Warp-Refinement-180.csv) | 4 档粒子数、3 档积分步长与 15 个倾角的复算结果。 |
| [`PhysX-Warp-Frames.csv`](https://github.com/FelixJiashengFu/physx-wasm-lab/releases/latest/download/PhysX-Warp-Frames.csv) | 48 个箱体的逐帧位置差异。 |
| [`PhysX-Step-Rates-216.zip`](https://github.com/FelixJiashengFu/physx-wasm-lab/releases/latest/download/PhysX-Step-Rates-216.zip) | 六项实验的 216 次扫参，含测量值、理论参考及配对差值。 |
| [`SHA256SUMS.txt`](https://github.com/FelixJiashengFu/physx-wasm-lab/releases/latest/download/SHA256SUMS.txt) | 以上十个下载文件的 SHA-256 校验值。 |

若要启动本地站点，可在解压目录运行 `python start.py`，Windows 也可双击 `Start Lab.cmd`。浏览器需支持 WebAssembly、导入映射和 gzip 解压。实验台和测量模式需要 WebGL 2。没有 WebGL 2 时，对比页仍可显示 XY 投影，星系实验可用 Canvas 绘制。

### 用本机服务器运行

```sh
python3 -m http.server 3000 --bind 127.0.0.1
```

打开 [localhost:3000](http://localhost:3000/)，试试[悬索桥轻载](http://localhost:3000/#suspension?c0=1&c1=4&c2=28)和[重载](http://localhost:3000/#suspension?c0=6&c1=4&c2=28)。静态站点可以部署在子目录。服务器应将 `.mjs` 作为 JavaScript、`.wasm` 作为 `application/wasm` 提供。直接双击源码的 `index.html` 可能被浏览器拦截，单文件版可以直接打开。

### 构建和测试

使用 Node.js 22 或以上版本和 npm 构建。仓库已包含编译好的 Warp 模块。原生 CPU、CUDA 复算和重新编译内核的步骤见 [Warp 指南](docs/warp.md)。

```sh
npm ci
npm run offline
npm test
npx playwright install chromium
npm run test:browser
npm run test:compare
npm run test:warp
npm run check:benchmarks
npm run benchmark -- --count 48 --hz 60 --trials 9
```

[实验数据与复算指南](docs/quantitative.md)包含计算定义和模型边界。以下两项可选检查会重新运行 180 组星系模拟和 216 次 PhysX 扫参，需数分钟。

```sh
npm run check:warp-study
npm run check:step-rates
```

执行 `npm run benchmark:matrix` 复测全部 8 组负载，或执行 `npm run benchmark:matrix -- physx warp` 只对比 PhysX TGS 与 Warp。新结果写入 `output/`，不会改动归档数据。计时范围和求解器差异见[实测方法](docs/benchmarks/README.zh-CN.md)。

生成的 `dist/PhysX-Lab.html` 可以直接打开。要以本机服务器方式访问离线版，可运行 `python dist/start.py`。测试支持标准安装位置的 Windows Chrome，也可以通过 `CHROME_PATH` 指定浏览器。如需单独验证实验台交互，安装 Python Playwright 和 Chromium 后运行 `python tests/browser.py`，可用 `CHROMIUM` 指定浏览器。

### 源码导航

- [Warp 星系近掠](warp.html) · [Warp 内核](examples/warp_lab/) · [浏览器仿真](src/warp/) · [对比适配器](src/compare/adapters/warp.js) · [Warp 声明](vendor/engines/warp-NOTICE)

- [引擎对比](compare.html) · [配置目录](src/compare/catalog.js) · [适配器](src/compare/adapters/) · [测试协议](src/compare/protocol.js)

- [尺度换算](src/scales/profiles.js) · [微观](src/scales/micro.js) · [常规](src/scales/bench.js) · [工程](src/scales/engineering.js) · [天体](src/scales/celestial.js)
- [引擎与场景生命周期](src/physx-bridge.js) · [渲染](src/studio.js) · [交互工具](src/tools.js)
- [大型实验](src/large/) · [核心场景](src/scenes.js) · [摆、斜面与钉板](src/experiments.js)
- [测量模式](src/measure/) · [实验目录](src/catalog.js) · [参数扫描](src/sweep.js)
- [位姿历史](src/history.js) · [采样与导出](src/telemetry-data.js) · [交互示波器](src/telemetry.js)

独立的 [Python 示例](examples/ovphysx_08_demo.py) 使用 ovphysx 和 OpenUSD，依赖见文件开头。

## 许可与致谢

新增运行库的来源和版本见[引擎清单](docs/benchmarks/engines.md)，许可和声明见[第三方文件](vendor/engines/)。

项目采用 [MIT 许可](LICENSE)。第三方许可分别见 [PhysX](licenses/PhysX.txt)、[physx-js-webidl](licenses/physx-js-webidl.txt)、[Three.js](licenses/Three.txt)、[Lucide](vendor/icons/LICENSE)、[Inter](vendor/fonts/Inter-LICENSE) 和 [JetBrains Mono](vendor/fonts/JetBrainsMono-LICENSE)。
