# PhysX Lab 三维物理实验室

[English](README.md) · [实验台操作手册](docs/experiments.zh-CN.md) · [GitHub Pages](https://felixjiashengfu.github.io/physx-wasm-lab/) · [下载单文件离线版](https://github.com/FelixJiashengFu/physx-wasm-lab/releases/latest/download/PhysX-Lab.html) · [桥梁载荷实验数据](examples/bridge-load.csv)

浏览器内的 NVIDIA PhysX 5.12.0 WebAssembly 引擎和 Three.js 驱动 **36 个实验主题**。界面支持中文和英文。

- **[实验台](https://felixjiashengfu.github.io/physx-wasm-lab/)** 可以直接操纵刚体、回放最近 12 秒，导出最近 60 秒的采样。试试让重卡通过 36 米悬索桥、驾驶六轮越野车，或让 4,320 颗粒子通过闸门。[实验台操作手册](docs/experiments.zh-CN.md)介绍所有场景与模型假设。
- **[测量模式](https://felixjiashengfu.github.io/physx-wasm-lab/measure.html?scene=bridge)** 提供其中 12 个主题的测量装置，可固定曲线、对比试次、自动扫参。实验台的五轨斜面使用固定材料，测量模式的双轨斜面可以调整两条轨道的摩擦系数。多摆波在测量模式下还可以改变摆长和摆球数。

从实验台的场景库进入「测量模式」，或打开 `measure.html?scene=bridge`。旧版 `?scene=wave&count=12` 等设置链接会进入测量模式。

## 四种尺度，12 个新实验

点击场景库上方的尺度即可切换实验组。选「全部 36」回到完整列表。下表中每个实验都可直接打开。

| 模式 | 实验一 | 实验二 | 实验三 |
| --- | --- | --- | --- |
| **微观** | [振动筛分](https://felixjiashengfu.github.io/physx-wasm-lab/#sieve) | [微珠沉降](https://felixjiashengfu.github.io/physx-wasm-lab/#settling) | [带电微滴分选](https://felixjiashengfu.github.io/physx-wasm-lab/#deflector) |
| **常规** | [台球开球](https://felixjiashengfu.github.io/physx-wasm-lab/#breakshot) | [耦合振子](https://felixjiashengfu.github.io/physx-wasm-lab/#beats) | [回环轨道](https://felixjiashengfu.github.io/physx-wasm-lab/#loop) |
| **工程** | [落石拦截试验](https://felixjiashengfu.github.io/physx-wasm-lab/#rockfall) | [摩天楼减振对照](https://felixjiashengfu.github.io/physx-wasm-lab/#damper) | [磁力滑跃发射](https://felixjiashengfu.github.io/physx-wasm-lab/#launch) |
| **天体** | [双星共舞](https://felixjiashengfu.github.io/physx-wasm-lab/#binary) | [霍曼变轨](https://felixjiashengfu.github.io/physx-wasm-lab/#transfer) | [木星引力弹弓](https://felixjiashengfu.github.io/physx-wasm-lab/#flyby) |

[<img src="assets/sieve.webp" width="23%" alt="振动筛分">](https://felixjiashengfu.github.io/physx-wasm-lab/#sieve) [<img src="assets/breakshot.webp" width="23%" alt="台球开球">](https://felixjiashengfu.github.io/physx-wasm-lab/#breakshot) [<img src="assets/rockfall.webp" width="23%" alt="落石拦截试验">](https://felixjiashengfu.github.io/physx-wasm-lab/#rockfall) [<img src="assets/binary.webp" width="23%" alt="双星共舞">](https://felixjiashengfu.github.io/physx-wasm-lab/#binary)

**从一个对照开始。** 进入「回环轨道」，在地球重力下比较 9 m/s 与 14 m/s。再切换「木星引力弹弓」，把飞掠侧从 +1 改为 −1，等待探测器飞出参考圈，比较两次的日心速率变化。

展开「实验提示与单位」查看模型假设。标题处显示物理时间，底部时间轴以播放秒计。CSV 的 `sim_time_s` 与 JSON 的 `simTimeSec` 都是换算后的物理秒。新实验的 JSON 还提供 `scale` 和各刚体的 SI 数据，专属测量字段的单位见字段名。[实验手册](docs/experiments.zh-CN.md)列出了每组的尺度与复现实验步骤。

## 六个可调规模的大型实验

![磁扇形质谱仪的三束离子轨迹与探测器](docs/sector.png)

在「实验设置」里点选刚体数量即可切换规模。默认使用中档，切换后从头运行。复制实验参数链接可保留档位、滑块和求解器。高档运行较慢时可以改用低档，所有档位都按 1/60 秒的仿真步长采样。

| 实验 | 三档动态刚体数量 | 试试看 |
| --- | --- | --- |
| [磁扇形质谱仪](https://felixjiashengfu.github.io/physx-wasm-lab/#spectrometer) | 768 / 3,072 / 9,216 | 将磁场加倍，比较三束离子的平均落点。 |
| [双缝衍射波槽](https://felixjiashengfu.github.io/physx-wasm-lab/#diffraction) | 1,080 / 2,460 / 6,240 | 切换单双缝，比较探测线位移的空间均方根。 |
| [气体活塞压缩](https://felixjiashengfu.github.io/physx-wasm-lab/#compression) | 588 / 2,000 / 7,168 | 把体积减半，等热运动速率恢复后再比较压强。 |
| [陀螺进动阵列](https://felixjiashengfu.github.io/physx-wasm-lab/#gyroscopes) | 112 / 302 / 1,022 | 反转自旋，比较两台参考陀螺的方位角。 |
| [集群空投](https://felixjiashengfu.github.io/physx-wasm-lab/#parachutes) | 288 / 1,152 / 3,200 | 向最多 1,600 套伞具施加阵风，比较轻重载荷的落地时间。 |
| [磁畴翻转阵列](https://felixjiashengfu.github.io/physx-wasm-lab/#domains) | 768 / 3,072 / 6,912 | 令外场从正到零再到负，观察剩磁和磁化反转。 |

这六项的专属读数随 CSV 逐步导出，也能在 JSON 快照的 `measurements` 中查看。实验假设、变量含义和对照步骤见[实验手册](docs/experiments.zh-CN.md)。

![斜拉桥载荷试验](docs/bridge.png)

## 测量模式入门

1. 打开「斜拉桥载荷试验」，按 **R** 重新开始。观察 24 kg 滚珠经过桥中央时的跨中下挠。这个读数取两块中央桥板的平均高度相对初始位置的下降量。
2. 点击「固定曲线」，把质量改为 48 kg。松手后新一轮实验开始，虚线保留上次的读数。按 **P** 暂停，再放大示波器，用方向键逐点检查。
3. 点击「自动扫参」，选择滚珠质量，范围设为 2 至 50 kg，取 9 点，勾选「两种求解器」，点击「运行实验」。浏览器会在单独的 PhysX 实例中分别用 TGS 和 PGS 运行共 18 组实验。点 CSV 保存数据，关闭弹窗回到原来的场景。

![同一载荷下比较 TGS 和 PGS](docs/sweep.png)

[实测示例](examples/bridge-load.csv)中，初速度为 3.5 m/s，单索刚度为 550 N/m，重力加速度为 −9.81 m/s²，默认位置迭代为 10 次。50 kg 载荷下，两种求解器给出的峰值下挠分别为 23.42 cm 和 24.33 cm。这些读数描述的是由 16 节铰接刚体和 32 根只受拉弹性索组成的教学模型，不能用于评定真实桥梁的承载能力。

## 六项自动扫参实验

| 实验 | 可改变的起始条件 | 每组记录的结果 |
| --- | --- | --- |
| 斜拉桥载荷 | 滚珠质量、初速度、拉索刚度 | 6 秒内跨中下挠最大值 |
| 地震振动台 | 位移振幅、频率、层数 | 第 8 秒窄塔顶层质心高度 |
| 斜抛运动 | 初速度、仰角、球底离地高度 | 8 秒内首次落地的估计射程 |
| 双轨斜面 | 坡度、滑块 A 的摩擦系数 | 8 秒内沿 A 轨滑行 8 米的用时 |
| 一维碰撞 | 两车质量、A 车初速度、恢复系数 | 4 秒内首次碰撞后的 B 车速度 |
| 摆波阵列 | 释放角、最大摆长、摆球数 | 10 秒内根据长摆同向过零时刻测得的周期 |

每个取值都从初始状态重新计算，保留当前实验的其他参数。取点遵循滑块步长，重复值只跑一次。若测量在时限内没有完成，表格显示破折号，CSV 对应字段留空。中途停止后仍能导出已完成的组别。

## 另外六个测量场景

| 实验 | 建议操作 |
| --- | --- |
| 高塔与多米诺 | 改变层数和第一块骨牌的初速度，比较倾斜超过 45° 的骨牌数量及位移超过 40 cm 的积木数量。 |
| 破拆摆球 | 用不同质量的摆球冲击三层结构，观察摆球的水平位置和链条的运动。 |
| 牛顿摆 | 分别释放 1、2、3 个球，比较两端摆角与最右侧球的速度。 |
| 四轴机械臂 | 切换扫击、正弦或手动模式，改变 PD 刚度和阻尼，对照关节目标与实际角度。 |
| 旋转分拣台 | 改变拨片转速，观察 65 个混合刚体的平均速率和进入槽内的数量。 |
| 轨道引力井 | 固定种子重建同一初始星群，改变引力参数或追加小行星，观察首颗天体的轨道半径。 |

## 测量模式常用操作

- 拖动背景旋转视角，右键拖动平移，滚轮或双指缩放。**C** 恢复视角，**F** 切换专注模式。窄屏下点左上角菜单切换实验。
- 数字键 **1–4** 分别选择探针、抓取、发射和定点爆破。探针可显示质量、位置、速率及最近约 6 秒的轨迹。还可以从状态表按名称选中刚体。点爆破工具旁的调节按钮可修改发射和爆破参数。
- **P** 暂停或继续，**.** 单步推进 1/60 秒，**R** 从初始条件重启。画布获得焦点时按空格键从中央发射。切换求解器会重启当前实验。
- 示波器每个物理步采样一次。窗口保留最近 30 秒，含两端最多 1,801 个采样点。用鼠标悬停或按左右方向键读取数值，配合 Shift 每次移动一秒。切换实验会清除参考曲线。
- 示波器的 CSV 保存当前时间窗口内的测量数据。JSON 保存当前设置、动态刚体位姿和速度及机械臂关节状态。相机按钮保存不含面板的 PNG。
- 「分享设置」在网页中生成链接，在单文件离线版中生成参数串。将它粘贴到另一份实验室的同一面板，点击「载入设置」即可从零时刻开始。设置不包含此前施加的外力、额外刚体和历史曲线。

## 测量模式的读数范围

能量总和只统计普通动态刚体的平动能与匀强重力势能，势能零点为 y = 0。转动能、弹性势能、中心引力势能和机械臂连杆能量不计入。引力井在中心附近限制引力大小。牛顿摆球之间留有 10 cm 间隙，以便在固定步长下区分相继碰撞。斜抛按离散样本估计首次落地，低重力时可能飞出展示范围。摆波的理论周期包含球体转动惯量和有限摆角的近似修正。

物理时间与屏幕刷新分开计算。每个渲染帧最多推进六步，较慢设备上仿真时间可能落后于实际时间。浏览器计时精度会影响单步耗时。机械臂和破拆链的最低位置、速度迭代次数为 16、4，牛顿摆为 20、6。默认材质滑块不影响独立材质。

## 本地运行与复测

[下载单文件离线版](https://github.com/FelixJiashengFu/physx-wasm-lab/releases/latest/download/PhysX-Lab.html)指向最近发布的版本。合并到 `main` 不会自动替换发布附件。拿到 **PhysX-Lab.html** 时，直接用支持 WebGL 2、WebAssembly、导入映射和 gzip 解压的现代浏览器打开。文件已包含引擎、缩略图和许可文本。

从源码启动可运行 `python start.py`，Windows 也可双击 `Start Lab.cmd`。浏览器运行依赖、字体和图标均随源码提供。使用 Node.js 22 或以上版本和 npm 可以从当前源码打包包含两种模式的单文件，并运行测试。

```sh
npm ci
npm run offline
npm test
npx playwright install chromium
npm run test:browser
```

生成的 `dist/PhysX-Lab.html` 可以直接打开。要以本机服务器方式访问离线版，可运行 `python dist/start.py`。测试支持标准安装位置的 Windows Chrome，也可以通过 `CHROME_PATH` 指定浏览器。如需单独验证实验台交互，安装 Python Playwright 和 Chromium 后运行 `python tests/browser.py`，可用 `CHROMIUM` 指定浏览器。

独立的 [Python 示例](examples/ovphysx_08_demo.py) 使用 ovphysx 和 OpenUSD，依赖见文件开头。

项目采用 [MIT 许可](LICENSE)。第三方许可分别见 [PhysX](licenses/PhysX.txt)、[physx-js-webidl](licenses/physx-js-webidl.txt)、[Three.js](licenses/Three.txt)、[Lucide](vendor/icons/LICENSE)、[Inter](vendor/fonts/Inter-LICENSE) 和 [JetBrains Mono](vendor/fonts/JetBrainsMono-LICENSE)。
