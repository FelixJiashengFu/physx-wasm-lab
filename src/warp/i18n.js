import { translate } from '../compare/i18n.js';

const labels = {
  title: ['星系近掠', 'Galactic flyby'],
  sky: ['两星系的三维近掠。拖动旋转，滚轮缩放，按 C 恢复视角。', '3D flyby. Drag to orbit, scroll to zoom, C to reset the view.'],
  primary: ['A 主星系', 'A Primary'], companion: ['B 伴星系', 'B Companion'],
  topView: ['俯视', 'Top view'], resetView: ['恢复视角', 'Reset view'],
  conditions: ['初始条件', 'Initial conditions'], reset: ['重置', 'Reset'],
  orientation: ['伴星系盘面朝向', 'Companion disk orientation'],
  prograde: ['顺行', 'Prograde'], polar: ['极向', 'Polar'], retrograde: ['逆行', 'Retrograde'],
  stars: ['示踪粒子数', 'Tracer count'], peri: ['近心距', 'Closest approach'],
  ratio: ['质量比 B / A', 'Mass ratio B / A'], tilt: ['伴星系倾角', 'Companion tilt'],
  paths: ['显示星系中心轨道', 'Show centre orbits'],
  distance: ['双核间距', 'Core separation'], passage: ['跳到最近点', 'Closest pass'], tails: ['查看潮汐尾', 'Tidal tails'],
  hint: ['换成逆行，观察橙色潮汐尾的变化。修改初始条件后，会按相同时间重新计算。', 'Try retrograde motion and watch the orange tail. Changing a parameter recomputes the encounter at the same time.'],
  signal: ['距原星系中心超过 15 kpc 的粒子占比', 'Tracers beyond 15 kpc from their original centre'],
  graph: ['按初始所属星系统计的远距离粒子百分比随时间的变化', 'Percentage beyond 15 kpc versus time, grouped by original galaxy'],
  caption: ['横轴为距最近点的时间，单位为百万年（Myr）。跨过 15 kpc 的粒子仍可能回到原星系。', 'Time is measured in millions of years (Myr) from closest approach. A tracer beyond 15 kpc can still return.'],
  backend: ['浏览器用 CPU 执行 Warp 生成的 WASM 内核。拖动星图旋转视角，滚轮或双指缩放。', 'Warp kernels run on your CPU via WebAssembly. Drag to orbit and scroll or pinch to zoom.'],
  runPair: ['对比 PhysX 与 Warp →', 'Compare PhysX and Warp →'],
  method: ['模型、快捷键与原生 CUDA 复算', 'Model, shortcuts and native CUDA run'],
  physics: ['两个星系中心沿抛物线绕质心掠过。粒子最初绕各自中心近圆运动，随后同时受两个星系的引力作用。蓝色和橙色始终代表粒子最初所属的星系。', 'The two centres follow a parabolic encounter about their barycentre. Tracers start on nearly circular orbits around their own centres, then feel both gravitational fields. Blue and orange track the original disks.'],
  units: ['主星系质量为 10¹¹ 个太阳质量，长度单位为 10 kpc。软化长度为 1.2 kpc，采用速度 Verlet 积分，每步约 0.393 Myr。图表每 6 步采样，CSV 含当前帧。', 'The primary has 10¹¹ solar masses. One length unit is 10 kpc and softening is 1.2 kpc. Velocity Verlet advances about 0.393 Myr per step. The chart samples every six steps. CSV includes the current frame.'],
  scope: ['示踪粒子不相互作用，也不改变星系中心的轨道。模型可展示潮汐尾与星桥，不含气体、动力摩擦和星系并合。', 'Massless tracers do not interact with each other or alter the prescribed orbit. This model illustrates tidal tails and bridges. It omits gas, dynamical friction and mergers.'],
  keyboard: ['按 P 播放或暂停，按句点单步前进，按 C 恢复视角。时间轴可用方向键调整。', 'P plays or pauses, period steps forward and C resets the view. Use arrow keys on the timeline to scrub.'],
  native: ['在项目根目录安装 examples/warp_lab/requirements.txt 中的依赖后，运行下面的命令即可用相同参数在 CUDA 上复算。也可以把 cuda 改为 cpu。', 'After installing the dependencies in examples/warp_lab/requirements.txt, run this command from the repository root with the current parameters. Replace cuda with cpu for a native CPU run.'],
  source: ['查看 Warp 内核与构建脚本 ↗', 'Warp kernels and build script ↗'],
  exportCsv: ['下载测量数据 CSV', 'Download measurements as CSV'], exportPng: ['保存星系图 PNG', 'Save the star field as PNG'],
  error: ['无法加载 Warp。请检查浏览器是否支持 WebAssembly，或使用完整离线版。', 'Could not load Warp. Check WebAssembly support or use the standalone edition.'],
  seeking: ['正在重算…', 'Recomputing…'],
};

export function warpText(lang) {
  const shared = translate(lang);
  return key => labels[key]?.[lang === 'en' ? 1 : 0] ?? shared(key);
}
