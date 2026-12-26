export const scaleCaptions = {
  sieve: [
    ['振动筛分', '筛缝与粒径', '改变筛缝和振频，比较两种颜色微珠的通过率。'],
    ['Vibrating sieve', 'Size separation', 'Vary the gap and frequency. Which beads pass through?'],
  ],
  settling: [
    ['微珠沉降', '粒径与黏性阻力', '提高液体黏度，再加入向上的流速，观察哪种微珠先悬浮。'],
    ['Bead settling', 'Viscous drag', 'Raise viscosity and add an upflow. Which beads hover first?'],
  ],
  deflector: [
    ['带电微滴分选', '电场与偏转', '反转电场，比较带电微滴和中性微滴的落点。'],
    [
      'Droplet sorter',
      'Electric deflection',
      'Reverse the field and compare charged drops with the neutral stream.',
    ],
  ],
  breakshot: [
    ['台球开球', '碰撞与动量传递', '微调瞄准角度，击出白球，观察第一排球如何传递动量。'],
    ['Pool break', 'Momentum transfer', 'Aim the cue ball, break the rack and compare the spread.'],
  ],
  beats: [
    ['耦合振子', '拍频与能量交换', '调节中央弹簧刚度，观察蓝车的振动如何传给橙车。'],
    [
      'Coupled carts',
      'Beats & energy',
      'Change the middle spring and watch the orange cart take up the motion.',
    ],
  ],
  loop: [
    ['回环轨道', '向心力与脱轨', '改变入环速度，找出小球能贴着轨道越过顶点的最低速度。'],
    [
      'Loop the loop',
      'Centripetal force',
      'Find the slowest launch that keeps the ball on the track at the top.',
    ],
  ],
  rockfall: [
    ['落石拦截试验', '护墙高度与越墙率', '提高挡墙或改变初速，比较有多少落石越过防线。'],
    [
      'Rockfall barrier',
      'Height & escape rate',
      'Raise the barrier or change the starting speed. Count rocks that get past.',
    ],
  ],
  damper: [
    ['摩天楼减振对照', '风载与调谐减振', '改变阵风周期，调节阻尼器，比较两座塔楼的摆幅。'],
    ['Skyscraper dampers', 'Wind & tuning', 'Tune the damper to reduce roof sway under repeated gusts.'],
  ],
  launch: [
    ['磁力滑跃发射', '加速段与飞行距离', '改变加速度和离轨角度，比较最高点与水平航程。'],
    [
      'Maglev launch',
      'Speed & range',
      'Vary acceleration and launch angle. Compare peak altitude and range.',
    ],
  ],
  binary: [
    ['双星共舞', '质量比与公转周期', '增大伴星质量，观察两颗恒星如何绕共同质心运动。'],
    [
      'Binary stars',
      'Shared barycentre',
      'Raise the companion mass and track both stars around their barycentre.',
    ],
  ],
  transfer: [
    ['霍曼变轨', '双脉冲轨道转移', '调低第二次点火量，观察探测器能否留在目标圆轨道上。'],
    [
      'Hohmann transfer',
      'Two orbital burns',
      'Reduce the second burn. Can the probe stay on the outer circle?',
    ],
  ],
  flyby: [
    ['木星引力弹弓', '掠过方向与日心速度', '换到木星另一侧飞掠，比较探测器日心速度的变化。'],
    [
      'Jupiter flyby',
      'Gravity assist',
      'Switch sides of Jupiter and compare the change in heliocentric speed.',
    ],
  ],
};

// A concrete comparison and the most important model assumption for each lab.
export const scaleNotes = {
  sieve: [
    '青珠直径 0.36 mm，橙珠直径 0.76 mm。试试 0.55 mm 的筛缝，比较筛下两种珠子的数量。',
    'Try a 0.55 mm slot between the 0.36 mm cyan and 0.76 mm orange bead diameters. Count each colour below the screen.',
  ],
  settling: [
    '斯托克斯模型中，终端沉速与直径平方成正比。试把黏度从 90 调到 180 mPa·s。流体速度给定，忽略壁面修正。',
    'In the Stokes model, settling speed scales with diameter squared. Double viscosity from 90 to 180 mPa·s. Flow is prescribed and wall effects are omitted.',
  ],
  deflector: [
    '对比 +1、0、−1 pC 三束微滴。保持电场不变，入射越快，偏转越小。忽略空气阻力和微滴间相互作用。',
    'Compare +1, 0 and −1 pC droplets. Faster drops spend less time in the field. Air drag and interactions between drops are omitted.',
  ],
  breakshot: [
    '这是一张放大的无袋练习台。试着只改变 2°，再开球。彩球速度超过 0.1 m/s 时计为运动。',
    'The enlarged practice table has no pockets. Change the aim by 2° and break again. Coloured balls count as moving above 0.1 m/s.',
  ],
  beats: [
    '两车各重 1 kg，外侧弹簧刚度均为 24 N/m。将耦合刚度调为 0，再释放蓝车，观察橙车位移。',
    'Both carts are 1 kg. The outer springs are 24 N/m. Set coupling to zero and release the blue cart to isolate the orange one.',
  ],
  loop: [
    '理想临界速度为 √(5gR)，球心轨道半径为 3.15 m。实际轨道由 128 段拼成，接触损失会改变过顶速度。可对比 9 和 14 m/s。',
    'Compare 9 and 14 m/s. The ideal threshold is √(5gR) for a 3.15 m centre path. Contact losses along the 128 segments can raise the required speed.',
  ],
  rockfall: [
    '固定初速，比较 0、60、300 m 挡墙的越墙率。72 个岩块采用球形碰撞体，每块只计一次。',
    'Compare 0, 60 and 300 m barriers at fixed speed. Each of the 72 rocks uses a spherical collider and counts once.',
  ],
  damper: [
    '橙塔无减振器，蓝塔有调谐质量减振器。对比 50% 和 95% 的调谐频率比。塔体只模拟一阶侧向振动。',
    'Orange is bare. Blue carries a tuned mass damper. Compare tuning ratios of 50% and 95%. Only the first lateral mode is modelled.',
  ],
  launch: [
    '导轨沿坡面提供恒定净加速度。对比有无阻力时从离轨到首次落地的水平距离。',
    'The rail supplies constant net acceleration. Compare the distance from takeoff to first touchdown with and without drag.',
  ],
  binary: [
    '主星质量为一个太阳质量。固定质量比，改变间距，用首圈周期检验开普勒第三定律。恒星外观已放大。',
    'The primary has one solar mass. Fix the mass ratio and vary separation to test Kepler’s third law. Stellar radii are enlarged.',
  ],
  transfer: [
    '起轨半径为 8,000 km。把第二次点火从 100% 降至 0%，看探测器是否返回近地点。采用二体模型与瞬时点火，探测器外观已放大。',
    'Cut the second burn from 100% to zero. Does the probe return to the 8,000 km starting radius? Two-body model with instantaneous burns and an enlarged probe.',
  ],
  flyby: [
    '在木星参考系计算飞掠，在距木星中心 120 万 km 的进出口比较日心速率。木星公转速度取常量，探测器外观已放大。',
    'Motion is integrated in the Jupiter frame. Compare heliocentric speeds at 1.2 million km inbound and outbound. Jupiter’s orbital velocity is fixed and the probe is enlarged.',
  ],
};
