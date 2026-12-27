# 浏览器物理引擎实测

[English](README.md) · [打开引擎对比](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=zh&trials=9) · [完整结果表](results.md) · [原始数据](data/) · [实现与许可](engines.md)

当前网页包含 **17 个三维配置和 16 个二维配置**。下方原始归档包含三维和二维各 16 个配置。[NVIDIA Warp 补测](../warp.md#paired-browser-runs)另收录 Warp 和 PhysX TGS 的 144 轮计时。同一引擎可以有不同的求解器、语言绑定、移植版和维度。此页单独运行四个受控实验，原实验台的 36 个实验和测量模式的 12 个主题仍由 PhysX 驱动。

![48 箱、60 Hz 下的步耗时中位数及四分位区间](timings.svg)

## 实验设计

在 Windows x64 上串行运行无头 Chrome。每个配置独占一个浏览器 Worker，不开启跨源隔离。箱数取 24、48、96、192，外层步频取 60 和 120 Hz。8 组条件各测 32 个配置，每项计时 9 轮，合计 **2,304 轮**。各 JSON 文件包含 UTC 开始时间、CPU、操作系统、浏览器版本和参数。

网页与命令行共用[场景定义](../../src/compare/protocol.js)、[执行代码](../../src/compare/engine-worker.js)和[引擎适配器](../../src/compare/adapters/)。交互界面默认计时 5 轮，复现归档设置时请选择 9 轮。

**一个可以复现的反例。** 双球碰撞中，两个 Bullet 构建在 [60 Hz](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=zh&case=collision&a=ammo&b=bullet&hz=60) 的相对速率比都约为 0.800，在 [120 Hz](https://felixjiashengfu.github.io/physx-wasm-lab/compare.html?lang=zh&case=collision&a=ammo&b=bullet&hz=120) 都约为 1.000。另一次逐帧复查读到的出射速度分别为 −0.6、+2.6 m/s 和 −1、+3 m/s，两次总动量都接近 2 kg·m/s。缩短步长改善了抛体位置误差，但这次碰撞的结果反而偏离目标值。

| 实验 | 初始条件 | 读取方式 |
| --- | --- | --- |
| 抛体运动 | 1 kg 球体，半径 0.5 m，从 (−2.5, 4) m 以 (5, 2) m/s 抛出，无地板 | 1 秒后的球心与解析位置 (2.5, 1.095) m 之间的欧氏距离，以毫米表示 |
| 落球反弹 | 同一球体，初始球心高度 5 m，静止释放，地面高度 0，目标恢复系数 0.70 | 记录 3 秒，由 √((首次反弹峰值球心高度 − 0.5 m) / 4.5 m) 估算有效恢复系数 |
| 双球碰撞 | 等质量球从 x = −2 和 +2 m 出发，速度为 +3 和 −1 m/s，重力为零，目标恢复系数 0.80 | 记录 1.5 秒，用最后 0.25 秒的位移反推速度。分离速度除以 4 m/s 得到碰撞速率比，同时报告动量绝对误差。理论出射速度为 −0.6 和 +2.6 m/s |
| 箱体堆叠 | 6 层边长 1 m、质量 1 kg 的箱体，目标接触摩擦系数 0.5，恢复系数 0，底层中心高 1.6 m | 读取末帧中心高度、越界数和均方根平移速率。只有这一项计时 |

除双球碰撞外，重力沿 Y 轴，大小为 −9.81 m/s²。所有物体初始姿态均无旋转。箱体列距 1.08 m，层距 1.12 m，每层沿水平方向交替偏移 ±0.035 m。地板宽 64 m、厚 1 m。二维场景每层有 N/6 列，三维场景在 N 为 24 或 48 时纵深为 2 排，在 N 为 96 或 192 时纵深为 4 排。两组的自由度和接触关系不同，需分开看。

## 计时与解读

1. 加载真实引擎，每个受支持场景先跑一遍，逐步记录姿态，用于回放和物理诊断。Flare 只支持箱体。
2. 另外运行一次完整堆叠作为预热。
3. 每轮新建相同场景，用 `performance.now()` 测量连续 180 或 360 步的耗时。计入绑定调用、碰撞处理及内部子步。下载、初始化编译、建场、采样、渲染和销毁均在计时区间之外。即时编译与垃圾回收仍可能引起波动。
4. 每轮总耗时除以步数，再对九轮的平均步耗时求中位数以及线性插值得到的第 25 和第 75 百分位。原始 `totalsMs` 保存每轮总毫秒数。图中横轴采用对数刻度。

抛体位置误差可用来观察积分方式的影响。反弹和碰撞数值还受材料混合规则、碰撞阈值和接触模型影响。MuJoCo 保留柔性接触，Matter.js 用多边形近似圆。比较前请参阅[各引擎设置](engines.md)。

六层箱体整齐静止时，平均中心高度为 3 m。末帧任一箱心低于地面或超出底板水平边界记为**越界**。没有越界时，最低箱心低于 0.35 m 或均高偏离 3 m 超过 0.30 m，记为**偏离堆高**。其余以末步均方根平移速率 0.50 m/s 为界，标为**仍在移动**或**接近静稳**。这些检查来自单独录制的一轮，无法证明每一轮都稳定。散开或越界的箱体可能减少碰撞工作量。定时器精度、机器负载、休眠策略、求解迭代数及内部子步都会影响耗时，单机结果不宜作为通用排名。

## 本地复测

需要 Node.js 22 或更高版本、npm 和近代 Chromium 浏览器。可用 `CHROME_PATH` 指向本机已有浏览器，或安装 Playwright 对应的 Chromium。脚本自动启动临时本地服务器，只使用仓库内的引擎文件。

```sh
npm ci
npx playwright install chromium
npm run benchmark -- --count 48 --hz 60 --trials 9
npm run benchmark -- --count 192 --hz 120 --trials 5 physx jolt rapier3d
npm run benchmark:matrix
npm run test:compare
npm run check:benchmarks
```

额外兼容性测试可先执行 `npx playwright install chromium firefox webkit`，再执行 `npm run test:compat`。脚本在网页和单文件版各运行全部 33 个配置，使用较小的 24 箱负载。Chromium 关闭 WebGL 以覆盖 XY 投影。因 Playwright 的离线开关会影响 WebKit 打开本地文件，WebKit 测试改为拦截所有 HTTP 和 HTTPS 请求。兼容性检查使用桌面浏览器引擎，归档性能数据只来自 Chrome。

新结果写入 `output/`，只选择部分配置时文件名带有 `-subset`。全量复测会按顺序执行，建议关闭其他高负载任务。[归档数据](data/)不会被复测覆盖。维护者主动替换完整数据后，可运行 `node scripts/benchmark-report.mjs` 重新生成图表。校验命令会重算各分位数、比对 CSV 与 JSON，并检查归档图表能否由原始数据复现。
