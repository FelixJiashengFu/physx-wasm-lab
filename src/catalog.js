import { mechanics } from './mechanics.js';
import { structures } from './structures.js';

export const groups = [
  { name: ['结构力学', 'Structures'], ids: ['bridge', 'quake', 'stack', 'wrecking'] },
  { name: ['运动与碰撞', 'Motion & impact'], ids: ['projectile', 'incline', 'collision', 'cradle'] },
  { name: ['耦合系统', 'Coupled systems'], ids: ['wave', 'articulation', 'pachinko', 'orbital'] },
];

export const catalog = {
  ...structures, ...mechanics,
  stack: {
    title: ['高塔与多米诺', 'Domino tower'], sub: ['冲量传递与堆叠稳定性', 'Impulse transfer & stacking'],
    guide: ['调节首块骨牌的起始速度，观察连锁反应。试着切换求解器，比较高塔的稳定性。', 'Vary the first domino’s speed. Switch solvers to compare how the stack settles.'],
    params: [
      { key: 'layers', label: ['塔楼层数','Layers'], min: 4, max: 10, step: 1, value: 6 },
      { key: 'kick', label: ['首块初速度','First domino'], min: 1, max: 6, step: 0.1, value: 3.4, unit: 'm/s' },
    ],
  },
  wrecking: {
    title: ['破拆摆球','Wrecking ball'], sub: ['链式约束与冲击破坏','Chain dynamics & impact'],
    guide: ['比较不同球重下的撞击效果。切换求解器后从相同位置重新释放。','Compare damage at different masses. Switching solvers resets the release position.'],
  },
  cradle: {
    title: ['牛顿摆',"Newton’s cradle"], sub: ['多体碰撞与能量传递','Collisions & energy transfer'],
    guide: ['选择释放球数，观察另一端的响应。钢球使用独立材质，恢复系数为 0.988。','Choose a release count and watch the opposite end. The balls use their own material with restitution 0.988.'],
  },
  articulation: {
    title: ['四轴机械臂','Robot arm'], sub: ['关节驱动与目标跟踪','Four-axis PD tracking'],
    guide: ['拖动任意关节进入手动模式。在示波器上比较 J2 的目标角度和实测角度。','Move a joint to switch to manual control. Compare the target and measured J2 angles on the scope.'],
  },
  pachinko: {
    title: ['旋转分拣台','Rotary chute'], sub: ['旋转拨片与混合刚体','Kinematic paddles & mixed bodies'],
    guide: ['改变拨片角速度，比较刚体平均速率。运动学拨片会向系统输入能量。','Change the paddle speed and compare mean body speed. The motors supply external energy.'],
    params: [{ key: 'spin', label: ['拨片角速度','Paddle speed'], min: 0, max: 5, step: 0.1, value: 2.1, unit: 'rad/s' }],
  },
  orbital: {
    title: ['轨道引力井','Gravity well'], sub: ['中心引力与轨道扰动','Central gravity & orbital motion'],
    guide: ['相同种子生成相同初始星群。中心附近的引力有限幅，能量曲线不计中心引力势能。','Reuse a seed for the same starting swarm. Attraction is capped near the core. The scope omits central potential.'],
    params: [{ key: 'seed', label: ['星群种子','Seed'], min: 1, max: 999, step: 1, value: 37 }],
  },
};

export function validValue(raw, { min, max, step, value }) {
  if (raw == null || raw === '' || !Number.isFinite(Number(raw))) return Number(value);
  const limited = Math.max(+min, Math.min(+max, +raw));
  return Number((+min + Math.round((limited - min) / step) * step).toFixed(6));
}

export function defaults(id, query = new URLSearchParams()) {
  return Object.fromEntries((catalog[id].params || []).map(p => [p.key, validValue(query.get(p.key), p)]));
}
